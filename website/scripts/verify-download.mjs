// Verifies the private installer can be downloaded through a signed token:
// full-file stream, byte ranges, cap accounting and SHA-256 integrity.
//
//   node scripts/verify-download.mjs [baseUrl] [installerPath]

import { createClient } from "@libsql/client";
import crypto from "node:crypto";
import { createReadStream, createWriteStream, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const BASE = (process.argv[2] || "http://localhost:3010").replace(/\/+$/, "");
const INSTALLER =
  process.argv[3] ||
  "C:/Users/whizpoint/Documents/codes/Whiz-ID/id-card-app/dist-app/WhizPoint-ID-Setup-1.4.7.exe";
const EXPECTED_SIZE = 104_459_777;
const EXPECTED_SHA =
  "F8F15D0DCD47807AB234E7F4E0DA1F882A4C1D554FC3F799C0D0150EBA0F5076";

const db = createClient({ url: process.env.TURSO_DATABASE_URL || "file:website.db" });
const jar = new Map();
const stamp = Date.now().toString(36);
const orderId = `ord_dl_${stamp}`;

let failures = 0;
function check(name, ok, detail = "") {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}

async function call(pathname, options = {}) {
  const headers = new Headers(options.headers || {});
  if (jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
  if (options.json !== undefined) headers.set("content-type", "application/json");
  const response = await fetch(`${BASE}${pathname}`, {
    method: options.method || "GET",
    headers,
    body: options.json !== undefined ? JSON.stringify(options.json) : undefined,
    redirect: "manual",
  });
  for (const line of response.headers.getSetCookie?.() || []) {
    const [pair] = line.split(";");
    const i = pair.indexOf("=");
    jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
  return response;
}

async function sha256OfStream(stream) {
  const hash = crypto.createHash("sha256");
  let total = 0;
  for await (const chunk of stream) {
    hash.update(chunk);
    total += chunk.length;
  }
  return { sha256: hash.digest("hex").toUpperCase(), total };
}

const cleanup = async () => {
  await db.execute({ sql: "DELETE FROM download_logs WHERE download_token_id IN (SELECT id FROM download_tokens WHERE order_id = ?)", args: [orderId] });
  await db.execute({ sql: "DELETE FROM download_tokens WHERE order_id = ?", args: [orderId] });
  await db.execute({ sql: "DELETE FROM licenses WHERE order_id = ?", args: [orderId] });
  await db.execute({ sql: "DELETE FROM orders WHERE id = ?", args: [orderId] });
};

const tempDir = mkdtempSync(path.join(tmpdir(), "whizid-dl-"));

try {
  const login = await call("/api/auth/login", {
    method: "POST",
    json: {
      email: process.env.ADMIN_BOOTSTRAP_EMAIL || "id@whizpoint.app",
      password: process.env.ADMIN_BOOTSTRAP_PASSWORD || "ChangeMe!2026",
    },
  });
  const loginBody = await login.json();
  check("admin login for download test", login.status === 200, `status ${login.status} ${loginBody.error || ""}`);

  const plan = (await db.execute("SELECT id, price_kes FROM plans WHERE is_active = 1 ORDER BY sort_order LIMIT 1")).rows[0];
  const release = (await db.execute("SELECT id, filename, file_size_bytes, sha256_checksum FROM releases WHERE is_latest = 1")).rows[0];
  check("release row points at the real installer size", Number(release.file_size_bytes) === EXPECTED_SIZE, String(release.file_size_bytes));
  check("release row checksum matches the real installer", String(release.sha256_checksum).toUpperCase() === EXPECTED_SHA);

  await db.execute({
    sql: `INSERT INTO orders (id, user_id, plan_id, checkout_session_id, amount, currency, status, metadata_json)
          VALUES (?, (SELECT id FROM users WHERE email = ?), ?, ?, ?, 'KES', 'PENDING', '{}')`,
    args: [orderId, "id@whizpoint.app", plan.id, `sess_dl_${stamp}`, plan.price_kes],
  });

  const webhookPayload = JSON.stringify({
    event: "checkout.session.completed",
    data: { sessionId: `sess_dl_${stamp}`, paymentMethod: "mpesa", referenceNumber: "DLTEST", metadata: { order_id: orderId } },
  });
  const webhook = await call("/api/admin/settings", {
    method: "POST",
    json: { action: "simulate-webhook", payload: webhookPayload },
  });
  check("order fulfilled before download test", webhook.status === 200, `status ${webhook.status}`);

  const token = (await db.execute("SELECT id, token, max_downloads FROM download_tokens WHERE order_id = ? AND is_revoked = 0", [orderId])).rows[0];
  check("download token created", Boolean(token?.token), token?.token?.slice(0, 12));

  // First request is a byte range; it should consume exactly one slot.
  const first = await fetch(`${BASE}/api/download/${token.token}`, { headers: { Range: "bytes=0-1023" } });
  const firstBytes = Buffer.from(await first.arrayBuffer());
  check("range request returns 206", first.status === 206, `status ${first.status}`);
  check("range request returns exactly 1024 bytes", firstBytes.length === 1024, String(firstBytes.length));
  check(
    "range response advertises the full size",
    first.headers.get("content-range") === `bytes 0-1023/${EXPECTED_SIZE}`,
    String(first.headers.get("content-range"))
  );
  check(
    "range response names the installer",
    (first.headers.get("content-disposition") || "").includes("WhizPoint-ID-Setup-1.4.7.exe"),
    String(first.headers.get("content-disposition"))
  );
  const disposable = first.headers.get("content-disposition") || "";
  check("no upstream path leaks into headers", !disposable.includes("r2.whizpoint.app") && !disposable.includes("C:"));

  let count = Number((await db.execute("SELECT download_count FROM download_tokens WHERE id = ?", [token.id])).rows[0].download_count);
  check("first range consumes one slot", count === 1, `count ${count}`);

  // Continuation range must not consume another slot.
  const second = await fetch(`${BASE}/api/download/${token.token}`, { headers: { Range: "bytes=1024-2047" } });
  await second.arrayBuffer();
  check("continuation range returns 206", second.status === 206, `status ${second.status}`);
  count = Number((await db.execute("SELECT download_count FROM download_tokens WHERE id = ?", [token.id])).rows[0].download_count);
  check("continuation range does not consume a slot", count === 1, `count ${count}`);

  const unsatisfiable = await fetch(`${BASE}/api/download/${token.token}`, { headers: { Range: `bytes=${EXPECTED_SIZE + 10}-` } });
  await unsatisfiable.arrayBuffer();
  check("out-of-bounds range returns 416", unsatisfiable.status === 416, `status ${unsatisfiable.status}`);
  count = Number((await db.execute("SELECT download_count FROM download_tokens WHERE id = ?", [token.id])).rows[0].download_count);
  check("416 does not consume a slot", count === 1, `count ${count}`);

  // Full download; `bytes=0-` counts as an initial request by design.
  const full = await fetch(`${BASE}/api/download/${token.token}`, { headers: { Range: "bytes=0-" } });
  check("full download returns 206", full.status === 206, `status ${full.status}`);
  check("full download content-length", Number(full.headers.get("content-length")) === EXPECTED_SIZE, String(full.headers.get("content-length")));

  const filePath = path.join(tempDir, "installer.exe");
  await pipeline(Readable.fromWeb(full.body), createWriteStream(filePath));
  const { sha256, total } = await sha256OfStream(createReadStream(filePath));
  check("downloaded byte count matches the installer", total === EXPECTED_SIZE, String(total));
  check("downloaded SHA-256 matches the published checksum", sha256 === EXPECTED_SHA, sha256);

  count = Number((await db.execute("SELECT download_count FROM download_tokens WHERE id = ?", [token.id])).rows[0].download_count);
  check("full download leaves count at two", count === 2, `count ${count}`);
  const logs = await db.execute("SELECT COUNT(*) AS c FROM download_logs WHERE download_token_id = ?", [token.id]);
  check("two audited download events recorded", Number(logs.rows[0].c) === 2, String(logs.rows[0].c));

  // Public HTML must never disclose where the installer is stored.
  const home = await (await fetch(`${BASE}/`)).text();
  const install = await (await fetch(`${BASE}/install`)).text();
  const specs = await (await fetch(`${BASE}/specs`)).text();
  const leak = [home, install, specs].some(
    (html) =>
      html.includes("id-card-app") ||
      html.includes("r2.whizpoint.app") ||
      html.includes("DownloadSource") ||
      /WHIZPOINT_ID_DOWNLOAD_SOURCE_URL/.test(html)
  );
  check("public pages do not leak the upstream installer location", !leak);
} catch (error) {
  check(`unexpected error: ${error.message}`, false);
  console.error(error);
} finally {
  try {
    await cleanup();
  } catch (error) {
    console.log(`cleanup warning: ${error.message}`);
  }
  rmSync(tempDir, { recursive: true, force: true });
}

if (failures) {
  console.log(`\n${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log("\nAll download checks passed.");
}
