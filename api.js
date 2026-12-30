// The browser only calls the dashboard. Route selection and API credentials stay here.
export class HttpError extends Error {
  constructor(status, message, data = null) {
    super(message)
    this.status = status
    this.data = data
  }
}

const adminRoutes = {
  GET: /^\/(?:loans\/(?:reports\/(?:portfolio|payments|interest|monthly-interest|projections|performance|uncleared-interest)|standard\/quote\/[a-f\d]{24})|profits\/distributions\/\d{4}-\d{2}-\d{2})$/i,
  POST: /^\/(?:deposits|fund-transactions|loans\/(?:initiate|(?:approve|cancel|payment)\/[a-f\d]{24})|profits\/(?:preview|apply))$/i,
  PUT: /^\/deposits\/(?:[a-f\d]{24}|[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12})$/i,
  PATCH: /^\/loans\/[a-f\d]{24}\/payments\/[a-f\d]{24}$/i
}

function query(params, names) {
  const allowed = new URLSearchParams()
  for (const [key, value] of params) {
    if (!names.includes(key) || allowed.has(key)) throw new HttpError(400, "Invalid filter.")
    allowed.set(key, value)
  }
  return allowed.size ? "?" + allowed : ""
}

export function growthSpring(base) {
  async function request(path, token, method = "GET", body) {
    const headers = { Accept: "application/json" }
    if (token) headers.Authorization = "Bearer " + token
    if (body) headers["Content-Type"] = "application/json"
    const response = await fetch(base + path, {
      method, headers, body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(60000), redirect: "error"
    })
    const payload = await response.json().catch(() => null)
    if (response.status === 204) return null
    if (response.status >= 500 || (!payload && response.ok)) {
      throw new HttpError(502, "The service is unavailable. Please try again later.")
    }
    if (!response.ok || payload?.error) {
      const message = payload?.error || payload?.message
      // Only the approval flow needs the response data from a rejected request.
      const revised = response.status === 409 && payload?.data?.requiresConfirmation
      throw new HttpError(response.ok ? 400 : response.status,
        typeof message === "string" ? message : "The request could not be completed.",
        revised ? payload.data : null)
    }
    return Object.hasOwn(payload, "data") ? payload.data : payload
  }

  async function signIn(email, password) {
    try {
      const token = await request("/auth/signin-password", null, "POST", { email, password })
      if (typeof token !== "string" || !token || /\s/.test(token)) throw new HttpError(502, "Sign-in is unavailable.")
      return token
    } catch (error) {
      if (error.status === 429) throw new HttpError(429, "Please wait before signing in again.")
      if (error.status < 500) throw new HttpError(401, "Check your email and password.")
      throw error
    }
  }

  async function requireAdmin(token) {
    const profile = await request("/users/me", token)
    if (!profile?._id || profile.isAdmin !== true || profile.isActive !== true) {
      throw new HttpError(403, "Admin access required.")
    }
  }

  async function member(token, plan, params) {
    const path = "/users/me/dashboard"
    if (plan) return request(path + "/plan" + query(params, ["deposit", "amount", "duration"]), token)
    const result = await request(path, token)
    if (!result?.home || !result.user || !Array.isArray(result.loans?.rows)) {
      throw new HttpError(502, "Member information is unavailable.")
    }
    const { user, asOf, home, deposits, earnings, loans } = result
    return { user: { isAdmin: user.isAdmin === true }, asOf, home, deposits, earnings, loans }
  }

  async function admin(token, method, path, params, body) {
    const overview = !path && method === "GET"
    if (!overview && !adminRoutes[method]?.test(path)) throw new HttpError(404, "Unknown dashboard action.")
    await requireAdmin(token)
    if (overview) {
      const result = await request("/users/me/admin-dashboard", token)
      const details = list(result?.allLoans)?.length
        ? await request("/loans?sortBy=_id&sortOrder=1&page=1&perPage=100000", token)
        : []
      return adminSnapshot(result, details)
    }
    const route = path.startsWith("/profits/") ? "/api" + path : path
    const search = method === "GET" ? query(params, [
      "amount", "duration", "userId", "periodStart", "periodEnd", "asOf"
    ]) : ""
    const result = await request(route + search, token, method, body)
    return method === "GET" || path.startsWith("/profits/") ? result : null
  }

  return { signIn, signOut: token => request("/auth/signout", token, "POST"), requireAdmin, member, admin }
}

const list = value => Array.isArray(value) ? value : value?.items
const pick = (obj, fields) => Object.fromEntries(fields.split(" ").map(key => [key, obj?.[key]]))
const nameOnly = item => item && typeof item === "object" ? pick(item, "_id id fullName name") : item

// Use the dashboard for balances. The loan list supplies payment IDs and funding details.
// Some API versions embed full user documents, so project fields before returning data.
function adminSnapshot(snapshot, details) {
  const { allLoans, allDeposits, allUsers, cashLocations, clubFundAnnualSummaries } = snapshot || {}
  const loans = list(allLoans)
  const deposits = list(allDeposits)
  if (![loans, deposits, allUsers, cashLocations, list(details)].every(Array.isArray) || !clubFundAnnualSummaries) {
    throw new HttpError(502, "Some records are missing. Refresh before using the totals.")
  }
  const byId = new Map(list(details).map(loan => [String(loan._id), loan]))
  return {
    members: allUsers.map(user => ({ id: user.id || user._id, name: user.name || user.fullName })),
    accounts: cashLocations.map(loc => ({ id: loc._id || loc.id, name: loc.name || loc.locationName })),
    fund: clubFundAnnualSummaries,
    deposits: deposits.map(item => {
      const row = item._doc || item
      return {
        ...pick(row, "_id date amount type source"),
        depositor: nameOnly(row.depositor), cashLocation: nameOnly(row.cashLocation), recordedBy: nameOnly(row.recordedBy)
      }
    }),
    loans: loans.map(row => {
      const loan = byId.get(String(row.loanId)) || {}
      return {
        ...pick(row, "loanId issueDate loanAmount principalLeft amountLeft unclearedInterest interestCoveredByPoints paid_interest agreedLoanDuration loan_status comment paymentHistory"),
        ...pick(loan, "latestDate duration rate"),
        sources: loan.sources?.map(source => pick(source, "id amount")),
        monthlyRate: row.monthlyRate ?? loan.monthlyRate,
        loanSystem: row.loanSystem || loan.loanSystem,
        type: row.type || loan.type,
        borrowerId: row.borrowerId || loan.borrower?._id || loan.borrower?.id,
        borrower: row.borrower || loan.borrower?.fullName || loan.borrower?.name,
        payments: loan.payments?.map(payment => ({
          ...pick(payment, "_id amount date interestPaid principalPaid balanceAfter"),
          location: nameOnly(payment.location), updatedBy: nameOnly(payment.updatedBy),
          interest: Array.isArray(payment.interest) ? payment.interest.map(item => pick(item, "amount")) : undefined,
          excessDeposit: payment.excessDeposit && pick(payment.excessDeposit, "amount")
        }))
      }
    })
  }
}
