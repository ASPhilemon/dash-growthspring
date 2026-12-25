"use strict"

const form = document.getElementById("login")
const button = document.getElementById("submit")
const warning = document.getElementById("warning")

form.addEventListener("submit", async event => {
  event.preventDefault()
  if (button.disabled) return
  button.disabled = true
  button.textContent = "Signing in…"
  warning.hidden = true
  try {
    const response = await fetch("/api/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    })
    const result = await response.json()
    if (response.ok && !result.error) return location.replace("/")
    warning.textContent = result.error || "Unable to sign in. Try again."
  } catch {
    warning.textContent = "Unable to connect. Check your connection and try again."
  } finally {
    form.elements.password.value = ""
    button.disabled = false
    button.textContent = "Sign in"
  }
  warning.hidden = false
})
