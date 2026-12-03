"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Beaker,
  Database,
  KeyRound,
  Loader2,
  Mail,
  PlugZap,
  Save,
  Send,
} from "lucide-react";

export function AdminSettingsPanel({
  requireSession,
  emailConfigured,
  checkoutConfigured,
  checkoutBaseUrl,
  checkoutApiKeyMasked,
  checkoutWebhookSecretMasked,
  appUrl,
}: {
  requireSession: boolean;
  emailConfigured: boolean;
  checkoutConfigured: boolean;
  checkoutBaseUrl: string;
  checkoutApiKeyMasked: string;
  checkoutWebhookSecretMasked: string;
  appUrl: string;
}) {
  const router = useRouter();
  const [policy, setPolicy] = useState(requireSession);
  const [policyLoading, setPolicyLoading] = useState(false);
  const [policyMessage, setPolicyMessage] = useState<string | null>(null);

  const [testTo, setTestTo] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailMessage, setEmailMessage] = useState<string | null>(null);

  const [dbLoading, setDbLoading] = useState(false);
  const [dbMessage, setDbMessage] = useState<string | null>(null);

  const [baseUrl, setBaseUrl] = useState(checkoutBaseUrl);
  const [apiKey, setApiKey] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutTestLoading, setCheckoutTestLoading] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [payload, setPayload] = useState(
    JSON.stringify(
      {
        event: "checkout.session.completed",
        data: {
          sessionId: "sess_REPLACE_WITH_REAL_SESSION",
          paymentMethod: "mpesa",
          referenceNumber: "SIMULATED",
          metadata: { order_id: "ord_REPLACE" },
        },
      },
      null,
      2
    )
  );
  const [hookLoading, setHookLoading] = useState(false);
  const [hookMessage, setHookMessage] = useState<string | null>(null);

  async function savePolicy() {
    setPolicyLoading(true);
    setPolicyMessage(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "download-policy",
          require_session: policy,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      setPolicyMessage(
        response.ok
          ? data.message || "Download policy updated."
          : data.error || "Could not update the policy."
      );
      router.refresh();
    } catch {
      setPolicyMessage("Could not reach the server.");
    } finally {
      setPolicyLoading(false);
    }
  }

  async function sendTestEmail() {
    setEmailLoading(true);
    setEmailMessage(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test-email",
          to: testTo.trim() || undefined,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      setEmailMessage(
        response.ok
          ? data.message || "Test email dispatched."
          : data.error || "Could not send the test email."
      );
    } catch {
      setEmailMessage("Could not reach the server.");
    } finally {
      setEmailLoading(false);
    }
  }

  async function checkDb() {
    setDbLoading(true);
    setDbMessage(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "db-check" }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      setDbMessage(
        response.ok
          ? data.message || "Database reachable."
          : data.error || "Database check failed."
      );
    } catch {
      setDbMessage("Could not reach the server.");
    } finally {
      setDbLoading(false);
    }
  }

  async function simulateWebhook() {
    setHookLoading(true);
    setHookMessage(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "simulate-webhook", payload }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      setHookMessage(
        response.ok
          ? data.message || "Webhook simulated."
          : data.error || "Simulation failed."
      );
      router.refresh();
    } catch {
      setHookMessage("Could not reach the server.");
    } finally {
      setHookLoading(false);
    }
  }

  async function saveCheckoutConfig(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckoutLoading(true);
    setCheckoutMessage(null);
    setCheckoutError(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "checkout-config",
          base_url: baseUrl.trim(),
          api_key: apiKey.trim() || undefined,
          webhook_secret: webhookSecret.trim() || undefined,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setCheckoutError(data.error || "Could not save checkout settings.");
        return;
      }
      setApiKey("");
      setWebhookSecret("");
      setCheckoutMessage(data.message || "WhizPoint Checkout settings saved.");
      router.refresh();
    } catch {
      setCheckoutError("Could not reach the server.");
    } finally {
      setCheckoutLoading(false);
    }
  }

  async function runCheckoutTest() {
    setCheckoutTestLoading(true);
    setCheckoutMessage(null);
    setCheckoutError(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test-checkout" }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setCheckoutError(data.error || "Checkout connection test failed.");
        return;
      }
      setCheckoutMessage(data.message || "Connected to WhizPoint Checkout.");
    } catch {
      setCheckoutError("Could not reach the server.");
    } finally {
      setCheckoutTestLoading(false);
    }
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section className="card lg:col-span-2">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">
              WhizPoint Checkout API
            </h2>
            <p className="font-mono text-[10px] text-muted">
              {checkoutConfigured ? "API key configured" : "API key missing"} ·
              stored in database settings (overrides environment variables)
            </p>
          </div>
          <KeyRound className="h-4 w-4 text-muted" aria-hidden="true" />
        </div>
        <form onSubmit={saveCheckoutConfig} className="card-body space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="checkout-base-url" className="label">
                Checkout Base URL
              </label>
              <input
                id="checkout-base-url"
                type="url"
                required
                value={baseUrl}
                onChange={(event) => setBaseUrl(event.target.value)}
                placeholder="https://api.whizpoint.app"
                className="field font-mono text-[12px]"
              />
            </div>
            <div>
              <label htmlFor="checkout-api-key" className="label">
                API Key
              </label>
              <input
                id="checkout-api-key"
                type="password"
                autoComplete="off"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder={
                  checkoutConfigured
                    ? `Current: ${checkoutApiKeyMasked} (leave blank to keep)`
                    : "Enter WHIZPOINT_API_KEY"
                }
                className="field font-mono text-[12px]"
              />
            </div>
            <div>
              <label htmlFor="checkout-webhook-secret" className="label">
                Webhook Secret
              </label>
              <input
                id="checkout-webhook-secret"
                type="password"
                autoComplete="off"
                value={webhookSecret}
                onChange={(event) => setWebhookSecret(event.target.value)}
                placeholder={
                  checkoutWebhookSecretMasked !== "not set"
                    ? `Current: ${checkoutWebhookSecretMasked} (leave blank to keep)`
                    : "Enter WHIZPOINT_WEBHOOK_SECRET"
                }
                className="field font-mono text-[12px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={checkoutLoading}
              className="btn-primary btn-sm"
            >
              {checkoutLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Save checkout settings
            </button>
            <button
              type="button"
              onClick={runCheckoutTest}
              disabled={checkoutTestLoading}
              className="btn-secondary btn-sm"
            >
              {checkoutTestLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <PlugZap className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Test connection
            </button>
          </div>

          {checkoutError && (
            <p className="rounded-sm border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] leading-5 text-[#b91c1c]">
              {checkoutError}
            </p>
          )}
          {checkoutMessage && (
            <p className="rounded-sm border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-2 text-[12px] leading-5 text-verified">
              {checkoutMessage}
            </p>
          )}
        </form>
      </section>
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">Download policy</h2>
            <p className="font-mono text-[10px] text-muted">
              DOWNLOAD_REQUIRE_SESSION
            </p>
          </div>
          <Save className="h-4 w-4 text-muted" aria-hidden="true" />
        </div>
        <div className="card-body space-y-3">
          <label className="flex items-start gap-2.5 text-[12.5px] leading-6 text-body">
            <input
              type="checkbox"
              checked={policy}
              onChange={(event) => setPolicy(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded-sm border-line-strong text-accent"
            />
            <span>
              Require the matching authenticated session cookie in addition to
              the signed token.
              <span className="mt-1 block text-[11.5px] text-muted">
                Off by default so download managers and resume tools work. On,
                a leaked link cannot be used from another browser profile.
              </span>
            </span>
          </label>
          <button
            type="button"
            onClick={savePolicy}
            disabled={policyLoading}
            className="btn-secondary btn-sm"
          >
            {policyLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Save policy
          </button>
          {policyMessage && (
            <p className="text-[11.5px] leading-5 text-muted">{policyMessage}</p>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">Transactional email</h2>
            <p className="font-mono text-[10px] text-muted">
              {emailConfigured ? "Brevo SMTP configured" : "SMTP not configured"}
            </p>
          </div>
          <Mail className="h-4 w-4 text-muted" aria-hidden="true" />
        </div>
        <div className="card-body space-y-3">
          <div>
            <label htmlFor="test-email-to" className="label">
              Send test email to
            </label>
            <input
              id="test-email-to"
              value={testTo}
              onChange={(event) => setTestTo(event.target.value)}
              type="email"
              placeholder="Leave blank to use the administrator email"
              className="field"
            />
          </div>
          <button
            type="button"
            onClick={sendTestEmail}
            disabled={emailLoading}
            className="btn-secondary btn-sm"
          >
            {emailLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Send test email
          </button>
          {emailMessage && (
            <p className="text-[11.5px] leading-5 text-muted">{emailMessage}</p>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">Database health</h2>
            <p className="font-mono text-[10px] text-muted">libSQL / Turso</p>
          </div>
          <Database className="h-4 w-4 text-muted" aria-hidden="true" />
        </div>
        <div className="card-body space-y-3">
          <button
            type="button"
            onClick={checkDb}
            disabled={dbLoading}
            className="btn-secondary btn-sm"
          >
            {dbLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Run connectivity check
          </button>
          {dbMessage && (
            <p className="text-[11.5px] leading-5 text-muted">{dbMessage}</p>
          )}
          <div className="rounded-sm border border-line bg-paper px-3 py-2 font-mono text-[10.5px] leading-5 text-muted">
            <p>Base URL: {appUrl}</p>
            <p>
              Checkout: {checkoutConfigured ? "configured" : "missing API key"}
            </p>
            <p>
              Webhook:{" "}
              {process.env.NEXT_PUBLIC_APP_URL
                ? `${appUrl}/api/webhooks/whizpoint`
                : "/api/webhooks/whizpoint"}
            </p>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">
              Webhook simulator
            </h2>
            <p className="font-mono text-[10px] text-muted">
              checkout.session.completed
            </p>
          </div>
          <Beaker className="h-4 w-4 text-muted" aria-hidden="true" />
        </div>
        <div className="card-body space-y-3">
          <textarea
            value={payload}
            onChange={(event) => setPayload(event.target.value)}
            rows={9}
            spellCheck={false}
            className="field-mono resize-y text-[11.5px] leading-5"
            aria-label="Simulated webhook payload"
          />
          <p className="text-[11px] leading-5 text-muted">
            Only pending orders can be fulfilled. Paid amounts are not verified
            in simulation mode — use the real signed webhook in production.
          </p>
          <button
            type="button"
            onClick={simulateWebhook}
            disabled={hookLoading}
            className="btn-secondary btn-sm"
          >
            {hookLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Beaker className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Simulate completion
          </button>
          {hookMessage && (
            <p className="text-[11.5px] leading-5 text-muted">{hookMessage}</p>
          )}
        </div>
      </section>
    </div>
  );
}
