import crypto from "crypto";
import { appBaseUrl } from "./appUrl";
import { ensureMigrations, getDb } from "./db";
import type { DownloadTokenRow, ReleaseRow } from "./types";

export interface VerifiedDownloadToken extends DownloadTokenRow {
  release_version: string;
  release_filename: string;
  release_size_label: string;
  release_sha256: string;
  release_source_url: string;
  order_plan_name: string;
  order_status: string;
  license_id: string | null;
  license_status: string | null;
}

export interface CreatedDownloadToken {
  id: string;
  token: string;
  url: string;
  expiresAt: string;
  maxDownloads: number;
  downloadCount: number;
}

const TOKEN_PREFIX = "wdl_";

function signingSecret(): string {
  const secret =
    process.env.DOWNLOAD_SIGNING_SECRET || process.env.JWT_SECRET || "";
  if (secret.length < 32) {
    throw new Error(
      "DOWNLOAD_SIGNING_SECRET is missing or too short. Configure a dedicated 64-character secret."
    );
  }
  return secret;
}

export function downloadUrlForToken(token: string): string {
  return `${appBaseUrl()}/api/download/${token}`;
}

function tokenSignature(
  userId: string,
  orderId: string,
  releaseId: string,
  nonce: string
): string {
  return crypto
    .createHmac("sha256", signingSecret())
    .update(`${TOKEN_PREFIX}${nonce}:${userId}:${orderId}:${releaseId}`, "utf8")
    .digest("hex")
    .slice(0, 32);
}

export function isDownloadTokenFormat(token: string): boolean {
  return /^wdl_[a-f0-9]{64}$/.test(token);
}

export async function createDownloadToken(input: {
  userId: string;
  orderId: string;
  release: Pick<ReleaseRow, "id" | "max_downloads_default" | "token_ttl_hours">;
  maxDownloads?: number;
  ttlHours?: number;
  initialDownloadCount?: number;
}): Promise<CreatedDownloadToken> {
  await ensureMigrations();
  const db = getDb();

  const nonce = crypto.randomBytes(16).toString("hex");
  const signature = tokenSignature(
    input.userId,
    input.orderId,
    input.release.id,
    nonce
  );
  const token = `${TOKEN_PREFIX}${nonce}${signature}`;
  const id = `wdl_${crypto.randomBytes(10).toString("hex")}`;
  const now = new Date();
  const maxDownloads =
    input.maxDownloads ?? input.release.max_downloads_default ?? 5;
  const downloadCount = Math.max(0, Math.min(maxDownloads, input.initialDownloadCount ?? 0));
  const ttlHours = input.ttlHours ?? input.release.token_ttl_hours ?? 72;
  const expiresAt = new Date(
    now.getTime() + ttlHours * 60 * 60 * 1000
  ).toISOString();

  await db.execute({
    sql: `INSERT INTO download_tokens
      (id, token, user_id, order_id, release_id, download_count, max_downloads,
       expires_at, is_revoked, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    args: [
      id,
      token,
      input.userId,
      input.orderId,
      input.release.id,
      downloadCount,
      maxDownloads,
      expiresAt,
      now.toISOString(),
    ],
  });

  return {
    id,
    token,
    url: downloadUrlForToken(token),
    expiresAt,
    maxDownloads,
    downloadCount,
  };
}

export async function findDownloadToken(
  token: string
): Promise<VerifiedDownloadToken | null> {
  if (!isDownloadTokenFormat(token)) return null;

  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT t.*, r.version AS release_version, r.filename AS release_filename,
                 r.file_size_label AS release_size_label, r.sha256_checksum AS release_sha256,
                 r.download_source_url AS release_source_url, p.name AS order_plan_name,
                 o.status AS order_status, l.id AS license_id, l.status AS license_status
          FROM download_tokens t
          JOIN releases r ON r.id = t.release_id
          JOIN orders o ON o.id = t.order_id
          JOIN plans p ON p.id = o.plan_id
          LEFT JOIN licenses l ON l.order_id = t.order_id
          WHERE t.token = ?
          LIMIT 1`,
    args: [token],
  });

  return result.rows.length > 0
    ? (result.rows[0] as unknown as VerifiedDownloadToken)
    : null;
}

export type DownloadTokenStateReason =
  | "ok"
  | "revoked"
  | "expired"
  | "exhausted"
  | "order_not_paid"
  | "license_revoked";

export interface DownloadFailureCopy {
  title: string;
  message: string;
  tone: "revoked" | "license" | "unpaid" | "expired" | "exhausted" | "invalid";
}

const FAILURE_COPY: Record<
  Exclude<DownloadTokenStateReason, "ok">,
  DownloadFailureCopy
> = {
  revoked: {
    title: "This download link was revoked",
    message:
      "A newer link may have replaced this one, or it was disabled by the seller. Open Licenses & downloads in your account to issue a fresh link.",
    tone: "revoked",
  },
  license_revoked: {
    title: "The license behind this link is inactive",
    message:
      "The license linked to this order was revoked. If you believe this is a mistake, contact id@whizpoint.app with your order number.",
    tone: "license",
  },
  order_not_paid: {
    title: "This order is not paid yet",
    message:
      "The installer unlocks as soon as payment is confirmed. Check your receipt email, or contact support if you have already paid.",
    tone: "unpaid",
  },
  expired: {
    title: "This download link has expired",
    message:
      "Download links expire for security. Open Licenses & downloads in your account to generate a new one in seconds.",
    tone: "expired",
  },
  exhausted: {
    title: "This link has used all its downloads",
    message:
      "The download cap for this link has been reached. Open Licenses & downloads in your account to issue a new link without paying again.",
    tone: "exhausted",
  },
};

export function downloadFailureCopy(
  reason: Exclude<DownloadTokenStateReason, "ok">
): DownloadFailureCopy {
  return FAILURE_COPY[reason];
}

export const DOWNLOAD_INVALID_COPY: DownloadFailureCopy = {
  title: "This download link is not valid",
  message:
    "The link may be incomplete, mistyped or no longer in our records. Open Licenses & downloads in your account to find the current link.",
  tone: "invalid",
};

export function tokenState(token: VerifiedDownloadToken): {
  valid: boolean;
  reason: DownloadTokenStateReason;
} {
  if (token.is_revoked) return { valid: false, reason: "revoked" };
  if (!token.license_id || String(token.license_status).toUpperCase() !== "ACTIVE") {
    return { valid: false, reason: "license_revoked" };
  }
  if (String(token.order_status).toUpperCase() !== "COMPLETED") {
    return { valid: false, reason: "order_not_paid" };
  }
  if (new Date(token.expires_at).getTime() <= Date.now()) {
    return { valid: false, reason: "expired" };
  }
  if (token.download_count >= token.max_downloads) {
    return { valid: false, reason: "exhausted" };
  }
  return { valid: true, reason: "ok" };
}

export async function consumeDownload(input: {
  token: VerifiedDownloadToken;
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<boolean> {
  await ensureMigrations();
  const db = getDb();
  const now = new Date().toISOString();

  const result = await db.execute({
    sql: `UPDATE download_tokens
          SET download_count = download_count + 1, last_downloaded_at = ?
          WHERE id = ?
            AND is_revoked = 0
            AND download_count < max_downloads
            AND expires_at > ?`,
    args: [now, input.token.id, now],
  });

  if (result.rowsAffected === 0) return false;

  await db.execute({
    sql: `INSERT INTO download_logs
      (id, download_token_id, user_id, release_id, ip_address, user_agent, downloaded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      `dlg_${crypto.randomBytes(10).toString("hex")}`,
      input.token.id,
      input.token.user_id,
      input.token.release_id,
      input.ipAddress,
      input.userAgent ? input.userAgent.slice(0, 500) : null,
      now,
    ],
  });

  return true;
}

export async function rollbackDownloadCount(tokenId: string): Promise<void> {
  await ensureMigrations();
  const db = getDb();
  await db.execute({
    sql: `UPDATE download_tokens
          SET download_count = CASE WHEN download_count > 0 THEN download_count - 1 ELSE 0 END
          WHERE id = ?`,
    args: [tokenId],
  });
}

export async function revokeDownloadToken(tokenId: string): Promise<void> {
  await ensureMigrations();
  const db = getDb();
  await db.execute({
    sql: "UPDATE download_tokens SET is_revoked = 1 WHERE id = ?",
    args: [tokenId],
  });
}

export async function resetDownloadCount(tokenId: string): Promise<void> {
  await ensureMigrations();
  const db = getDb();
  await db.execute({
    sql: "UPDATE download_tokens SET download_count = 0, is_revoked = 0 WHERE id = ?",
    args: [tokenId],
  });
}

export async function strictAccountLockEnabled(): Promise<boolean> {
  const env = (process.env.DOWNLOAD_REQUIRE_SESSION || "").toLowerCase();
  if (env === "true") return true;
  if (env === "false") return false;

  try {
    await ensureMigrations();
    const db = getDb();
    const result = await db.execute({
      sql: "SELECT value FROM settings WHERE key = 'download_require_session' LIMIT 1",
      args: [],
    });
    return String(result.rows[0]?.value ?? "false") === "true";
  } catch {
    return false;
  }
}

export function requestIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return (
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||
    null
  );
}
