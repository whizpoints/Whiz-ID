import { KeyRound, Mail, Server, ShieldCheck } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminSettingsPanel } from "@/components/admin/AdminSettingsPanel";
import { requireAdminPage } from "@/lib/auth";
import { checkoutConfiguration } from "@/lib/checkout";
import { getSetting } from "@/lib/db";
import { emailStatus } from "@/lib/email";
import { strictAccountLockEnabled } from "@/lib/downloadTokens";
import { PRODUCT } from "@/lib/product";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const admin = await requireAdminPage();
  const [policy, storedPolicy, checkout] = await Promise.all([
    strictAccountLockEnabled(),
    getSetting("download_require_session", "false"),
    checkoutConfiguration(),
  ]);

  const email = emailStatus();
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://id.whizpoint.app"
  ).replace(/\/+$/, "");

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="System"
        title="Settings & diagnostics"
        description="Configuration is read from the server environment at runtime. Secrets are masked; nothing sensitive is written to the browser bundle."
        actions={
          <span className="badge-neutral">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Administrator · {admin.email}
          </span>
        }
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="text-[13px] font-semibold text-ink">Email delivery</h2>
              <p className="font-mono text-[10px] text-muted">
                Brevo transactional SMTP
              </p>
            </div>
            <Mail className="h-4 w-4 text-muted" aria-hidden="true" />
          </div>
          <dl className="card-body space-y-1.5 font-mono text-[10.5px] leading-5">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">State</dt>
              <dd className={email.configured ? "text-verified" : "text-warn"}>
                {email.configured ? "configured" : "not configured"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Host</dt>
              <dd className="truncate text-ink">{email.host}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Login</dt>
              <dd className="truncate text-ink">{email.login}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">From</dt>
              <dd className="max-w-[11rem] truncate text-ink">{email.from}</dd>
            </div>
          </dl>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="text-[13px] font-semibold text-ink">
                WhizPoint Checkout
              </h2>
              <p className="font-mono text-[10px] text-muted">
                Payment session API
              </p>
            </div>
            <KeyRound className="h-4 w-4 text-muted" aria-hidden="true" />
          </div>
          <dl className="card-body space-y-1.5 font-mono text-[10.5px] leading-5">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">State</dt>
              <dd className={checkout.configured ? "text-verified" : "text-warn"}>
                {checkout.configured ? "configured" : "api key missing"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Base URL</dt>
              <dd className="max-w-[12rem] truncate text-ink">
                {checkout.baseUrl}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">API key</dt>
              <dd className="text-ink">{checkout.apiKey}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Webhook secret</dt>
              <dd className="text-ink">{checkout.webhookSecret}</dd>
            </div>
          </dl>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="text-[13px] font-semibold text-ink">Runtime</h2>
              <p className="font-mono text-[10px] text-muted">
                Application environment
              </p>
            </div>
            <Server className="h-4 w-4 text-muted" aria-hidden="true" />
          </div>
          <dl className="card-body space-y-1.5 font-mono text-[10.5px] leading-5">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Environment</dt>
              <dd className="text-ink">{process.env.NODE_ENV || "development"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">App URL</dt>
              <dd className="max-w-[12rem] truncate text-ink">{appUrl}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Stored policy</dt>
              <dd className="text-ink">{storedPolicy}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Product</dt>
              <dd className="text-ink">v{PRODUCT.version}</dd>
            </div>
          </dl>
        </section>
      </div>

      <AdminSettingsPanel
        requireSession={policy}
        emailConfigured={email.configured}
        checkoutConfigured={checkout.configured}
        checkoutBaseUrl={checkout.baseUrl}
        checkoutApiKeyMasked={checkout.apiKey}
        checkoutWebhookSecretMasked={checkout.webhookSecret}
        appUrl={appUrl}
      />

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">
              Deployment checklist
            </h2>
            <p className="font-mono text-[10px] text-muted">
              Required before accepting real payments
            </p>
          </div>
        </div>
        <ol className="divide-y divide-line text-[12px] leading-6">
          {[
            `Set NEXT_PUBLIC_APP_URL to ${appUrl} so checkout redirects and receipt links resolve.`,
            "Set a long random JWT_SECRET and a separate DOWNLOAD_SIGNING_SECRET.",
            "Set WHIZPOINT_API_KEY and WHIZPOINT_WEBHOOK_SECRET from the checkout console.",
            `Register ${appUrl}/api/webhooks/whizpoint for checkout.session.completed.`,
            "Configure BREVO_SMTP_HOST, BREVO_SMTP_LOGIN, BREVO_SMTP_KEY and EMAIL_FROM.",
            "Point TURSO_DATABASE_URL at the production database and run a db-check.",
            "Publish a release whose SHA-256 matches the upstream installer exactly.",
            "Change the bootstrap administrator password before launch.",
          ].map((item, index) => (
            <li key={item} className="flex gap-3 px-4 py-2.5">
              <span className="font-mono text-[10px] text-muted">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="text-body">{item}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
