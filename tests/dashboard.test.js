import test from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { createServer, request } from "node:http"
import { once } from "node:events"
import { dashboard, settings } from "../server.js"

const origin = "https://dashboard.example.test"

async function listen(server, t) {
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  t.after(() => server.close())
  return server.address().port
}

test("deployment requires an explicit dashboard origin and upstream API", () => {
  assert.throws(() => settings({}), /APP_ORIGIN/)
  assert.throws(() => settings({ APP_ORIGIN: "http://example.test", API_BASE_URL: "https://api.example.test" }), /HTTPS/)
  assert.throws(() => settings({ APP_ORIGIN: origin, API_BASE_URL: "http://api.example.test" }), /HTTPS/)
  assert.equal(settings({ APP_ORIGIN: origin, API_BASE_URL: "http://api:3000" }).host, "0.0.0.0")
  assert.equal(settings({}, true).host, "127.0.0.1")
})

test("only authenticated, authorised requests can reach the club API", async t => {
  const token = randomUUID()
  const password = randomUUID()
  let isAdmin = false
  let writes = 0
  const upstream = createServer(async (req, res) => {
    const send = data => res.end(JSON.stringify({ data }))
    assert.equal(req.headers.cookie, undefined)
    if (req.url === "/auth/signin-password") {
      let text = ""
      for await (const chunk of req) text += chunk
      if (JSON.parse(text).password !== password) {
        res.writeHead(401)
        return send(null)
      }
      return send(token)
    }
    assert.equal(req.headers.authorization, "Bearer " + token)
    if (req.url === "/users/me") return send({ _id: "member", isActive: true, isAdmin })
    if (req.url === "/users/me/dashboard") {
      return send({ user: { isAdmin, privateField: true }, home: {}, loans: { rows: [] }, deposits: [], earnings: [] })
    }
    if (req.url === "/users/me/dashboard/plan?deposit=10000") return send({ projectedRate: 0.015 })
    if (req.url === "/users/me/dashboard/plan?amount=100000&duration=6") return send({ total: 109000 })
    if (req.url === "/users/me/admin-dashboard") {
      return send({ allUsers: [], allLoans: [], allDeposits: { items: [] }, cashLocations: [], clubFundAnnualSummaries: {} })
    }
    if (req.url === "/deposits") writes++
    send(null)
  })
  const apiPort = await listen(upstream, t)
  const config = settings({ APP_ORIGIN: origin, API_BASE_URL: "http://127.0.0.1:" + apiPort })
  const port = await listen(dashboard(config), t)
  let cookie = ""
  function call(path, body, extraHeaders = {}) {
    return new Promise((resolve, reject) => {
      const headers = { Host: config.app.host, Origin: origin, Cookie: cookie, "Content-Type": "application/json", ...extraHeaders }
      const req = request({ hostname: "127.0.0.1", port, path, method: body ? "POST" : "GET", headers }, res => {
        let text = ""
        res.on("data", chunk => { text += chunk })
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }))
      })
      req.on("error", reject)
      req.end(body && JSON.stringify(body))
    })
  }

  assert.equal((await call("/healthz")).status, 200)
  assert.equal((await call("/.env")).status, 404)
  assert.equal((await call("/admin")).headers.location, "/login")
  assert.equal((await call("/api/admin")).status, 401)
  assert.equal((await call("/api/session", { token })).status, 400)
  const email = "member@example.test"
  assert.equal((await call("/api/session", { email, password: randomUUID() })).status, 401)
  const login = await call("/api/session", { email, password })
  assert.equal(login.status, 200)
  assert.ok(!JSON.stringify(login).includes(token))
  const session = login.headers["set-cookie"][0]
  assert.match(session, /^__Host-.*HttpOnly.*SameSite=Strict.*Path=\/.*Secure/)
  cookie = session.split(";")[0]
  const member = await call("/api/users/me/dashboard")
  assert.equal(member.status, 200)
  assert.ok(!member.text.includes("privateField"))
  const plan = "/api/users/me/dashboard/plan?"
  assert.equal(JSON.parse((await call(plan + "deposit=10000")).text).data.projectedRate, 0.015)
  assert.equal(JSON.parse((await call(plan + "amount=100000&duration=6")).text).data.total, 109000)
  assert.equal((await call(plan + "userId=another")).status, 400)
  assert.equal((await call("/admin")).headers.location, "/")
  assert.equal((await call("/api/admin")).status, 403)
  assert.equal((await call("/api/admin/deposits", {})).status, 403)
  isAdmin = true
  assert.equal((await call("/api/admin")).status, 200)
  assert.equal((await call("/api/admin/users/me")).status, 404)
  assert.equal((await call("/api/admin/deposits", {}, { Origin: "https://other.example.test" })).status, 403)
  assert.equal((await call("/api/admin/deposits", {})).status, 200)
  assert.equal(writes, 1)
  isAdmin = false
  assert.equal((await call("/api/admin")).status, 403)
  assert.equal((await call("/api/auth/signout", {})).status, 200)
  assert.equal((await call("/api/users/me/dashboard")).status, 401)
})
