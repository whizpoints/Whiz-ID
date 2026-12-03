import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Download,
  KeyRound,
  MailWarning,
  Receipt,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { DeactivatePcButton } from "@/components/account/DeactivatePcButton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { TokenActions } from "@/components/account/TokenActions";
import { requireUserPage } from "@/lib/auth";
import { downloadUrlForToken } from "@/lib/downloadTokens";
import {
  getUserActivations,
  getUserDownloadTokens,
  getUserLicenses,
  getUserOrders,
} from "@/lib/queries";
import { PRODUCT } from "@/lib/product";
import type { DownloadTokenRow } from "@/lib/types";
import { formatDate, formatDateTime, formatKes } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Licenses & downloads",
  description: "Manage your WhizPoint ID licenses, receipts and download links.",
  robots: { index: false, follow: false },
};

function tokenStateOf(token?: DownloadTokenRow) {
  if (!token) return "none" as const;
  if (token.is_revoked) return "revoked" as const;
  if (new Date(token.expires_at).getTime() <= Date.now()) return "expired" as const;
  if (token.download_count >= token.max_downloads) return "exhausted" as const;
  return "ok" as const;
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: { verify?: string };
}) {
  const user = await requireUserPage("/account");

  const [orders, licenses, tokens, activations] = await Promise.all([
    getUserOrders(user.id),
    getUserLicenses(user.id),
    getUserDownloadTokens(user.id),
    getUserActivations(user.id),
  ]);

  const activeActivations = activations.filter(
    (activation) => activation.status === "ACTIVE"
  );
  const activationsByLicense = new Map<string, typeof activeActivations>();
  for (const activation of activeActivations) {
    const list = activationsByLicense.get(activation.license_id) || [];
    list.push(activation);
    activationsByLicense.set(activation.license_id, list);
  }

  const latestToken = new Map<string, (typeof tokens)[number]>();
  for (const token of tokens) {
    if (!latestToken.has(token.order_id)) latestToken.set(token.order_id, token);
  }

  const completed = orders.filter((order) => order.status === "COMPLETED");
  const activeLicenses = licenses.filter((license) => license.status === "ACTIVE");
  const usedDownloads = Array.from(latestToken.values()).reduce(
    (sum, token) => sum + token.download_count,
    0
  );

  const showVerifyNotice = !user.email_verified;

  return (
    <div className="border-b border-line bg-paper">
      <div className="container-site py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="font-mono text-[10px] text-muted">
              <Link href="/" className="hover:text-ink">
                Home
              </Link>
              <span className="px-1.5">/</span>
              <span className="text-ink">Account</span>
            </nav>
            <p className="eyebrow mt-3">Licenses &amp; downloads</p>
            <h1 className="mt-1 text-[26px] font-semibold leading-9 tracking-[-0.025em] text-ink sm:text-[32px] sm:leading-10">
              {user.name}
            </h1>
            <p className="mt-1 text-[12.5px] text-muted">
              {user.email}
              {user.organization_name ? ` · ${user.organization_name}` : ""}
              {user.phone ? ` · ${user.phone}` : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {user.email_verified ? (
                <span className="badge-success">
                  <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                  email verified
                </span>
              ) : (
                <span className="badge-warn">
                  <MailWarning className="h-3 w-3" aria-hidden="true" />
                  email unverified
                </span>
              )}
              <span className="badge-neutral">
                member since {formatDate(user.created_at)}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {user.role === "ADMIN" && (
              <Link href="/admin" className="btn-primary btn-sm">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Admin console
              </Link>
            )}
            <Link href="/#pricing" className="btn-primary btn-sm">
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              Add a license
            </Link>
            <Link href="/docs" className="btn-secondary btn-sm">
              Documentation
            </Link>
          </div>
        </div>

        {showVerifyNotice && (
          <div className="mt-4 flex flex-col gap-2 rounded border border-[#fde68a] bg-[#fffbeb] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <TriangleAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-warn"
                aria-hidden="true"
              />
              <div>
                <p className="text-[12.5px] font-semibold text-ink">
                  Checkout is locked until this email is verified
                </p>
                <p className="mt-0.5 text-[11.5px] leading-5 text-body">
                  Open the verification link sent to {user.email}. The server
                  rejects checkout with HTTP&nbsp;403 while the address is
                  unconfirmed.
                </p>
              </div>
            </div>
            <Link
              href={`/verify-email?email=${encodeURIComponent(user.email)}${
                searchParams.verify === "1" ? "&required=1" : ""
              }`}
              className="btn-secondary btn-sm shrink-0"
            >
              Resend verification
            </Link>
          </div>
        )}

        <section
          aria-label="Account summary"
          className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line md:grid-cols-4"
        >
          {[
            {
              label: "Completed orders",
              value: String(completed.length),
              detail: `${orders.length} total`,
            },
            {
              label: "Active licenses",
              value: String(activeLicenses.length),
              detail: "status = ACTIVE",
            },
            {
              label: "Download links",
              value: String(tokens.length),
              detail: `${usedDownloads} downloads used`,
            },
            {
              label: "Edition",
              value: `v${PRODUCT.version}`,
              detail: "Windows x64",
            },
          ].map((item) => (
            <div key={item.label} className="bg-white px-4 py-3">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
                {item.label}
              </p>
              <p className="mt-1 text-[18px] font-semibold leading-6 text-ink">
                {item.value}
              </p>
              <p className="font-mono text-[9.5px] text-muted">{item.detail}</p>
            </div>
          ))}
        </section>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.65fr_1fr]">
          <div className="min-w-0 space-y-5">
            <section className="card min-w-0">
              <div className="card-header">
                <div>
                  <h2 className="text-[13px] font-semibold text-ink">
                    Orders &amp; download links
                  </h2>
                  <p className="font-mono text-[10px] text-muted">
                    Unique, capped links bound to this account
                  </p>
                </div>
                <Receipt className="h-4 w-4 text-muted" aria-hidden="true" />
              </div>

              {orders.length === 0 ? (
                <div className="card-body">
                  <p className="text-[12.5px] leading-6 text-body">
                    No orders yet. Choose a license plan to start a secure
                    WhizPoint Checkout session. M-Pesa Express and PayPal / card
                    are supported.
                  </p>
                  <Link href="/#pricing" className="btn-primary btn-sm mt-3">
                    View pricing
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {orders.map((order) => {
                    const token = latestToken.get(order.id);
                    const state = tokenStateOf(token);
                    return (
                      <li key={order.id} className="px-4 py-4 sm:px-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-[13px] font-semibold text-ink">
                                {order.plan_name}
                              </p>
                              <StatusBadge status={order.status} />
                            </div>
                            <p className="mt-1 font-mono text-[10px] text-muted">
                              {order.id} · {formatDateTime(order.created_at)}
                            </p>
                            <p className="mt-1 font-mono text-[10.5px] text-body">
                              {formatKes(order.amount)} ·{" "}
                              {order.payment_method || "checkout"}
                              {order.reference_number
                                ? ` · ${order.reference_number}`
                                : ""}
                            </p>
                          </div>
                          {order.license_key && (
                            <div className="shrink-0 rounded-sm border border-line bg-paper px-2.5 py-1.5">
                              <p className="font-mono text-[9px] uppercase tracking-[0.07em] text-muted">
                                License key
                              </p>
                              <p className="font-mono text-[11px] text-ink">
                                {order.license_key}
                              </p>
                            </div>
                          )}
                        </div>

                        {order.status === "COMPLETED" && token ? (
                          <div className="mt-3 rounded-sm border border-line bg-paper px-3 py-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-[11.5px] font-medium text-ink">
                                  WhizPoint ID v{token.release_version} ·{" "}
                                  {token.release_size_label}
                                </p>
                                <p className="font-mono text-[9.5px] text-muted">
                                  {token.download_count}/{token.max_downloads}{" "}
                                  downloads · expires{" "}
                                  {formatDateTime(token.expires_at)}
                                </p>
                              </div>
                              <StatusBadge status={state} />
                            </div>
                            {token.token.startsWith("wdl_") ? (
                              <div className="mt-2">
                                <TokenActions
                                  tokenId={token.id}
                                  orderId={order.id}
                                  url={downloadUrlForToken(token.token)}
                                  disabled={state !== "ok"}
                                />
                              </div>
                            ) : null}
                            <p className="mt-2 break-all font-mono text-[9px] text-muted">
                              {downloadUrlForToken(token.token)}
                            </p>
                          </div>
                        ) : order.status === "COMPLETED" ? (
                          <p className="mt-2 rounded-sm border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[11.5px] leading-5 text-body">
                            Payment recorded. A download link will appear here once
                            an administrator publishes an active release. Contact{" "}
                            <a
                              href={`mailto:${PRODUCT.supportEmail}`}
                              className="link"
                            >
                              {PRODUCT.supportEmail}
                            </a>{" "}
                            and quote {order.id}.
                          </p>
                        ) : order.status === "PENDING" ? (
                          <p className="mt-2 text-[11.5px] leading-5 text-muted">
                            Awaiting payment confirmation. If you completed
                            payment, open the checkout return page or contact
                            support with the order ID.
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="card min-w-0">
              <div className="card-header">
                <div>
                  <h2 className="text-[13px] font-semibold text-ink">
                    Licenses
                  </h2>
                  <p className="font-mono text-[10px] text-muted">
                    Seat allowance per activation
                  </p>
                </div>
                <KeyRound className="h-4 w-4 text-muted" aria-hidden="true" />
              </div>

              {licenses.length === 0 ? (
                <div className="card-body">
                  <p className="text-[12.5px] leading-6 text-muted">
                    No license keys issued yet. A key is generated automatically
                    when a payment is confirmed or an administrator grants a
                    manual license.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {licenses.map((license) => {
                    const pcs = activationsByLicense.get(license.id) || [];
                    return (
                    <li
                      key={license.id}
                      className="px-4 py-3 sm:px-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-[12px] font-medium text-ink">
                            {license.license_key}
                          </p>
                          <p className="mt-0.5 font-mono text-[9.5px] text-muted">
                            {license.max_seats >= 999
                              ? "site license"
                              : `${license.max_seats} seat${
                                  license.max_seats === 1 ? "" : "s"
                                }`}{" "}
                            · issued {formatDate(license.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={license.status} />
                          <CopyButton
                            value={license.license_key}
                            label="Copy key"
                            copiedLabel="Copied"
                          />
                        </div>
                      </div>

                      {license.status === "ACTIVE" && (
                        <div className="mt-3 rounded-sm border border-line bg-paper px-3 py-2">
                          <p className="font-mono text-[9px] uppercase tracking-[0.07em] text-muted">
                            Activated PCs · {pcs.length}/{license.max_seats}
                          </p>
                          {pcs.length === 0 ? (
                            <p className="mt-1 text-[11px] leading-5 text-muted">
                              No PC is using this license yet. Enter the key in
                              the desktop app to activate one.
                            </p>
                          ) : (
                            <ul className="mt-1 divide-y divide-line">
                              {pcs.map((pc) => (
                                <li
                                  key={pc.id}
                                  className="flex items-center justify-between gap-3 py-1.5"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-[11.5px] text-ink">
                                      {pc.machine_name || "Unnamed PC"}
                                    </p>
                                    <p className="font-mono text-[9px] text-muted">
                                      last seen {formatDateTime(pc.last_seen_at)}
                                    </p>
                                  </div>
                                  <DeactivatePcButton
                                    activationId={pc.id}
                                    machineName={pc.machine_name || "this PC"}
                                  />
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-4">
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="text-[13px] font-semibold text-ink">
                    Installer facts
                  </h2>
                  <p className="font-mono text-[10px] text-muted">
                    Verify before running
                  </p>
                </div>
                <Download className="h-4 w-4 text-muted" aria-hidden="true" />
              </div>
              <dl className="card-body space-y-2 text-[11.5px] leading-5">
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.07em] text-muted">
                    File
                  </dt>
                  <dd className="break-all font-mono text-[10.5px] text-ink">
                    {PRODUCT.installer}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.07em] text-muted">
                    Size
                  </dt>
                  <dd className="font-mono text-[11px] text-ink">
                    {PRODUCT.installerSizeLabel} ·{" "}
                    {PRODUCT.installerSizeBytes.toLocaleString("en-US")} bytes
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.07em] text-muted">
                    SHA-256
                  </dt>
                  <dd className="break-all rounded-sm border border-line bg-paper px-2 py-1.5 font-mono text-[9px] leading-4 text-body">
                    {PRODUCT.installerSha256}
                  </dd>
                </div>
              </dl>
              <div className="border-t border-line px-4 py-3">
                <Link href="/specs#integrity" className="btn-secondary btn-sm w-full">
                  Verify on Specifications
                </Link>
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="text-[13px] font-semibold text-ink">
                  Support
                </h2>
                <ShieldCheck className="h-4 w-4 text-muted" aria-hidden="true" />
              </div>
              <div className="card-body space-y-2 text-[11.5px] leading-5 text-body">
                <p>
                  Include your account email and order ID for payment or
                  download-link issues. Installer and calibration help is handled
                  by the support desk.
                </p>
                <div className="grid gap-1.5">
                  <a
                    href={PRODUCT.ticketPortal}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary btn-sm w-full"
                  >
                    Official support portal
                  </a>
                  <a
                    href={`mailto:${PRODUCT.supportEmail}`}
                    className="btn-ghost btn-sm w-full"
                  >
                    {PRODUCT.supportEmail}
                  </a>
                  <a
                    href={PRODUCT.supportWhatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-ghost btn-sm w-full"
                  >
                    WhatsApp {PRODUCT.supportPhoneDisplay}
                  </a>
                </div>
              </div>
            </section>

            <p className="rounded border border-line bg-white px-4 py-3 text-[11px] leading-5 text-muted">
              Card production data never leaves your desktop vault at{" "}
              <code className="rounded-sm border border-line bg-paper px-1 py-0.5 font-mono text-[10px] text-ink">
                {PRODUCT.vaultPath}
              </code>
              . This portal stores only account, order, license and download
              audit records.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
