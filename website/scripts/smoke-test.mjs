// End-to-end smoke test for the WhizPoint ID website.
//
//   node scripts/smoke-test.mjs [baseUrl]
//
// Exercises authentication, role gating, checkout gating, webhook fulfilment,
// signed download tokens and admin APIs against a running production build.
// Uses the local libSQL file so it can seed one pending order and clean up after.

import { createClient } from "@libsql/client";
import crypto from "node:crypto";

const BASE = (process.argv[2] || "http://localhost:3010").replace(/\/+$/, "");
const DB_URL = process.env.TURSO_DATABASE_URL || "file:website.db";
const ADMIN_EMAIL = process.env.ADMIN_BOOTSTRAP_EMAIL || "id@whizpoint.app";
const ADMIN_PASSWORD = process.env.ADMIN_BOOTSTRAP_PASSWORD || "ChangeMe!2026";

const db = createClient({ url: DB_URL });

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}

class Jar {
  constructor() {
    this.cookies = new Map();
  }
  store(response) {
    const raw = response.headers.getSetCookie?.() || [];
    for (const line of raw) {
      const [pair] = line.split(";");
      const index = pair.indexOf("=");
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
  header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

async function call(jar, path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (jar && jar.cookies.size) headers.set("cookie", jar.header());
  if (options.json !== undefined) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(`${BASE}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
    redirect: "manual",
  });
  if (jar) jar.store(response);
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  return { status: response.status, headers: response.headers, text, data };
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

const stamp = Date.now().toString(36);
const smokeEmail = `smoke-${stamp}@example.test`;
const created = { users: [], orders: [] };

async function cleanup() {
  for (const orderId of created.orders) {
    await db.execute({
      sql: "DELETE FROM download_logs WHERE download_token_id IN (SELECT id FROM download_tokens WHERE order_id = ?)",
      args: [orderId],
    });
    await db.execute({ sql: "DELETE FROM download_tokens WHERE order_id = ?", args: [orderId] });
    await db.execute({ sql: "DELETE FROM licenses WHERE order_id = ?", args: [orderId] });
    await db.execute({ sql: "DELETE FROM orders WHERE id = ?", args: [orderId] });
  }
  for (const userId of created.users) {
    await db.execute({ sql: "DELETE FROM email_verification_tokens WHERE user_id = ?", args: [userId] });
    await db.execute({ sql: "DELETE FROM download_logs WHERE user_id = ?", args: [userId] });
    await db.execute({ sql: "DELETE FROM download_tokens WHERE user_id = ?", args: [userId] });
    await db.execute({ sql: "DELETE FROM licenses WHERE user_id = ?", args: [userId] });
    await db.execute({ sql: "DELETE FROM orders WHERE user_id = ?", args: [userId] });
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [userId] });
  }
}

try {
  // ---------------------------------------------------------------- health
  const health = await call(null, "/api/health");
  check("GET /api/health returns 200", health.status === 200, `status ${health.status}`);
  check("health reports database ok", Boolean(health.data?.database === "ok" || health.data?.ok), JSON.stringify(health.data));

  // ------------------------------------------------------- anonymous gating
  for (const path of ["/account", "/admin", "/admin/orders", "/checkout/success", "/checkout/cancel"]) {
    const response = await call(null, path);
    const location = response.headers.get("location") || "";
    check(
      `anonymous ${path} redirects to login`,
      response.status === 307 && location.includes("/login"),
      `${response.status} → ${location}`
    );
  }

  const anonymousAdminApi = await call(null, "/api/admin/settings", {
    method: "POST",
    json: { action: "db-check" },
  });
  check("anonymous admin API is rejected", anonymousAdminApi.status === 401 || anonymousAdminApi.status === 403, `status ${anonymousAdminApi.status}`);

  // --------------------------------------------------------------- signup
  const signup = await call(null, "/api/auth/signup", {
    method: "POST",
    json: {
      name: "Smoke Tester",
      email: smokeEmail,
      phone: "+254740841168",
      organization_name: "Smoke Test Ltd",
      password: "SmokeTest!2026",
      confirm_password: "SmokeTest!2026",
      accept_terms: true,
    },
  });
  check("POST /api/auth/signup creates an account", signup.status === 200 || signup.status === 201, `status ${signup.status} ${signup.data?.error || ""}`);

  const smokeUser = await db.execute({
    sql: "SELECT id, email_verified FROM users WHERE email = ?",
    args: [smokeEmail],
  });
  if (smokeUser.rows.length) created.users.push(smokeUser.rows[0].id);
  check("signup account stored unverified", smokeUser.rows.length === 1 && Number(smokeUser.rows[0].email_verified) === 0);

  // ------------------------------------------------------------ user login
  const userJar = new Jar();
  const userLogin = await call(userJar, "/api/auth/login", {
    method: "POST",
    json: { email: smokeEmail, password: "SmokeTest!2026" },
  });
  check("POST /api/auth/login signs the user in", userLogin.status === 200 && userLogin.data?.user?.email === smokeEmail, `status ${userLogin.status}`);

  const meUnverified = await call(userJar, "/api/auth/me");
  check("session cookie is honoured (/api/auth/me)", meUnverified.data?.user?.email === smokeEmail);
  check("account page renders for signed-in user", (await call(userJar, "/account")).status === 200);
  check("non-admin cannot open /admin", [302, 307, 403, 404].includes((await call(userJar, "/admin")).status));

  // ------------------------------------------- checkout blocked when unverified
  const plans = await db.execute("SELECT id, slug, price_kes FROM plans WHERE is_active = 1 ORDER BY sort_order LIMIT 1");
  const plan = plans.rows[0];
  const blockedCheckout = await call(userJar, "/api/checkout/create", {
    method: "POST",
    json: { plan_id: plan.id },
  });
  check(
    "unverified checkout is rejected with 403",
    blockedCheckout.status === 403,
    `status ${blockedCheckout.status} ${blockedCheckout.data?.error || ""}`
  );

  // --------------------------------------------------------- verify email
  const rawVerify = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await db.execute({
    sql: `INSERT INTO email_verification_tokens (id, user_id, token_hash, type, expires_at)
          VALUES (?, ?, ?, 'VERIFY_EMAIL', ?)`,
    args: [`evt_smoke_${stamp}`, smokeUser.rows[0].id, sha256(rawVerify), expires],
  });
  const verify = await call(null, "/api/auth/verify", {
    method: "POST",
    json: { token: rawVerify },
  });
  check("POST /api/auth/verify confirms the address", verify.status === 200, `status ${verify.status} ${verify.data?.error || ""}`);

  const meVerified = await call(userJar, "/api/auth/me");
  check("session reflects verified email", Boolean(meVerified.data?.user?.email_verified));

  // ------------------------------------------- verified checkout w/o gateway
  const unconfiguredCheckout = await call(userJar, "/api/checkout/create", {
    method: "POST",
    json: { plan_id: plan.id },
  });
  check(
    "checkout without API key fails cleanly (not silently)",
    [500, 502, 503].includes(unconfiguredCheckout.status),
    `status ${unconfiguredCheckout.status} ${unconfiguredCheckout.data?.error || ""}`
  );

  // --------------------------------------------------------- admin login
  const adminJar = new Jar();
  const adminLogin = await call(adminJar, "/api/auth/login", {
    method: "POST",
    json: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  check("administrator can sign in", adminLogin.status === 200 && adminLogin.data?.user?.role === "ADMIN", `status ${adminLogin.status}`);

  for (const path of ["/admin", "/admin/orders", "/admin/users", "/admin/releases", "/admin/plans", "/admin/downloads", "/admin/settings"]) {
    const response = await call(adminJar, path);
    check(`admin page ${path} renders`, response.status === 200, `status ${response.status}`);
  }

  const dbCheck = await call(adminJar, "/api/admin/settings", {
    method: "POST",
    json: { action: "db-check" },
  });
  check("admin db-check succeeds", dbCheck.status === 200, `status ${dbCheck.status}`);

  // ------------------------------------------------- seed pending order
  const adminRow = await db.execute({ sql: "SELECT id FROM users WHERE email = ?", args: [ADMIN_EMAIL] });
  const adminId = adminRow.rows[0].id;
  const release = await db.execute("SELECT id, version FROM releases WHERE is_latest = 1 AND is_active = 1 LIMIT 1");
  if (!release.rows.length) throw new Error("No active release seeded");
  const orderId = `ord_smoke_${stamp}`;
  const sessionId = `sess_smoke_${stamp}`;
  created.orders.push(orderId);
  await db.execute({
    sql: `INSERT INTO orders (id, user_id, plan_id, checkout_session_id, amount, currency, status, metadata_json)
          VALUES (?, ?, ?, ?, ?, 'KES', 'PENDING', ?)`,
    args: [orderId, adminId, plan.id, sessionId, plan.price_kes, JSON.stringify({ smoke: true })],
  });

  const statusPending = await call(adminJar, `/api/checkout/status?order_id=${orderId}`);
  check("status endpoint reports a pending order", statusPending.status === 200 && statusPending.data?.order?.status === "PENDING", JSON.stringify(statusPending.data));

  // ----------------------------------------------- webhook fulfilment
  const payload = JSON.stringify({
    event: "checkout.session.completed",
    data: {
      sessionId,
      paymentMethod: "mpesa",
      referenceNumber: "SMOKE123",
      metadata: { order_id: orderId },
    },
  });
  const webhook = await call(adminJar, "/api/admin/settings", {
    method: "POST",
    json: { action: "simulate-webhook", payload },
  });
  check("webhook simulator accepts a completion event", webhook.status === 200, `status ${webhook.status} ${webhook.data?.error || ""}`);

  const completed = await db.execute({ sql: "SELECT status, payment_method, reference_number, paid_at FROM orders WHERE id = ?", args: [orderId] });
  check("order is COMPLETED after webhook", completed.rows[0]?.status === "COMPLETED", JSON.stringify(completed.rows[0] || {}));
  check("payment method and reference recorded", completed.rows[0]?.payment_method === "mpesa" && completed.rows[0]?.reference_number === "SMOKE123");

  const license = await db.execute({ sql: "SELECT license_key, status, max_seats FROM licenses WHERE order_id = ?", args: [orderId] });
  check("license issued exactly once", license.rows.length === 1 && license.rows[0].status === "ACTIVE");
  check("license key format is WID-XXXX-XXXX-XXXX-XXXX", /^WID(-[0-9A-F]{4}){4}$/.test(String(license.rows[0]?.license_key || "")));

  const tokens = await db.execute({ sql: "SELECT id, token, max_downloads, download_count, is_revoked FROM download_tokens WHERE order_id = ?", args: [orderId] });
  check("download token issued", tokens.rows.length === 1 && !tokens.rows[0].is_revoked);
  const token = tokens.rows[0];

  // Idempotency: replay the same webhook.
  await call(adminJar, "/api/admin/settings", {
    method: "POST",
    json: { action: "simulate-webhook", payload },
  });
  const again = await db.execute({ sql: "SELECT COUNT(*) AS c FROM licenses WHERE order_id = ?", args: [orderId] });
  check("repeated webhook does not duplicate the license", Number(again.rows[0].c) === 1);

  const statusDone = await call(adminJar, `/api/checkout/status?order_id=${orderId}`);
  check("status endpoint reports fulfilment", statusDone.status === 200 && (statusDone.data?.fulfilled === true || statusDone.data?.order?.status === "COMPLETED"), JSON.stringify(statusDone.data));

  // -------------------------------------------------- download behaviour
  const missing = await call(null, `/api/download/${"wdl_" + "0".repeat(64)}`);
  check("unknown download token is rejected", missing.status === 404 || missing.status === 400, `status ${missing.status}`);

  const download = await call(null, `/api/download/${token.token}`, { method: "HEAD" });
  const after = await db.execute({ sql: "SELECT download_count FROM download_tokens WHERE id = ?", args: [token.id] });
  const counted = Number(after.rows[0].download_count);
  check(
    "download request reaches the private origin (or fails closed)",
    [200, 206, 502, 504].includes(download.status),
    `status ${download.status}`
  );
  check(
    "failed upstream download does not burn a slot",
    download.status === 200 || download.status === 206 ? counted === 1 : counted === 0,
    `count after = ${counted}`
  );

  // ------------------------------------------------------- policy toggle
  const policy = await call(adminJar, "/api/admin/settings", {
    method: "POST",
    json: { action: "download-policy", require_session: false },
  });
  check("admin can set download policy", policy.status === 200, `status ${policy.status}`);

  const settingsRow = await db.execute({ sql: "SELECT value FROM settings WHERE key = 'download_require_session'", args: [] });
  check("download policy persisted", settingsRow.rows[0]?.value === "false", JSON.stringify(settingsRow.rows[0] || {}));

  // --------------------------------------------------------- reissue flow
  const reissue = await call(adminJar, "/api/admin/orders", {
    method: "POST",
    json: { action: "reissue", order_id: orderId },
  });
  check("admin can reissue a download link", reissue.status === 200, `status ${reissue.status} ${reissue.data?.error || ""}`);
  const fresh = await db.execute({ sql: "SELECT token, id FROM download_tokens WHERE order_id = ? AND is_revoked = 0", args: [orderId] });
  check("reissue leaves exactly one active token", fresh.rows.length === 1 && fresh.rows[0].token !== token.token);

  // ------------------------------------------------------- logout
  const logout = await call(userJar, "/api/auth/logout", { method: "POST" });
  check("POST /api/auth/logout succeeds", logout.status === 200);
  const afterLogout = await call(userJar, "/api/auth/me");
  check("logout clears the session", afterLogout.data?.user === null);
} catch (error) {
  check(`unexpected error: ${error.message}`, false, error.stack?.split("\n").slice(0, 3).join(" | "));
} finally {
  try {
    await cleanup();
  } catch (error) {
    console.log(`cleanup warning: ${error.message}`);
  }
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log("\nFailures:");
  for (const failure of failed) console.log(` - ${failure.name}`);
  process.exitCode = 1;
}
