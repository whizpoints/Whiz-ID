# WhizPoint ID â€” Website, Licensing Portal & Release Console

Production website, customer licensing portal, documentation hub, WhizPoint
Checkout billing integration, and signed installer distribution for **WhizPoint
ID Production Suite v1.4.7** (Windows desktop, offline card production).

Built with Next.js 14 App Router, TypeScript, Tailwind CSS, and Turso/libSQL.

---

## 1. Requirements

- Node.js 20+ and npm
- A Turso database for production (a local `file:website.db` is used in dev)
- WhizPoint Checkout merchant credentials (`https://api.whizpoint.app`)
- Brevo SMTP credentials for verification and receipt email
- The real installer available to the server through a private source (see Â§6)

## 2. Install

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`. At minimum for local development:

| Variable | Purpose |
| --- | --- |
| `TURSO_DATABASE_URL` | `file:website.db` locally, `libsql://â€¦` in production |
| `TURSO_AUTH_TOKEN` | Turso token (blank for local file) |
| `JWT_SECRET` | 32-byte hex, signs the `whizid_session` cookie |
| `DOWNLOAD_SIGNING_SECRET` | 32-byte hex, signs download tokens |
| `NEXT_PUBLIC_APP_URL` | Public origin, no trailing slash (drives canonical URLs, cookie `Secure`) |
| `WHIZPOINT_API_KEY` | Checkout API key; blank returns a clear `502` in dev |
| `WHIZPOINT_WEBHOOK_SECRET` | HMAC-SHA256 secret for `/api/webhooks/whizpoint` |
| `BREVO_SMTP_*`, `EMAIL_FROM` | Transactional email; logs a warning when unset |
| `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` | First admin, created only when no admin exists |
| `WHIZPOINT_ID_DOWNLOAD_SOURCE_URL` | Private upstream installer URL, `file://` URL, or absolute local path |
| `DOWNLOAD_REQUIRE_SESSION` | `false` (token-only) or `true` (also require the buyer's session cookie) |

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Schema and seed data (plans, the v1.4.7 release, bootstrap admin) are created
automatically on first database access.

## 3. Run

```bash
npm run dev        # http://localhost:3000
npm run typecheck  # tsc --noEmit
npm run build      # production build
npm start          # serve the production build
```

If port 3000 is occupied, use `npx next start -p 3010` (update
`NEXT_PUBLIC_APP_URL` only if you need absolute URLs to match).

## 4. Routes

Public: `/`, `/screenshots`, `/specs`, `/install`, `/docs`, `/docs/[slug]`,
`/contact`, `/legal`, `/legal/[slug]`, `/login`, `/signup`, `/forgot-password`,
`/reset-password`, `/verify-email`, `/checkout`.

Account: `/account` (licenses, orders, download links), `/checkout/success`,
`/checkout/cancel`.

Admin (`/admin`): overview, `/admin/releases`, `/admin/plans`, `/admin/users`,
`/admin/orders`, `/admin/downloads`, `/admin/settings`.

API: `/api/health`, `/api/auth/*`, `/api/checkout/create`,
`/api/checkout/status`, `/api/webhooks/whizpoint`, `/api/download/[token]`,
`/api/account/*`, `/api/admin/*`, `/api/contact`.

## 5. Checkout & fulfillment

1. `POST /api/checkout/create` requires a signed-in, **email-verified** user
   (`401`/`403` otherwise). The price comes from the `plans` table, never the
   request body.
2. A `PENDING` order is written, then a WhizPoint Checkout session is created
   with success/cancel URLs of `/checkout/success?order_id=â€¦` and
   `/checkout/cancel?order_id=â€¦`.
3. `POST /api/webhooks/whizpoint` verifies `X-Whizpoint-Signature`
   (HMAC-SHA256 over the raw body) before parsing JSON, then fulfills
   idempotently: order `COMPLETED`, license key, signed download token, audit
   row, receipt email.
4. `/checkout/success` never trusts query parameters. It checks the local order
   and, when still pending, calls the server-side
   `POST /api/v1/checkout/sessions/{id}/status` fallback before unlocking.

Download links are unique per order, capped, expiring, revocable, re-issuable,
and logged per request. The admin release console stores the private upstream
source; the public site never exposes it.

## 6. Installer source options

Set `WHIZPOINT_ID_DOWNLOAD_SOURCE_URL` (and optionally the release row in
`/admin/releases`) to one of:

- **Private HTTPS origin** â€” e.g. R2/S3 signed or access-controlled URL. The
  server streams the response through `/api/download/[token]`.
- **`file://` URL** â€” e.g. `file:///D:/releases/WhizPoint-ID-Setup-1.4.7.exe`.
- **Absolute local path** â€” e.g. `D:\releases\WhizPoint-ID-Setup-1.4.7.exe`.

Local files are streamed with single-range and suffix-range support (`206`),
`416` for invalid ranges, and no path disclosure in responses. Keep the file
outside `public/`.

## 7. Desktop licensing (activation & offline lease)

The desktop app activates a purchased key against this site and keeps working
offline from a signed lease:

- `POST /api/license/activate` â€” binds a key to a machine ID (one seat),
  enforces `plans.max_seats`, and returns an Ed25519-signed lease.
- `POST /api/license/validate` â€” refreshes the lease and reports revocation,
  suspension, released seats and seat limits.
- `POST /api/license/deactivate` â€” releases this PC's seat so it can move.
- `POST /api/account/activations` â€” signed-in users release their own PCs from
  **Licenses & downloads**.

Set `LICENSE_PRIVATE_KEY_BASE64` (PKCS#8 Ed25519 private key, base64) on the
server and embed the matching public key in `id-card-app/electron/licensePublicKey.ts`.
`LICENSE_LEASE_DAYS` (default 7, max 90) controls how long a PC may run offline.
Revoking a license in the admin console immediately invalidates download links
and the next online validation on every activated PC.

## 8. Verification scripts

With the production build running:

```bash
node scripts/smoke-test.mjs http://localhost:3010
node scripts/verify-download.mjs http://localhost:3010
```

- `smoke-test.mjs` â€” 45 checks: anonymous gating, signup, verification,
  unverified-checkout `403`, admin pages, webhook fulfilment + idempotency,
  download counting/rollback, logout.
- `verify-download.mjs` â€” streams the real installer, checks byte count and
  SHA-256, exercises `Range` / `416`, and confirms no upstream path leakage.

## 9. Screenshots

Drop owner-supplied PNGs into `public/screenshots/` using the filenames in
`lib/screenshots.ts` (`01-first-run-setup.png`, etc.) and rebuild. Missing files
render an honest placeholder frame instead of a broken image; no code changes
are needed.

## 10. Production notes

- Use a Turso/libSQL database and set a strong `TURSO_AUTH_TOKEN`.
- Set `NEXT_PUBLIC_APP_URL=https://id.whizpoint.app` so cookies are `Secure`
  and canonical/OG URLs are correct.
- Terminate TLS at the reverse proxy; forward the original host and client IP
  so download audit rows record the real address.
- Rotate `JWT_SECRET`, `DOWNLOAD_SIGNING_SECRET`, admin credentials, and SMTP
  keys before launch.
- Restrict admin accounts by role in the database and keep the bootstrap
  password out of version control.
- The legal pages distinguish the offline desktop vault from website account
  and billing telemetry (Kenya DPA 2019 and GDPR aligned).

## 11. Fact sheet (v1.4.7)

- Card: CR80 / ISO/IEC 7810 ID-1, 86 Ã— 54 mm production, 600 DPI â†’ 2031 Ã— 1276 px
- Installer: `WhizPoint-ID-Setup-1.4.7.exe`, 104,459,777 bytes (99.62 MB)
- SHA-256: `F8F15D0DCD47807AB234E7F4E0DA1F882A4C1D554FC3F799C0D0150EBA0F5076`
- Vault: `C:\ProgramData\whizid` (fallback `%LOCALAPPDATA%\whizid`)
- Formats: `.wid`, `.whizbatch`, `.whizcal`, `.whizbackup`
- Printers: Epson L805, L8050, L1800 A4 PVC trays
- Support: `id@whizpoint.app` Â· +254 740 841 168 Â· ticket portal
