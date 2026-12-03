import crypto from "crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appBaseUrl } from "./appUrl";
import { ensureMigrations, getDb } from "./db";
import { toSafeUser, type SafeUser, type UserRow } from "./types";

export const SESSION_COOKIE = "whizid_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

/**
 * `Secure` must follow the scheme the site is actually served from, not NODE_ENV.
 * A production build served over plain HTTP for local review would otherwise set a
 * cookie that browsers silently discard, leaving every signed-in route redirecting
 * to /login.
 */
function secureCookies(): boolean {
  // Derive from the live origin so an HTTPS tunnel (e.g. https://api.whizpoint.app
  // -> localhost:3000) still gets Secure cookies, while plain HTTP localhost does not.
  const appUrl = appBaseUrl().toLowerCase();
  if (appUrl.startsWith("https://")) return true;
  if (appUrl.startsWith("http://")) return false;
  return process.env.NODE_ENV === "production";
}

function jwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "JWT_SECRET is missing or too short. Configure a 64-character hexadecimal secret."
    );
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateId(prefix: string, bytes = 10): string {
  return `${prefix}_${crypto.randomBytes(bytes).toString("hex")}`;
}

export function generateLicenseKey(): string {
  const groups = Array.from({ length: 4 }, () =>
    crypto.randomBytes(2).toString("hex").toUpperCase()
  );
  return `WID-${groups.join("-")}`;
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function randomToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function setSessionCookie(user: UserRow | SafeUser): Promise<void> {
  const token = await new SignJWT({
    role: user.role,
    email: user.email,
    name: user.name,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .setIssuer("id.whizpoint.app")
    .setAudience("whizid-portal")
    .sign(jwtSecret());

  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(): void {
  cookies().set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SafeUser | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, jwtSecret(), {
      issuer: "id.whizpoint.app",
      audience: "whizid-portal",
    });

    const userId = payload.sub;
    if (!userId) return null;

    await ensureMigrations();
    const db = getDb();
    const result = await db.execute({
      sql: "SELECT * FROM users WHERE id = ? LIMIT 1",
      args: [userId],
    });
    if (result.rows.length === 0) return null;

    const user = result.rows[0] as unknown as UserRow;
    if (user.is_suspended) return null;
    return toSafeUser(user);
  } catch {
    return null;
  }
}

export async function requireUserPage(
  nextPath = "/account"
): Promise<SafeUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}

export async function requireVerifiedPage(
  nextPath = "/account"
): Promise<SafeUser> {
  const user = await requireUserPage(nextPath);
  if (!user.email_verified) {
    redirect(`/verify-email?email=${encodeURIComponent(user.email)}&required=1`);
  }
  return user;
}

export async function requireAdminPage(): Promise<SafeUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Fadmin");
  if (user.role !== "ADMIN") redirect("/account");
  return user;
}

export async function requireAdminApi(): Promise<SafeUser | null> {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return null;
  return user;
}

export async function requireUserApi(): Promise<SafeUser | null> {
  return getSessionUser();
}

export async function createEmailToken(
  userId: string,
  type: "VERIFY_EMAIL" | "RESET_PASSWORD",
  ttlHours: number
): Promise<string> {
  await ensureMigrations();
  const db = getDb();
  const raw = randomToken();
  const now = new Date();
  const expires = new Date(now.getTime() + ttlHours * 60 * 60 * 1000);

  await db.execute({
    sql: `INSERT INTO email_verification_tokens
      (id, user_id, token_hash, type, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?)`,
    args: [
      generateId("evt"),
      userId,
      hashToken(raw),
      type,
      expires.toISOString(),
      now.toISOString(),
    ],
  });

  return raw;
}

export async function recentTokenExists(
  userId: string,
  type: "VERIFY_EMAIL" | "RESET_PASSWORD",
  withinSeconds: number
): Promise<boolean> {
  await ensureMigrations();
  const db = getDb();
  const since = new Date(Date.now() - withinSeconds * 1000).toISOString();
  const result = await db.execute({
    sql: `SELECT id FROM email_verification_tokens
          WHERE user_id = ? AND type = ? AND created_at >= ?
          ORDER BY created_at DESC LIMIT 1`,
    args: [userId, type, since],
  });
  return result.rows.length > 0;
}

export async function consumeEmailToken(
  rawToken: string,
  type: "VERIFY_EMAIL" | "RESET_PASSWORD"
): Promise<string | null> {
  await ensureMigrations();
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const now = new Date().toISOString();

  const result = await db.execute({
    sql: `SELECT id, user_id, expires_at, used_at
          FROM email_verification_tokens
          WHERE token_hash = ? AND type = ?
          LIMIT 1`,
    args: [tokenHash, type],
  });

  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  if (row.used_at) return null;
  if (String(row.expires_at) <= now) return null;

  await db.execute({
    sql: "UPDATE email_verification_tokens SET used_at = ? WHERE id = ?",
    args: [now, row.id as string],
  });

  // Invalidate any other outstanding tokens of the same type.
  await db.execute({
    sql: `UPDATE email_verification_tokens SET used_at = ?
          WHERE user_id = ? AND type = ? AND used_at IS NULL`,
    args: [now, row.user_id as string, type],
  });

  return row.user_id as string;
}

export async function markEmailVerified(userId: string): Promise<void> {
  await ensureMigrations();
  const db = getDb();
  await db.execute({
    sql: "UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?",
    args: [new Date().toISOString(), userId],
  });
}

export async function updatePassword(
  userId: string,
  password: string
): Promise<void> {
  await ensureMigrations();
  const db = getDb();
  const hash = await hashPassword(password);
  await db.execute({
    sql: "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
    args: [hash, new Date().toISOString(), userId],
  });
}

export function isAdmin(user: SafeUser | null): boolean {
  return user?.role === "ADMIN";
}
