"use strict"

const api = "/api"
const signIn = "/login"
const dashboard = "/users/me/dashboard"
const $ = id => document.getElementById(id)
const fmt = n => Math.round(n).toLocaleString("en-US")
const money = n => "UGX " + fmt(n)
const rate = n => n == null ? "—" : (100 * n).toLocaleString("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4
}) + "%"
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2
})
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Nairobi"
})
const pages = ["home", "deposits", "loans", "earnings"]
const menu = document.querySelectorAll("nav button")
const tabs = document.querySelectorAll(".switch button")
let data, year, ended = false,
  loanTab = false,
  pending, timer

function message(text, action, label = "Try again") {
  $("account").hidden = true
  $("status").hidden = false
  $("message").textContent = text
  $("retry").hidden = !action
  $("retry").onclick = action
  $("retry").textContent = label
}

async function request(path, method = "GET", controller = new AbortController()) {
  const timeout = setTimeout(() => controller.abort(), 20000)
  try {
    const res = await fetch(api + path, {
      method,
      credentials: "include",
      cache: "no-store",
      signal: controller.signal
    })
    if (res.status === 401) {
      message("Signing in…")
      location.replace(signIn)
      return
    }
    if (res.status === 403) {
      message("Your account does not have access.", logout, "Log out")
      return
    }
    const body = await res.json()
    if (!res.ok || body.error) throw new Error("Request failed")
    return body.data
  } finally {
    clearTimeout(timeout)
  }
}

async function logout() {
  stopQuote()
  message("Signing out…")
  try {
    await request("/auth/signout", "POST")
    location.replace(signIn)
  } catch {
    message("Sign-out failed. Check your connection and try again.", logout)
  }
}

async function load() {
  message("Loading your account…")
  try {
    const result = await request(dashboard)
    if (!result) return
    if (!result.home || !Array.isArray(result.loans?.rows) || !Array.isArray(result.earnings) || !Array.isArray(
        result.deposits)) {
      message("Your dashboard is unavailable. Please contact the club administrator.", logout, "Log out")
      return
    }
    data = result
    $("admin").hidden = data.user.isAdmin !== true
    setupHome(data.home)
    showPage()
    $("status").hidden = true
    $("account").hidden = false
  } catch {
    message("Could not load your account. Check your connection and try again.", load)
  }
}

function setupHome(home) {
  $("worth").textContent = money(home.worth)
  $("available").textContent = money(home.available)
  $("rate").textContent = rate(home.monthlyRate)
  const hasLimit = Number.isFinite(home.fullLimit)
  const pct = hasLimit && home.pool ? 100 * home.fullLimit / home.pool : 0
  const slice = Math.min(100, pct)
  const label = !hasLimit ? "—" : pct > 0 && pct < 0.1 ? "<0.1%" : Number(pct.toFixed(1)) + "%"
  $("share").textContent = label
  $("share").setAttribute("font-size", label.length >= 5 ? 19 : 23)
  const description = hasLimit ? money(home.fullLimit) + " of " + money(home.pool) : "Loan limit unavailable"
  $("chart").setAttribute("aria-label", description + ", " + label)
  $("slice").setAttribute("stroke-dasharray", slice + " " + (100 - slice))
  $("pool").textContent = hasLimit ? "UGX " + compact.format(home.fullLimit) + " of " + compact.format(home
    .pool) : "—"
  $("pool").title = description

  const recovery = home.minimumRate != null
  tabs[0].disabled = !recovery
  loanTab = !recovery
  $("targetLabel").textContent = "Deposit needed to reach " + rate(home.minimumRate)
  $("target").textContent = home.depositNeeded == null ? "—" : money(home.depositNeeded)
  const maxDeposit = Math.max(1000000, home.depositNeeded || 0)
  setupSlider("deposit", 0, maxDeposit, 0, 10000)
  setupSlider("amount", home.available ? 1 : 0, home.available, home.available, 10000)
  setupSlider("duration", 1, home.maxMonths, Math.min(12, home.maxMonths), 1)
}

function setupSlider(id, min, max, value, step) {
  const slider = $(id),
    field = $(id + "Text")
  slider.min = min
  slider.max = max
  slider.disabled = field.disabled = min === max
  const ticks = slider.nextElementSibling

  function drawTicks() {
    ticks.textContent = ""
    for (let i = 0; i <= 4; i++) {
      const tick = document.createElement("span")
      tick.textContent = compact.format(Math.max(min, Math.round(max * i / 4)))
      ticks.append(tick)
    }
  }
  drawTicks()

  function set(n, typing = false) {
    if (id === "deposit" && n > max) {
      max = Math.min(n, 2 ** 30 * 10000)
      slider.max = max
      drawTicks()
    }
    slider.value = Math.min(max, Math.max(min, n))
    slider.style.setProperty("--fill", 100 * (slider.value - min) / (max - min || 1) + "%")
    if (!typing || n > max) field.value = fmt(slider.value)
  }
  set(value)
  slider.oninput = () => {
    const n = +slider.value
    set(n === max || max < step ? n : Math.round(n / step) * step)
    quote()
  }
  slider.onkeydown = event => {
    if (!event.key.startsWith("Arrow")) return
    event.preventDefault()
    set(+slider.value + (/Up|Right/.test(event.key) ? step : -step))
    quote()
  }
  field.onfocus = () => field.select()
  field.oninput = () => {
    field.value = field.value.replace(/[^0-9]/g, "")
    set(+field.value, true)
    quote()
  }
  field.onblur = () => set(+slider.value)
  field.onkeydown = event => {
    if (event.key === "Enter") field.blur()
  }
}

function stopQuote() {
  clearTimeout(timer)
  pending?.abort()
  pending = null
}

function quote() {
  stopQuote()
  $("quoteError").hidden = true
  if (loanTab && !data.home.available) return
  const deposit = +$("deposit").value
  if (!loanTab && !deposit) {
    $("projected").textContent = rate(data.home.monthlyRate)
    return
  }
  const fields = loanTab ? ["monthly", "interest", "total"] : ["projected"]
  fields.forEach(id => $(id).textContent = "…")
  const query = loanTab ? {
    amount: $("amount").value,
    duration: $("duration").value
  } : {
    deposit
  }
  timer = setTimeout(async () => {
    const controller = pending = new AbortController()
    try {
      const result = await request(dashboard + "/plan?" + new URLSearchParams(query), "GET", controller)
      if (!result || controller !== pending) return
      if (loanTab) {
        $("monthly").textContent = rate(result.monthlyRate)
        $("interest").textContent = money(result.totalInterest)
        $("total").textContent = money(result.total)
      } else $("projected").textContent = rate(result.projectedRate)
    } catch {
      if (controller !== pending) return
      fields.forEach(id => $(id).textContent = "—")
      $("quoteError").hidden = false
      $("quoteError").textContent = "Could not calculate this plan. Refresh your account and try again."
    }
  }, 250)
}

function selectPlanner(loan) {
  loanTab = loan
  tabs.forEach((button, i) => button.setAttribute("aria-pressed", (i === 1) === loan))
  $("recovery").hidden = loan
  $("loan").hidden = !loan || !data.home.available
  $("loanEmpty").hidden = !loan || !!data.home.available
  quote()
}

const arrow = '<svg aria-hidden="true"><use href="#chevron"/></svg>'

function picker(label, options, selected) {
  return `<div class="picker"><select aria-label="${label}">${options.map(value =>
    `<option ${value === selected ? "selected" : ""}>${value}</option>`).join("")}</select>${arrow}</div>`
}

function historyTable(deposits) {
  const headers = deposits ? ["Month", "Club deposits", "Your deposits", "Savers"] :
    ["Year", "Club earnings", "Your earnings", "Source"]
  let filter = "All years"
  let rows = data.earnings.map(r => [r.year, r.club, r.member, r.source])
  if (deposits) {
    const date = new Date(data.asOf)
    const eat = new Date(date.getTime() + 3 * 3600000)
    const current = eat.getUTCFullYear()
    const years = [...new Set([current, ...data.deposits.map(r => r.year)])].sort((a, b) => b - a)
    if (!years.includes(year)) year = current
    filter = picker("Deposit year", years, year)
    const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")
    const savings = new Map(data.deposits.filter(r => r.year === year).map(r => [r.month, r]))
    rows = months.slice(0, year === current ? eat.getUTCMonth() + 1 : 12).map((name, i) => {
      const row = savings.get(i + 1)
      return [name, row?.club ?? 0, row?.member ?? 0, row?.savers ?? 0]
    }).reverse()
  }
  const sum = i => rows.reduce((total, row) => total + row[i], 0)
  const club = sum(1),
    mine = sum(2)
  $("records").innerHTML = `<div class="strip"><span>Your ${deposits?"deposits":"earnings"}
    <b>${money(mine)}</b></span>${filter}</div>
    <div class="scroll" tabindex="0" role="region" aria-label="Amounts in UGX">
    <table><thead><tr>${headers.map(h => "<th>"+h+"</th>").join("")}</tr></thead>
    <tbody></tbody><tfoot></tfoot></table></div>`
  const table = $("records").querySelector("table")

  function addRow(section, [label, total, member, last]) {
    const tr = section.insertRow()
    for (const text of [label, fmt(total), fmt(member), last]) tr.insertCell().textContent = text
  }
  rows.forEach(row => addRow(table.tBodies[0], row))
  addRow(table.tFoot, ["Total", club, mine, ""])
}

function renderLoans() {
  const {
    pendingPayments,
    paidPrincipal,
    rows
  } = data.loans
  const status = ended ? "Ended" : "Ongoing"
  const list = rows.filter(row => row.status === status)
  $("records").innerHTML = `<div class="strip">${picker("Loan status", ["Ongoing","Ended"], status)}
    <span class="balance">${ended ? "Paid principal" : "Pending Payments"}
    <b>${money(ended ? paidPrincipal : pendingPayments)}</b></span></div>`
  if (!list.length) {
    const empty = document.createElement("p")
    empty.className = "empty"
    empty.textContent = ended ? "No ended loans." : "No ongoing loans."
    $("records").append(empty)
  }
  for (const row of list) {
    const card = document.createElement("details")
    card.className = ended ? "panel ended" : "panel"
    card.innerHTML = `<summary><span><small>${dateFormat.format(new Date(row.date))}</small>${money(row.amount)}</span>
      <span><small>${ended ? "Paid principal" : "Pending principal"}</small>${money(ended ? row.amount : row.principalLeft)}</span>${arrow}</summary>
      <div class="results">
        <div>Duration<b>${fmt(row.duration)} ${row.duration === 1 ? "month" : "months"}</b></div>
        <div>Monthly rate<b>${rate(row.monthlyRate)}</b></div>
        <div>Total interest<b>${money(row.totalInterest)}</b></div>
        <div>${ended ? "Pending" : "Paid"} principal<b>${money(ended ? row.principalLeft : row.amount - row.principalLeft)}</b></div>
        ${ended ? "" : `<div>Unpaid interest<b>${money(row.pendingInterest)}</b></div>
        <div class="interest">Pending payment<b>${money(row.principalLeft + row.pendingInterest)}</b></div>`}
      </div><div class="note">Comments<p></p></div>`
    card.querySelector(".note p").textContent = row.comment || "—"
    $("records").append(card)
  }
}

function showPage() {
  if (!data) return
  stopQuote()
  const page = Math.max(0, pages.indexOf(location.hash.slice(1)))
  menu.forEach((b, i) => b.setAttribute("aria-current", i === page ? "page" : "false"))
  $("home").hidden = page !== 0
  $("records").hidden = page === 0
  if (page === 0) selectPlanner(loanTab)
  else if (page === 2) renderLoans()
  else historyTable(page === 1)
  window.scrollTo(0, 0)
}

$("records").onchange = event => {
  if (event.target.tagName !== "SELECT") return
  if (event.target.getAttribute("aria-label") === "Deposit year") year = Number(event.target.value)
  else ended = event.target.value === "Ended"
  showPage()
}

$("logout").onclick = logout
$("permanent").onclick = () => location.hash = "home"
tabs.forEach((button, i) => button.onclick = () => selectPlanner(i === 1))
menu.forEach((button, i) => button.onclick = () => location.hash = pages[i])
window.onhashchange = showPage
window.onpagehide = () => {
  stopQuote();
  $("account").hidden = true
}
window.onpageshow = event => {
  if (event.persisted) location.reload()
}
load()
