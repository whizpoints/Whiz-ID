import crypto from "crypto";
import { ensureMigrations, getDb } from "./db";
import { maskEmail } from "./mask";

export class LicenseError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    status = 400,
    code = "LICENSE_ERROR",
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "LicenseError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface LicenseRecord {
  id: string;
  user_id: string;
  order_id: string;
  plan_id: string;
  license_key: string;
  max_seats: number;
  status: string;
  created_at: string;
  plan_name: string;
  plan_slug: string;
  order_status: string;
  user_email: string;
  user_name: string;
  user_suspended: number;
}

export interface LeasePayload {
  v: number;
  key: string;
  mid: string;
  plan: string;
  seats: number;
  status: "ACTIVE";
  iat: number;
  exp: number;
  jti: string;
}

export interface LicenseGrant {
  license: {
    key: string;
    plan: string;
    planName: string;
    seats: number;
    status: string;
  };
  activation: {
    id: string;
    machineId: string;
    seatsUsed: number;
    seatsTotal: number;
  };
  account: {
    emailMasked: string;
  };
  lease: string;
  issuedAt: string;
  expiresAt: string;
}

export interface LicenseMachineInput {
  licenseKey: string;
  machineId: string;
  machineName?: string | null;
  appVersion?: string | null;
}

const KEY_PATTERN = /^WID-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/;
const LEASE_DAYS = Math.min(
  90,
  Math.max(1, Number(process.env.LICENSE_LEASE_DAYS || 7))
);

const LICENSE_SELECT = `
  SELECT l.*, p.name AS plan_name, p.slug AS plan_slug,
         o.status AS order_status,
         u.email AS user_email, u.name AS user_name, u.is_suspended AS user_suspended
  FROM licenses l
  JOIN plans p ON p.id = l.plan_id
  JOIN orders o ON o.id = l.order_id
  JOIN users u ON u.id = l.user_id
`;

export function normalizeLicenseKey(value: string): string {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

export function isLicenseKeyFormat(value: string): boolean {
  return KEY_PATTERN.test(value);
}

function getPrivateKey(): crypto.KeyObject {
  const encoded = (process.env.LICENSE_PRIVATE_KEY_BASE64 || "").trim();
  if (!encoded) {
    throw new LicenseError(
      "License signing is not configured on this server. Set LICENSE_PRIVATE_KEY_BASE64.",
      503,
      "LICENSE_SIGNING_NOT_CONFIGURED"
    );
  }

  try {
    return crypto.createPrivateKey(Buffer.from(encoded, "base64").toString("utf8"));
  } catch {
    throw new LicenseError(
      "The license signing key on this server is invalid.",
      503,
      "LICENSE_SIGNING_NOT_CONFIGURED"
    );
  }
}

function signLease(license: LicenseRecord, machineId: string) {
  const issued = Math.floor(Date.now() / 1000);
  const expires = issued + LEASE_DAYS * 24 * 60 * 60;
  const payload: LeasePayload = {
    v: 1,
    key: license.license_key,
    mid: machineId,
    plan: license.plan_slug,
    seats: Number(license.max_seats),
    status: "ACTIVE",
    iat: issued,
    exp: expires,
    jti: crypto.randomBytes(8).toString("hex"),
  };

  const body = Buffer.from(JSON.stringify(payload), "utf8");
  const signature = crypto.sign(null, body, getPrivateKey());

  return {
    payload,
    lease: `${body.toString("base64url")}.${signature.toString("base64url")}`,
    issuedAt: new Date(issued * 1000).toISOString(),
    expiresAt: new Date(expires * 1000).toISOString(),
  };
}

export async function findLicenseByKey(
  rawKey: string
): Promise<LicenseRecord | null> {
  const key = normalizeLicenseKey(rawKey);
  if (!isLicenseKeyFormat(key)) return null;

  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `${LICENSE_SELECT} WHERE l.license_key = ? LIMIT 1`,
    args: [key],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as LicenseRecord)
    : null;
}

export async function getLicenseForOrder(
  orderId: string
): Promise<LicenseRecord | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `${LICENSE_SELECT} WHERE l.order_id = ? LIMIT 1`,
    args: [orderId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as LicenseRecord)
    : null;
}

function assertLicenseUsable(license: LicenseRecord): void {
  if (String(license.status).toUpperCase() !== "ACTIVE") {
    throw new LicenseError(
      "This license has been revoked. Contact support if you believe this is a mistake.",
      403,
      "LICENSE_REVOKED"
    );
  }
  if (Number(license.user_suspended) !== 0) {
    throw new LicenseError(
      "The account that owns this license is suspended.",
      403,
      "ACCOUNT_SUSPENDED"
    );
  }
  if (String(license.order_status).toUpperCase() !== "COMPLETED") {
    throw new LicenseError(
      "This license is not linked to a completed order.",
      403,
      "ORDER_NOT_PAID"
    );
  }
}

async function countActiveSeats(licenseId: string): Promise<number> {
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT COUNT(*) AS c FROM license_activations WHERE license_id = ? AND status = 'ACTIVE'",
    args: [licenseId],
  });
  return Number(result.rows[0]?.c ?? 0);
}

function seatLimitError(license: LicenseRecord, used: number): LicenseError {
  const total = Number(license.max_seats);
  return new LicenseError(
    `All ${total} seat${total === 1 ? "" : "s"} on this license are in use. Deactivate a retired PC from the account portal, then try again.`,
    409,
    "SEAT_LIMIT",
    { seatsTotal: total, seatsUsed: used }
  );
}

function grant(
  license: LicenseRecord,
  activationId: string,
  seatsUsed: number,
  machineId: string
): LicenseGrant {
  const signed = signLease(license, machineId);
  return {
    license: {
      key: license.license_key,
      plan: license.plan_slug,
      planName: license.plan_name,
      seats: Number(license.max_seats),
      status: String(license.status),
    },
    activation: {
      id: activationId,
      machineId,
      seatsUsed,
      seatsTotal: Number(license.max_seats),
    },
    account: {
      emailMasked: maskEmail(license.user_email),
    },
    lease: signed.lease,
    issuedAt: signed.issuedAt,
    expiresAt: signed.expiresAt,
  };
}

export async function activateLicense(
  input: LicenseMachineInput
): Promise<LicenseGrant> {
  const key = normalizeLicenseKey(input.licenseKey);
  if (!isLicenseKeyFormat(key)) {
    throw new LicenseError(
      "Enter a valid license key (WID-XXXX-XXXX-XXXX-XXXX).",
      400,
      "INVALID_LICENSE_KEY"
    );
  }

  const license = await findLicenseByKey(key);
  if (!license) {
    throw new LicenseError(
      "That license key was not found. Check the key from your receipt.",
      404,
      "LICENSE_NOT_FOUND"
    );
  }
  assertLicenseUsable(license);

  const db = getDb();
  const now = new Date().toISOString();
  const machineName = input.machineName?.slice(0, 200) || null;
  const appVersion = input.appVersion?.slice(0, 40) || null;

  const existing = await db.execute({
    sql: "SELECT * FROM license_activations WHERE license_id = ? AND machine_id = ? LIMIT 1",
    args: [license.id, input.machineId],
  });

  let activationId: string;
  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    activationId = String(row.id);
    if (String(row.status) !== "ACTIVE") {
      const used = await countActiveSeats(license.id);
      if (used >= Number(license.max_seats)) {
        throw seatLimitError(license, used);
      }
    }
    await db.execute({
      sql: `UPDATE license_activations
            SET status = 'ACTIVE', released_at = NULL, last_seen_at = ?,
                machine_name = ?, app_version = ?
            WHERE id = ?`,
      args: [now, machineName, appVersion, activationId],
    });
  } else {
    const used = await countActiveSeats(license.id);
    if (used >= Number(license.max_seats)) {
      throw seatLimitError(license, used);
    }
    activationId = `act_${crypto.randomBytes(10).toString("hex")}`;
    await db.execute({
      sql: `INSERT INTO license_activations
        (id, license_id, machine_id, machine_name, app_version, status,
         first_seen_at, last_seen_at)
        VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
      args: [
        activationId,
        license.id,
        input.machineId,
        machineName,
        appVersion,
        now,
        now,
      ],
    });
  }

  const seatsUsed = await countActiveSeats(license.id);
  return grant(license, activationId, seatsUsed, input.machineId);
}

export async function validateLicense(
  input: LicenseMachineInput
): Promise<LicenseGrant> {
  const key = normalizeLicenseKey(input.licenseKey);
  const license = await findLicenseByKey(key);
  if (!license) {
    throw new LicenseError(
      "That license key was not found.",
      404,
      "LICENSE_NOT_FOUND"
    );
  }
  assertLicenseUsable(license);

  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM license_activations WHERE license_id = ? AND machine_id = ? LIMIT 1",
    args: [license.id, input.machineId],
  });

  if (result.rows.length === 0 || String(result.rows[0].status) !== "ACTIVE") {
    throw new LicenseError(
      "This PC is not activated for this license. Enter the key to activate it.",
      409,
      "NOT_ACTIVATED"
    );
  }

  const activationId = String(result.rows[0].id);
  const now = new Date().toISOString();
  await db.execute({
    sql: `UPDATE license_activations
          SET last_seen_at = ?, machine_name = ?, app_version = ?
          WHERE id = ?`,
    args: [
      now,
      input.machineName?.slice(0, 200) || null,
      input.appVersion?.slice(0, 40) || null,
      activationId,
    ],
  });

  const seatsUsed = await countActiveSeats(license.id);
  return grant(license, activationId, seatsUsed, input.machineId);
}

export async function deactivateLicense(input: {
  licenseKey: string;
  machineId: string;
}): Promise<{ ok: true }> {
  const license = await findLicenseByKey(input.licenseKey);
  if (!license) {
    throw new LicenseError(
      "That license key was not found.",
      404,
      "LICENSE_NOT_FOUND"
    );
  }

  const db = getDb();
  const now = new Date().toISOString();
  const result = await db.execute({
    sql: `UPDATE license_activations
          SET status = 'RELEASED', released_at = ?, last_seen_at = ?
          WHERE license_id = ? AND machine_id = ? AND status = 'ACTIVE'`,
    args: [now, now, license.id, input.machineId],
  });

  if (result.rowsAffected === 0) {
    throw new LicenseError(
      "This PC is not activated for this license.",
      409,
      "NOT_ACTIVATED"
    );
  }

  return { ok: true };
}

export async function setLicenseStatusForOrder(
  orderId: string,
  status: "ACTIVE" | "REVOKED"
): Promise<boolean> {
  await ensureMigrations();
  const db = getDb();
  const now = new Date().toISOString();

  const result = await db.execute({
    sql: "UPDATE licenses SET status = ? WHERE order_id = ?",
    args: [status, orderId],
  });
  if (result.rowsAffected === 0) return false;

  if (status === "REVOKED") {
    await db.execute({
      sql: `UPDATE license_activations
            SET status = 'RELEASED', released_at = ?
            WHERE license_id IN (SELECT id FROM licenses WHERE order_id = ?)`,
      args: [now, orderId],
    });
    await db.execute({
      sql: "UPDATE download_tokens SET is_revoked = 1 WHERE order_id = ?",
      args: [orderId],
    });
  }

  return true;
}

export async function setLicenseStatusForUser(
  userId: string,
  status: "ACTIVE" | "REVOKED"
): Promise<number> {
  await ensureMigrations();
  const db = getDb();
  const now = new Date().toISOString();

  const result = await db.execute({
    sql: "UPDATE licenses SET status = ? WHERE user_id = ?",
    args: [status, userId],
  });

  if (status === "REVOKED") {
    await db.execute({
      sql: `UPDATE license_activations
            SET status = 'RELEASED', released_at = ?
            WHERE license_id IN (SELECT id FROM licenses WHERE user_id = ?)`,
      args: [now, userId],
    });
    await db.execute({
      sql: "UPDATE download_tokens SET is_revoked = 1 WHERE user_id = ?",
      args: [userId],
    });
  }

  return result.rowsAffected;
}
