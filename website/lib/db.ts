import { createClient, type Client } from "@libsql/client";
import bcrypt from "bcryptjs";
import { DEFAULT_PLANS, DEFAULT_RELEASE } from "./product";

let dbInstance: Client | null = null;
let migrationPromise: Promise<void> | null = null;

const NOW_SQL = "(strftime('%Y-%m-%dT%H:%M:%fZ','now'))";

export function getDb(): Client {
  if (dbInstance) return dbInstance;

  const url = process.env.TURSO_DATABASE_URL || "file:website.db";
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

  dbInstance = createClient({ url, authToken });
  return dbInstance;
}

async function createSchema(db: Client) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      organization_name TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'USER',
      email_verified INTEGER NOT NULL DEFAULT 0,
      is_suspended INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ${NOW_SQL},
      updated_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS email_verification_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT,
      price_kes INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'KES',
      max_seats INTEGER NOT NULL DEFAULT 1,
      features_json TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS releases (
      id TEXT PRIMARY KEY,
      version TEXT NOT NULL,
      filename TEXT NOT NULL,
      download_source_url TEXT NOT NULL,
      sha256_checksum TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      file_size_label TEXT NOT NULL,
      release_notes TEXT,
      is_active INTEGER NOT NULL DEFAULT 0,
      is_latest INTEGER NOT NULL DEFAULT 1,
      max_downloads_default INTEGER NOT NULL DEFAULT 5,
      token_ttl_hours INTEGER NOT NULL DEFAULT 72,
      created_at TEXT NOT NULL DEFAULT ${NOW_SQL},
      updated_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      plan_id TEXT NOT NULL REFERENCES plans(id),
      checkout_session_id TEXT UNIQUE,
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'KES',
      status TEXT NOT NULL DEFAULT 'PENDING',
      payment_method TEXT,
      reference_number TEXT,
      metadata_json TEXT,
      paid_at TEXT,
      created_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS licenses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      order_id TEXT NOT NULL REFERENCES orders(id),
      plan_id TEXT NOT NULL REFERENCES plans(id),
      license_key TEXT NOT NULL UNIQUE,
      max_seats INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS license_activations (
      id TEXT PRIMARY KEY,
      license_id TEXT NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
      machine_id TEXT NOT NULL,
      machine_name TEXT,
      app_version TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      first_seen_at TEXT NOT NULL DEFAULT ${NOW_SQL},
      last_seen_at TEXT NOT NULL DEFAULT ${NOW_SQL},
      released_at TEXT,
      UNIQUE(license_id, machine_id)
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS download_tokens (
      id TEXT PRIMARY KEY,
      token TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id),
      order_id TEXT NOT NULL REFERENCES orders(id),
      release_id TEXT NOT NULL REFERENCES releases(id),
      download_count INTEGER NOT NULL DEFAULT 0,
      max_downloads INTEGER NOT NULL DEFAULT 5,
      expires_at TEXT NOT NULL,
      is_revoked INTEGER NOT NULL DEFAULT 0,
      last_downloaded_at TEXT,
      created_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS download_logs (
      id TEXT PRIMARY KEY,
      download_token_id TEXT NOT NULL REFERENCES download_tokens(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      release_id TEXT NOT NULL REFERENCES releases(id),
      ip_address TEXT,
      user_agent TEXT,
      downloaded_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS webhook_events (
      id TEXT PRIMARY KEY,
      session_id TEXT,
      event_type TEXT NOT NULL,
      signature_valid INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      processed_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT ${NOW_SQL}
    );
  `);

  const indexes = [
    "CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);",
    "CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);",
    "CREATE INDEX IF NOT EXISTS idx_tokens_user_type ON email_verification_tokens(user_id, type);",
    "CREATE INDEX IF NOT EXISTS idx_tokens_expiry ON email_verification_tokens(expires_at);",
    "CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);",
    "CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);",
    "CREATE INDEX IF NOT EXISTS idx_orders_session ON orders(checkout_session_id);",
    "CREATE INDEX IF NOT EXISTS idx_licenses_user ON licenses(user_id);",
    "CREATE INDEX IF NOT EXISTS idx_license_activations_license ON license_activations(license_id, status);",
    "CREATE INDEX IF NOT EXISTS idx_license_activations_machine ON license_activations(machine_id);",
    "CREATE INDEX IF NOT EXISTS idx_download_tokens_user ON download_tokens(user_id);",
    "CREATE INDEX IF NOT EXISTS idx_download_tokens_order ON download_tokens(order_id);",
    "CREATE INDEX IF NOT EXISTS idx_download_tokens_lookup ON download_tokens(token, is_revoked);",
    "CREATE INDEX IF NOT EXISTS idx_download_logs_token ON download_logs(download_token_id);",
    "CREATE INDEX IF NOT EXISTS idx_webhook_events_session ON webhook_events(session_id);",
  ];

  for (const sql of indexes) {
    await db.execute(sql);
  }
}

async function seedDatabase(db: Client) {
  const planCount = await db.execute("SELECT COUNT(*) AS c FROM plans");
  if (Number(planCount.rows[0]?.c ?? 0) === 0) {
    for (const plan of DEFAULT_PLANS) {
      await db.execute({
        sql: `INSERT INTO plans
          (id, slug, name, description, price_kes, currency, max_seats, features_json, is_active, sort_order)
          VALUES (?, ?, ?, ?, ?, 'KES', ?, ?, 1, ?)`,
        args: [
          plan.id,
          plan.slug,
          plan.name,
          plan.description,
          plan.price_kes,
          plan.max_seats,
          JSON.stringify(plan.features),
          plan.sort_order,
        ],
      });
    }
  }

  const releaseCount = await db.execute("SELECT COUNT(*) AS c FROM releases");
  if (Number(releaseCount.rows[0]?.c ?? 0) === 0) {
    await db.execute({
      sql: `INSERT INTO releases
        (id, version, filename, download_source_url, sha256_checksum, file_size_bytes,
         file_size_label, release_notes, is_active, is_latest, max_downloads_default,
         token_ttl_hours, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        DEFAULT_RELEASE.id,
        DEFAULT_RELEASE.version,
        DEFAULT_RELEASE.filename,
        DEFAULT_RELEASE.download_source_url,
        DEFAULT_RELEASE.sha256_checksum,
        DEFAULT_RELEASE.file_size_bytes,
        DEFAULT_RELEASE.file_size_label,
        DEFAULT_RELEASE.release_notes,
        DEFAULT_RELEASE.is_active,
        DEFAULT_RELEASE.is_latest,
        DEFAULT_RELEASE.max_downloads_default,
        DEFAULT_RELEASE.token_ttl_hours,
        DEFAULT_RELEASE.created_at,
      ],
    });
  }

  const adminCount = await db.execute(
    "SELECT COUNT(*) AS c FROM users WHERE role = 'ADMIN'"
  );
  if (Number(adminCount.rows[0]?.c ?? 0) === 0) {
    const email = (
      process.env.ADMIN_BOOTSTRAP_EMAIL || "id@whizpoint.app"
    ).toLowerCase();
    const password =
      process.env.ADMIN_BOOTSTRAP_PASSWORD || "ChangeMe!2026";
    const passwordHash = await bcrypt.hash(password, 12);
    const existing = await db.execute({
      sql: "SELECT id FROM users WHERE email = ?",
      args: [email],
    });

    if (existing.rows.length > 0) {
      await db.execute({
        sql: `UPDATE users SET role = 'ADMIN', email_verified = 1, password_hash = ?, updated_at = ? WHERE id = ?`,
        args: [passwordHash, new Date().toISOString(), existing.rows[0].id as string],
      });
    } else {
      await db.execute({
        sql: `INSERT INTO users
          (id, name, email, phone, organization_name, password_hash, role, email_verified, is_suspended)
          VALUES (?, ?, ?, ?, ?, ?, 'ADMIN', 1, 0)`,
        args: [
          `usr_${cryptoRandomHex(10)}`,
          "WhizPoint Administrator",
          email,
          "+254740841168",
          "WhizPoint Solutions",
          passwordHash,
        ],
      });
    }

    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[whizpoint-id] Bootstrap administrator ready: ${email} (set ADMIN_BOOTSTRAP_PASSWORD to change)`
      );
    }
  }

  await db.execute({
    sql: `INSERT INTO settings (key, value) VALUES ('download_require_session', ?)
          ON CONFLICT(key) DO NOTHING`,
    args: [process.env.DOWNLOAD_REQUIRE_SESSION || "false"],
  });
}

function cryptoRandomHex(bytes: number): string {
  const array = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function ensureMigrations(): Promise<void> {
  if (migrationPromise) return migrationPromise;

  migrationPromise = (async () => {
    const db = getDb();
    await createSchema(db);
    await seedDatabase(db);
  })();

  try {
    await migrationPromise;
  } catch (error) {
    migrationPromise = null;
    throw error;
  }
}

export async function dbHealth(): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const started = Date.now();
  try {
    const db = getDb();
    await db.execute("SELECT 1 AS ok");
    return { ok: true, latencyMs: Date.now() - started };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: error instanceof Error ? error.message : "Database unavailable",
    };
  }
}

export async function getSetting(
  key: string,
  fallback = ""
): Promise<string> {
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT value FROM settings WHERE key = ?",
    args: [key],
  });
  return result.rows.length > 0
    ? String(result.rows[0].value)
    : fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    args: [key, value, new Date().toISOString()],
  });
}
