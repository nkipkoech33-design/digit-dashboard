// Vercel server function. Passes three fixed requests to Deriv. Stores and logs nothing.
const TOKEN_URL = "https://auth.deriv.com/oauth2/token";
const ACCOUNTS_URL = "https://api.derivws.com/trading/v1/options/accounts";
const bad = (message) => ({ status: 400, body: { message } });
const isText = (v) => typeof v === "string" && v.length > 0 && v.length < 8000;

async function handle(method, action, input) {
  if (action === "ping") return { status: 200, body: { service: "tajiri-deriv" } };
  if (method !== "POST") return { status: 405, body: { message: "Use POST" } };
  const b = input && typeof input === "object" ? input : {};
  let url, options;

  if (action === "token") {
    if (![b.client_id, b.redirect_uri, b.code, b.code_verifier].every(isText)) return bad("Missing login details");
    url = TOKEN_URL;
    options = {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: b.client_id,
        redirect_uri: b.redirect_uri,
        code: b.code,
        code_verifier: b.code_verifier
      }).toString()
    };
  } else if (action === "accounts" || action === "otp") {
    if (!isText(b.token) || /[\r\n]/.test(b.token)) return bad("Missing token");
    if (action === "otp" && !/^[A-Za-z0-9_-]{1,64}$/.test(b.account_id || "")) return bad("Bad account");
    url = action === "otp" ? ACCOUNTS_URL + "/" + b.account_id + "/otp" : ACCOUNTS_URL;
    options = {
      method: action === "otp" ? "POST" : "GET",
      headers: { Authorization: "Bearer " + b.token, "Content-Type": "application/json" }
    };
  } else {
    return bad("Unknown action");
  }

  try {
    const res = await fetch(url, options);
    const text = await res.text();
    try { return { status: res.status, body: JSON.parse(text) }; }
    catch (e) { return { status: res.ok ? 502 : res.status, body: { message: "Unexpected reply from Deriv (" + res.status + ")" } }; }
  } catch (e) {
    return { status: 502, body: { message: "Could not reach Deriv" } };
  }
}

module.exports = async (req, res) => {
  let body = {};
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body; } catch (e) { /* treated as empty */ }
  const out = await handle(req.method, req.query.action, body);
  res.setHeader("Cache-Control", "no-store");
  res.status(out.status).json(out.body);
};
