import { ensureMigrations, getDb } from "./db";
import {
  DEFAULT_PLANS,
  DEFAULT_RELEASE,
  type PlanSeed,
  type ReleaseSeed,
} from "./product";
import type {
  DownloadLogRow,
  DownloadTokenRow,
  LicenseRow,
  OrderRow,
  OrderWithMeta,
  PlanRow,
  ReleaseRow,
  UserRow,
  WebhookEventRow,
} from "./types";

function ids(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
}

export function newId(prefix: string): string {
  return ids(prefix);
}

function fallbackPlan(plan: PlanSeed): PlanRow {
  return {
    id: plan.id,
    slug: plan.slug,
    name: plan.name,
    description: plan.description,
    price_kes: plan.price_kes,
    currency: "KES",
    max_seats: plan.max_seats,
    features_json: JSON.stringify(plan.features),
    is_active: 1,
    sort_order: plan.sort_order,
    created_at: new Date().toISOString(),
  };
}

function fallbackRelease(): ReleaseRow {
  return {
    ...DEFAULT_RELEASE,
    updated_at: DEFAULT_RELEASE.created_at,
  };
}

export async function getActivePlans(): Promise<PlanRow[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute(
    "SELECT * FROM plans WHERE is_active = 1 ORDER BY sort_order ASC, price_kes ASC"
  );
  return result.rows as unknown as PlanRow[];
}

export async function getActivePlansSafe(): Promise<PlanRow[]> {
  try {
    const plans = await getActivePlans();
    return plans.length > 0 ? plans : DEFAULT_PLANS.map(fallbackPlan);
  } catch {
    return DEFAULT_PLANS.map(fallbackPlan);
  }
}

export async function getAllPlans(): Promise<PlanRow[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute(
    "SELECT * FROM plans ORDER BY sort_order ASC, price_kes ASC"
  );
  return result.rows as unknown as PlanRow[];
}

export async function getActiveRelease(): Promise<ReleaseRow | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute(
    "SELECT * FROM releases WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1"
  );
  return result.rows.length > 0
    ? (result.rows[0] as unknown as ReleaseRow)
    : null;
}

export async function getActiveReleaseSafe(): Promise<ReleaseRow> {
  try {
    return (await getActiveRelease()) || fallbackRelease();
  } catch {
    return fallbackRelease();
  }
}

export async function getAllReleases(): Promise<ReleaseRow[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute(
    "SELECT * FROM releases ORDER BY created_at DESC, version DESC"
  );
  return result.rows as unknown as ReleaseRow[];
}

export async function getReleaseById(
  releaseId: string
): Promise<ReleaseRow | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM releases WHERE id = ? LIMIT 1",
    args: [releaseId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as ReleaseRow)
    : null;
}

export async function getPlanById(planId: string): Promise<PlanRow | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM plans WHERE id = ? LIMIT 1",
    args: [planId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as PlanRow)
    : null;
}

export async function getOrderForUser(
  orderId: string,
  userId: string
): Promise<OrderWithMeta | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT o.*, p.name AS plan_name, l.license_key
          FROM orders o
          JOIN plans p ON p.id = o.plan_id
          LEFT JOIN licenses l ON l.order_id = o.id
          WHERE o.id = ? AND o.user_id = ?
          LIMIT 1`,
    args: [orderId, userId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as OrderWithMeta)
    : null;
}

export async function getOrderBySession(
  sessionId: string
): Promise<OrderWithMeta | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT o.*, p.name AS plan_name, l.license_key
          FROM orders o
          JOIN plans p ON p.id = o.plan_id
          LEFT JOIN licenses l ON l.order_id = o.id
          WHERE o.checkout_session_id = ?
          LIMIT 1`,
    args: [sessionId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as OrderWithMeta)
    : null;
}

export async function getOrderById(
  orderId: string
): Promise<OrderWithMeta | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT o.*, p.name AS plan_name, l.license_key,
                 u.name AS user_name, u.email AS user_email, u.phone AS user_phone,
                 u.organization_name
          FROM orders o
          JOIN plans p ON p.id = o.plan_id
          JOIN users u ON u.id = o.user_id
          LEFT JOIN licenses l ON l.order_id = o.id
          WHERE o.id = ?
          LIMIT 1`,
    args: [orderId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as OrderWithMeta)
    : null;
}

export async function getUserOrders(userId: string): Promise<OrderWithMeta[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT o.*, p.name AS plan_name, l.license_key
          FROM orders o
          JOIN plans p ON p.id = o.plan_id
          LEFT JOIN licenses l ON l.order_id = o.id
          WHERE o.user_id = ?
          ORDER BY o.created_at DESC`,
    args: [userId],
  });
  return result.rows as unknown as OrderWithMeta[];
}

export async function getUserLicenses(userId: string): Promise<LicenseRow[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM licenses WHERE user_id = ? ORDER BY created_at DESC",
    args: [userId],
  });
  return result.rows as unknown as LicenseRow[];
}

export interface UserDownloadToken extends DownloadTokenRow {
  release_version: string;
  release_filename: string;
  release_size_label: string;
  order_plan_name: string;
}

export async function getUserDownloadTokens(
  userId: string
): Promise<UserDownloadToken[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT t.*, r.version AS release_version, r.filename AS release_filename,
                 r.file_size_label AS release_size_label, p.name AS order_plan_name
          FROM download_tokens t
          JOIN releases r ON r.id = t.release_id
          JOIN orders o ON o.id = t.order_id
          JOIN plans p ON p.id = o.plan_id
          WHERE t.user_id = ?
          ORDER BY t.created_at DESC`,
    args: [userId],
  });
  return result.rows as unknown as UserDownloadToken[];
}

export async function getLatestTokenForOrder(
  orderId: string
): Promise<DownloadTokenRow | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT * FROM download_tokens WHERE order_id = ?
          ORDER BY created_at DESC LIMIT 1`,
    args: [orderId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as DownloadTokenRow)
    : null;
}

export async function getTokensForOrder(
  orderId: string
): Promise<DownloadTokenRow[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM download_tokens WHERE order_id = ? ORDER BY created_at DESC",
    args: [orderId],
  });
  return result.rows as unknown as DownloadTokenRow[];
}

export async function getRecentDownloadTokens(
  limit = 100
): Promise<DownloadTokenRow[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM download_tokens ORDER BY created_at DESC LIMIT ?",
    args: [limit],
  });
  return result.rows as unknown as DownloadTokenRow[];
}

export interface AdminDownloadToken extends DownloadTokenRow {
  user_name: string;
  user_email: string;
  release_version: string;
  release_filename: string;
  order_plan_name: string;
}

export async function getAdminDownloadTokens(
  limit = 200
): Promise<AdminDownloadToken[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT t.*, u.name AS user_name, u.email AS user_email,
                 r.version AS release_version, r.filename AS release_filename,
                 p.name AS order_plan_name
          FROM download_tokens t
          JOIN users u ON u.id = t.user_id
          JOIN releases r ON r.id = t.release_id
          JOIN orders o ON o.id = t.order_id
          JOIN plans p ON p.id = o.plan_id
          ORDER BY t.created_at DESC LIMIT ?`,
    args: [limit],
  });
  return result.rows as unknown as AdminDownloadToken[];
}

export async function getRecentDownloadLogs(
  limit = 100
): Promise<DownloadLogRow[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM download_logs ORDER BY downloaded_at DESC LIMIT ?",
    args: [limit],
  });
  return result.rows as unknown as DownloadLogRow[];
}

export async function getDownloadLogsForToken(
  tokenId: string
): Promise<DownloadLogRow[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM download_logs WHERE download_token_id = ? ORDER BY downloaded_at DESC",
    args: [tokenId],
  });
  return result.rows as unknown as DownloadLogRow[];
}

export interface AdminStats {
  totalUsers: number;
  verifiedUsers: number;
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  revenueKes: number;
  activeLicenses: number;
  downloads: number;
  totalDownloadsAllowed: number;
}

export async function getAdminStats(): Promise<AdminStats> {
  await ensureMigrations();
  const db = getDb();

  const [users, orders, licenses, downloads, tokens] = await Promise.all([
    db.execute(
      "SELECT COUNT(*) AS total, COALESCE(SUM(email_verified), 0) AS verified FROM users WHERE role = 'USER'"
    ),
    db.execute(
      "SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END), 0) AS completed, COALESCE(SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END), 0) AS pending, COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN amount ELSE 0 END), 0) AS revenue FROM orders"
    ),
    db.execute(
      "SELECT COUNT(*) AS active FROM licenses WHERE status = 'ACTIVE'"
    ),
    db.execute("SELECT COUNT(*) AS total FROM download_logs"),
    db.execute(
      "SELECT COALESCE(SUM(max_downloads), 0) AS allowed FROM download_tokens"
    ),
  ]);

  return {
    totalUsers: Number(users.rows[0]?.total ?? 0),
    verifiedUsers: Number(users.rows[0]?.verified ?? 0),
    totalOrders: Number(orders.rows[0]?.total ?? 0),
    completedOrders: Number(orders.rows[0]?.completed ?? 0),
    pendingOrders: Number(orders.rows[0]?.pending ?? 0),
    revenueKes: Number(orders.rows[0]?.revenue ?? 0),
    activeLicenses: Number(licenses.rows[0]?.active ?? 0),
    downloads: Number(downloads.rows[0]?.total ?? 0),
    totalDownloadsAllowed: Number(tokens.rows[0]?.allowed ?? 0),
  };
}

export async function getAdminOrders(limit = 200): Promise<OrderWithMeta[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT o.*, p.name AS plan_name, l.license_key,
                 l.id AS license_id, l.status AS license_status,
                 u.name AS user_name, u.email AS user_email, u.phone AS user_phone,
                 u.organization_name
          FROM orders o
          JOIN plans p ON p.id = o.plan_id
          JOIN users u ON u.id = o.user_id
          LEFT JOIN licenses l ON l.order_id = o.id
          ORDER BY o.created_at DESC LIMIT ?`,
    args: [limit],
  });
  return result.rows as unknown as OrderWithMeta[];
}

export async function getAdminUsers(search = ""): Promise<UserRow[]> {
  await ensureMigrations();
  const db = getDb();
  const term = `%${search.trim()}%`;
  const result = await db.execute({
    sql: `SELECT u.*,
                 (SELECT status FROM licenses WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1) AS license_status,
                 (SELECT license_key FROM licenses WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1) AS license_key
          FROM users u
          WHERE ? = '%%' OR u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR u.organization_name LIKE ?
          ORDER BY u.created_at DESC LIMIT 250`,
    args: [search.trim() ? term : "%%", term, term, term, term],
  });
  return result.rows as unknown as UserRow[];
}

export async function getRecentOrders(limit = 8): Promise<OrderWithMeta[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT o.*, p.name AS plan_name, u.name AS user_name, u.email AS user_email
          FROM orders o
          JOIN plans p ON p.id = o.plan_id
          JOIN users u ON u.id = o.user_id
          ORDER BY o.created_at DESC LIMIT ?`,
    args: [limit],
  });
  return result.rows as unknown as OrderWithMeta[];
}

export async function getWebhookEvents(
  limit = 20
): Promise<WebhookEventRow[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM webhook_events ORDER BY processed_at DESC LIMIT ?",
    args: [limit],
  });
  return result.rows as unknown as WebhookEventRow[];
}

export async function getUserById(userId: string): Promise<UserRow | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM users WHERE id = ? LIMIT 1",
    args: [userId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as UserRow)
    : null;
}

export async function getUserByEmail(
  email: string
): Promise<UserRow | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM users WHERE email = ? LIMIT 1",
    args: [email.toLowerCase()],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as UserRow)
    : null;
}

export async function getActiveLicenseForUser(
  userId: string
): Promise<LicenseRow | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM licenses WHERE user_id = ? AND status = 'ACTIVE' ORDER BY created_at DESC LIMIT 1",
    args: [userId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as LicenseRow)
    : null;
}

export interface LicenseActivationRow {
  id: string;
  license_id: string;
  machine_id: string;
  machine_name: string | null;
  app_version: string | null;
  status: "ACTIVE" | "RELEASED";
  first_seen_at: string;
  last_seen_at: string;
  released_at: string | null;
}

export async function getUserActivations(
  userId: string
): Promise<(LicenseActivationRow & { license_key: string })[]> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT a.*, l.license_key
          FROM license_activations a
          JOIN licenses l ON l.id = a.license_id
          WHERE l.user_id = ?
          ORDER BY a.last_seen_at DESC`,
    args: [userId],
  });
  return result.rows as unknown as (LicenseActivationRow & {
    license_key: string;
  })[];
}

export async function getActivationForUser(
  activationId: string,
  userId: string
): Promise<(LicenseActivationRow & { license_key: string }) | null> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT a.*, l.license_key
          FROM license_activations a
          JOIN licenses l ON l.id = a.license_id
          WHERE a.id = ? AND l.user_id = ?
          LIMIT 1`,
    args: [activationId, userId],
  });
  return result.rows.length > 0
    ? (result.rows[0] as unknown as LicenseActivationRow & {
        license_key: string;
      })
    : null;
}

export async function releaseActivation(activationId: string): Promise<boolean> {
  await ensureMigrations();
  const db = getDb();
  const now = new Date().toISOString();
  const result = await db.execute({
    sql: `UPDATE license_activations
          SET status = 'RELEASED', released_at = ?, last_seen_at = ?
          WHERE id = ? AND status = 'ACTIVE'`,
    args: [now, now, activationId],
  });
  return result.rowsAffected > 0;
}

export async function countRegeneratedTokensLastHour(
  orderId: string
): Promise<number> {
  await ensureMigrations();
  const db = getDb();
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const result = await db.execute({
    sql: "SELECT COUNT(*) AS c FROM download_tokens WHERE order_id = ? AND created_at >= ?",
    args: [orderId, since],
  });
  return Number(result.rows[0]?.c ?? 0);
}

/**
 * Installer downloads already consumed by an order. Every regenerated link
 * carries the running total forward as its starting `download_count`, so the
 * newest token is the authoritative lifetime counter. Using the newest token
 * (instead of summing every token) avoids double counting the carried total.
 */
export async function getOrderDownloadUsage(orderId: string): Promise<number> {
  await ensureMigrations();
  const db = getDb();
  const result = await db.execute({
    sql: `SELECT download_count AS used FROM download_tokens
          WHERE order_id = ?
          ORDER BY created_at DESC, rowid DESC
          LIMIT 1`,
    args: [orderId],
  });
  return Number(result.rows[0]?.used ?? 0);
}

export type { OrderRow };
