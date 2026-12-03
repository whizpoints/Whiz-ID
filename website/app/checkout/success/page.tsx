import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Clock3,
  Download,
  KeyRound,
  Receipt,
  TriangleAlert,
} from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { SuccessPoller } from "@/components/checkout/SuccessPoller";
import { TokenActions } from "@/components/account/TokenActions";
import { requireUserPage } from "@/lib/auth";
import { downloadUrlForToken } from "@/lib/downloadTokens";
import { getLatestTokenForOrder, getOrderForUser, getReleaseById } from "@/lib/queries";
import { reconcileOrder } from "@/lib/reconcile";
import { PRODUCT } from "@/lib/product";
import { formatDateTime, formatKes } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order status",
  description: "WhizPoint ID checkout result.",
  robots: { index: false, follow: false },
};

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: { order_id?: string };
}) {
  const orderId = (searchParams.order_id || "").trim();
  const user = await requireUserPage(
    `/checkout/success${orderId ? `?order_id=${encodeURIComponent(orderId)}` : ""}`
  );

  if (!orderId) {
    return (
      <Shell>
        <div className="card">
          <div className="card-header">
            <h1 className="text-[16px] font-semibold text-ink">
              No order specified
            </h1>
            <TriangleAlert className="h-4 w-4 text-warn" aria-hidden="true" />
          </div>
          <div className="card-body space-y-3">
            <p className="text-[12.5px] leading-6 text-body">
              This page needs an order ID from the checkout redirect. Open your
              account to review every order and download link.
            </p>
            <Link href="/account" className="btn-primary btn-sm">
              Open account
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Shell>
    );
  }

  let order = await getOrderForUser(orderId, user.id);

  if (!order) {
    return (
      <Shell>
        <div className="card">
          <div className="card-header">
            <h1 className="text-[16px] font-semibold text-ink">
              Order not found
            </h1>
            <TriangleAlert className="h-4 w-4 text-warn" aria-hidden="true" />
          </div>
          <div className="card-body space-y-3">
            <p className="text-[12.5px] leading-6 text-body">
              {orderId} does not belong to this account, or it no longer exists.
              Sign in with the purchasing account to view its downloads.
            </p>
            <Link href="/account" className="btn-primary btn-sm">
              Go to account
            </Link>
          </div>
        </div>
      </Shell>
    );
  }

  let reconcileError: string | null = null;
  try {
    const result = await reconcileOrder(orderId, user.id);
    if (result.order) order = result.order;
    if (result.error && order.status !== "COMPLETED") {
      reconcileError = result.error;
    }
  } catch {
    reconcileError = "Could not reach WhizPoint Checkout.";
  }

  const token = await getLatestTokenForOrder(order.id);
  const release = token ? await getReleaseById(token.release_id) : null;
  const tokenUsable = Boolean(
    token &&
      !token.is_revoked &&
      new Date(token.expires_at).getTime() > Date.now() &&
      token.download_count < token.max_downloads
  );
  const completed = order.status === "COMPLETED";
  const failed = ["FAILED", "CANCELLED", "REFUNDED"].includes(order.status);

  return (
    <Shell>
      <div className="card">
        <div className="card-header">
          <div>
            <p className="eyebrow">Checkout result</p>
            <h1 className="mt-1 text-[20px] font-semibold leading-7 tracking-[-0.02em] text-ink">
              {completed
                ? "Payment confirmed"
                : failed
                  ? "Checkout did not complete"
                  : "Confirming your payment"}
            </h1>
          </div>
          <StatusBadge status={order.status} />
        </div>

        <div className="card-body space-y-4">
          {completed ? (
            <div className="flex items-start gap-2 rounded-sm border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-2.5">
              <BadgeCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-verified"
                aria-hidden="true"
              />
              <div>
                <p className="text-[12.5px] font-semibold text-ink">
                  Your license is active
                </p>
                <p className="mt-0.5 text-[11.5px] leading-5 text-body">
                  A receipt with the license key and unique download link has been
                  sent to {user.email} when SMTP is configured.
                </p>
              </div>
            </div>
          ) : failed ? (
            <div className="flex items-start gap-2 rounded-sm border border-[#fecaca] bg-[#fef2f2] px-3 py-2.5">
              <TriangleAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[#b91c1c]"
                aria-hidden="true"
              />
              <p className="text-[11.5px] leading-5 text-body">
                This checkout is {order.status.toLowerCase()}. No license or
                download slot was issued. Start a new checkout from the pricing
                table or contact support with order {order.id}.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-2 rounded-sm border border-[#fde68a] bg-[#fffbeb] px-3 py-2.5">
                <Clock3
                  className="mt-0.5 h-4 w-4 shrink-0 text-warn"
                  aria-hidden="true"
                />
                <p className="text-[11.5px] leading-5 text-body">
                  The hosted checkout returned before the payment webhook. Keep
                  this page open; it checks the gateway directly and will update
                  when the order is marked complete.
                </p>
              </div>
              <SuccessPoller orderId={order.id} />
              {reconcileError && (
                <p className="font-mono text-[10px] leading-5 text-muted">
                  Gateway: {reconcileError}
                </p>
              )}
            </>
          )}

          <dl className="overflow-hidden rounded border border-line">
            {[
              ["Order", order.id],
              ["Plan", order.plan_name],
              ["Amount", formatKes(order.amount)],
              [
                "Payment method",
                order.payment_method
                  ? order.payment_method === "mpesa"
                    ? "M-Pesa Express"
                    : order.payment_method === "paypal"
                      ? "PayPal / card"
                      : order.payment_method
                  : "—",
              ],
              ["Reference", order.reference_number || "—"],
              ["Created", formatDateTime(order.created_at)],
              ["Paid", formatDateTime(order.paid_at)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex flex-wrap justify-between gap-2 border-b border-line px-3 py-2 last:border-b-0"
              >
                <dt className="font-mono text-[9.5px] uppercase tracking-[0.07em] text-muted">
                  {label}
                </dt>
                <dd className="max-w-[70%] break-all text-right font-mono text-[10.5px] text-ink">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {order.license_key && (
            <div className="rounded-sm border border-line bg-paper px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.07em] text-muted">
                    License key
                  </p>
                  <p className="font-mono text-[12px] text-ink">
                    {order.license_key}
                  </p>
                </div>
                <CopyButton value={order.license_key} label="Copy key" />
              </div>
            </div>
          )}

          {completed && token ? (
            <div className="rounded border border-line px-3 py-3">
              <div className="flex items-start gap-2">
                <Download
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-ink">
                    {PRODUCT.installer} ·{" "}
                    {release?.file_size_label || PRODUCT.installerSizeLabel}
                  </p>
                  <p className="mt-0.5 font-mono text-[9.5px] text-muted">
                    {token.download_count}/{token.max_downloads} downloads used ·
                    expires {formatDateTime(token.expires_at)}
                  </p>
                  <p className="mt-1 break-all font-mono text-[9px] text-muted">
                    {downloadUrlForToken(token.token)}
                  </p>
                  <div className="mt-2">
                    <TokenActions
                      tokenId={token.id}
                      orderId={order.id}
                      url={downloadUrlForToken(token.token)}
                      disabled={!tokenUsable}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : completed ? (
            <div className="rounded-sm border border-[#fde68a] bg-[#fffbeb] px-3 py-2.5">
              <p className="text-[11.5px] leading-5 text-body">
                Payment recorded, but no active release is published yet. A
                download link will appear in your account once an administrator
                publishes the installer. Quote order {order.id} to support.
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <Link href="/account" className="btn-primary btn-sm">
              <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
              Licenses &amp; downloads
            </Link>
            {completed ? (
              <Link href="/install" className="btn-secondary btn-sm">
                Installation guide
              </Link>
            ) : (
              <Link href="/#pricing" className="btn-secondary btn-sm">
                Return to pricing
              </Link>
            )}
            <a
              href={`mailto:${PRODUCT.supportEmail}?subject=${encodeURIComponent(
                `Order ${order.id}`
              )}`}
              className="btn-ghost btn-sm"
            >
              Contact support
            </a>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded border border-line bg-white px-4 py-3">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        <p className="text-[11px] leading-5 text-muted">
          Keep the installer checksum handy. Verify SHA-256{" "}
          <span className="break-all font-mono text-[10px] text-ink">
            {PRODUCT.installerSha256}
          </span>{" "}
          before running the setup file. It is also printed on the{" "}
          <Link href="/specs#integrity" className="link">
            Specifications
          </Link>{" "}
          page.
        </p>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-b border-line bg-paper">
      <div className="container-site max-w-[820px] py-8 sm:py-10">
        <nav aria-label="Breadcrumb" className="mb-3 font-mono text-[10px] text-muted">
          <Link href="/" className="hover:text-ink">
            Home
          </Link>
          <span className="px-1.5">/</span>
          <Link href="/account" className="hover:text-ink">
            Account
          </Link>
          <span className="px-1.5">/</span>
          <span className="text-ink">Checkout result</span>
        </nav>
        {children}
      </div>
    </div>
  );
}
