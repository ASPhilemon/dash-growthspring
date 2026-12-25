import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { createServer } from "node:http"
import { growthSpring, HttpError } from "./api.js"

const loopback = ["127.0.0.1", "localhost", "[::1]"]

export function settings(env, dev = false) {
  const port = Number(env.PORT || (dev ? 5173 : 8080))
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid PORT.")
  const origin = env.APP_ORIGIN || (dev && "http://127.0.0.1:" + port)
  const base = env.API_BASE_URL || (dev && "http://127.0.0.1:3000")
  if (!origin || !base) throw Error("Set APP_ORIGIN and API_BASE_URL before starting the service.")
  const app = new URL(origin)
  const api = new URL(base)
  if (app.pathname !== "/" || [app, api].some(url => url.username || url.password || url.search || url.hash)) {
    throw Error("Use a dashboard origin and API base URL without credentials, query parameters or fragments.")
  }
  if (dev) {
    if (app.protocol !== "http:" || !loopback.includes(app.hostname) || Number(app.port || 80) !== port) {
      throw Error("Use the local HTTP address and port for development.")
    }
  } else if (app.protocol !== "https:") throw Error("APP_ORIGIN must use HTTPS.")

  // A co-located API or a private Docker service can use the local network.
  const internal = loopback.includes(api.hostname) || /^[a-z][a-z0-9-]*$/.test(api.hostname)
  if (api.protocol !== "https:" && !(internal && api.protocol === "http:")) {
    throw Error("Use HTTPS for the external API.")
  }
  if (api.origin === app.origin) throw Error("The API must have a separate upstream address.")
  return { port, host: dev ? "127.0.0.1" : "0.0.0.0", app, base: api.href.replace(/\/$/, "") }
}

const pages = new Map([["/", "index.html"], ["/login", "login.html"], ["/admin", "admin.html"]])
const assets = ["member.css", "member.js", "login.css", "login.js", "admin.css", "admin.js", "workbook.js"]
const files = new Map([...pages, ...assets.map(name => ["/" + name, name])].map(([path, name]) => {
  const type = name.endsWith(".js") ? "javascript" : name.split(".").pop()
  return [path, { type: "text/" + type, body: readFileSync(new URL("./public/" + name, import.meta.url)) }]
}))

function json(res, status, data = null, error = null) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" })
  res.end(JSON.stringify({ data, error }))
}

function redirect(res, path) {
  res.writeHead(302, { Location: path })
  res.end()
}

async function readBody(req, maxBytes = 1024 * 1024) {
  if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json") {
    throw new HttpError(415, "Expected JSON.")
  }
  const chunks = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > maxBytes) throw new HttpError(413, "Request is too large.")
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"))
    if (value && typeof value === "object" && !Array.isArray(value)) return value
  } catch { /* Malformed JSON */ }
  throw new HttpError(400, "Invalid request.")
}

export function dashboard({ app, base }) {
  const api = growthSpring(base)
  const secure = app.protocol === "https:"
  const cookie = secure ? "__Host-gs_session" : "gs_dev_session"
  const flags = "; HttpOnly; SameSite=Strict; Path=/" + (secure ? "; Secure" : "")
  const sessions = new Map()
  const attempts = new Map()

  const cleanup = setInterval(() => {
    for (const store of [sessions, attempts]) {
      for (const [key, entry] of store) if (entry.until <= Date.now()) store.delete(key)
    }
  }, 60000).unref()

  async function login(req, res, previousId) {
    const { email, password } = await readBody(req, 16384)
    if (typeof email !== "string" || !email.trim() || email.length > 320 || typeof password !== "string" || !password) {
      throw new HttpError(400, "Enter your email and password.")
    }
    const key = email.trim().toLowerCase()
    const limit = attempts.get(key)
    if (!limit || limit.until <= Date.now()) {
      if (attempts.size >= 5000) throw new HttpError(429, "Please try again in a minute.")
      attempts.set(key, { until: Date.now() + 60000, count: 1 })
    } else if (++limit.count > 8) {
      throw new HttpError(429, "Please wait a minute before signing in again.")
    }
    const token = await api.signIn(email.trim(), password)
    attempts.delete(key)
    sessions.delete(previousId)
    const id = randomUUID()
    sessions.set(id, { token, until: Date.now() + 3600000 })
    res.setHeader("Set-Cookie", cookie + "=" + id + flags + "; Max-Age=3600")
    json(res, 200)
  }

  async function handle(req, res) {
    const { method, headers } = req
    res.setHeader("Cache-Control", "private, no-store")
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("Referrer-Policy", "no-referrer")
    res.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'")
    if (secure) res.setHeader("Strict-Transport-Security", "max-age=31536000")
    if (method === "GET" && req.url === "/healthz") return json(res, 200, { status: "ok" })
    const read = method === "GET" || method === "HEAD"
    if (headers.host !== app.host || ((!read || headers.origin) && headers.origin !== app.origin)) {
      throw new HttpError(403, "Invalid request origin.")
    }
    const { pathname, searchParams } = new URL(req.url, app)
    const id = headers.cookie?.split(/; */).find(item => item.startsWith(cookie + "="))?.slice(cookie.length + 1)
    const session = sessions.get(id)
    if (session?.until <= Date.now()) sessions.delete(id)
    const token = sessions.get(id)?.token

    const clear = () => {
      sessions.delete(id)
      res.setHeader("Set-Cookie", cookie + "=" + flags + "; Max-Age=0")
    }
    if (pathname.startsWith("/api/") && headers["sec-fetch-site"] && headers["sec-fetch-site"] !== "same-origin") {
      throw new HttpError(403, "Open the dashboard first.")
    }
    if (method === "POST" && pathname === "/api/session") return login(req, res, id)
    if (method === "POST" && pathname === "/api/auth/signout") {
      clear()
      if (token) void api.signOut(token).catch(() => {})
      return json(res, 200)
    }
    try {
      if (pathname.startsWith("/api/")) {
        if (!token) throw new HttpError(401, "Please sign in.")
        if (method === "GET" && /^\/api\/users\/me\/dashboard(\/plan)?$/.test(pathname)) {
          return json(res, 200, await api.member(token, pathname.endsWith("/plan"), searchParams))
        }
        if (pathname === "/api/admin" || pathname.startsWith("/api/admin/")) {
          const body = read ? undefined : await readBody(req)
          const path = pathname.slice("/api/admin".length)
          return json(res, 200, await api.admin(token, method, path, searchParams, body))
        }
        throw new HttpError(404, "Unknown dashboard action.")
      }
      const file = files.get(pathname)
      if (!file || !read) throw new HttpError(404, "Page unavailable.")
      if (pages.has(pathname) && pathname !== "/login" && !token) return redirect(res, "/login")
      if (pathname === "/admin") await api.requireAdmin(token)
      res.writeHead(200, { "Content-Type": file.type + "; charset=utf-8" })
      res.end(file.body)
    } catch (error) {
      if (error.status === 401) clear()
      if (pathname === "/admin" && error.status === 401) return redirect(res, "/login")
      if (pathname === "/admin" && error.status === 403) return redirect(res, "/")
      throw error
    }
  }

  const server = createServer((req, res) => {
    handle(req, res).catch(error => {
      if (res.headersSent) return res.end()
      if (error instanceof HttpError) return json(res, error.status, error.data, error.message)
      console.error("Dashboard request failed", req.method, error.name)
      json(res, 502, null, "The service is unavailable. Please try again later.")
    })
  })
  server.on("close", () => clearInterval(cleanup))
  return server
}

if (import.meta.main) {
  const config = settings(process.env, process.argv.includes("--dev"))
  const server = dashboard(config)
  server.listen(config.port, config.host, () => console.log("GrowthSpring listening on port", config.port))
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close())
}
