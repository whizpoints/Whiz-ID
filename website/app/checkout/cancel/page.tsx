import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CreditCard, Receipt } from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireUserPage } from "@/lib/auth";
import { getOrderForUser } from "@/lib/queries";
import { safeJsonParse } from "@/lib/validation";
import { PRODUCT } from "@/lib/product";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout cancelled",
  description: "WhizPoint ID checkout was cancelled.",
  robots: { index: false, follow: false },
};

export default async function CheckoutCancelPage({
  searchParams,
}: {
  searchParams: { order_id?: string };
}) {
  const orderId = (searchParams.order_id || "").trim();
  const user = await requireUserPage(
    `/checkout/cancel${orderId ? `?order_id=${encodeURIComponent(orderId)}` : ""}`
  );

  const order = orderId ? await getOrderForUser(orderId, user.id) : null;
  const metadata = safeJsonParse<{ checkoutUrl?: string }>(
    order?.metadata_json || null,
    {}
  );

  return (
    <div className="border-b border-line bg-paper">
      <div className="container-site max-w-[760px] py-8 sm:py-10">
        <nav aria-label="Breadcrumb" className="mb-3 font-mono text-[10px] text-muted">
          <Link href="/" className="hover:text-ink">
            Home
          </Link>
          <span className="px-1.5">/</span>
          <span className="text-ink">Checkout cancelled</span>
        </nav>

        <div className="card">
          <div className="card-header">
            <div>
              <p className="eyebrow">Checkout</p>
              <h1 className="mt-1 text-[20px] font-semibold leading-7 tracking-[-0.02em] text-ink">
                Checkout was cancelled
              </h1>
            </div>
            {order ? (
              <StatusBadge status={order.status} />
            ) : (
              <span className="badge-neutral">no order</span>
            )}
          </div>

          <div className="card-body space-y-4">
            <p className="text-[13px] leading-6 text-body">
              You left the hosted checkout before it completed. No new charge,
              license or download link was created by cancelling.
              {order?.status === "COMPLETED"
                ? " This order is already marked paid, so its license remains active."
                : ""}
            </p>

            {order ? (
              <>
                <dl className="overflow-hidden rounded border border-line">
                  {[
                    ["Order", order.id],
                    ["Plan", order.plan_name],
                    ["Amount", `${order.currency} ${order.amount.toLocaleString("en-KE")}`],
                    ["Status", order.status],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex flex-wrap justify-between gap-2 border-b border-line px-3 py-2 last:border-b-0"
                    >
                      <dt className="font-mono text-[9.5px] uppercase tracking-[0.07em] text-muted">
                        {label}
                      </dt>
                      <dd className="font-mono text-[10.5px] text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>

                <div className="flex flex-wrap gap-2">
                  {order.status === "PENDING" && metadata.checkoutUrl ? (
                    <a
                      href={metadata.checkoutUrl}
                      className="btn-primary btn-sm"
                    >
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      Resume this checkout
                    </a>
                  ) : (
                    <Link href="/#pricing" className="btn-primary btn-sm">
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      Start a new checkout
                    </Link>
                  )}
                  <Link href="/account" className="btn-secondary btn-sm">
                    <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                    Open account
                  </Link>
                  <Link href="/" className="btn-ghost btn-sm">
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to site
                  </Link>
                </div>

                <p className="rounded-sm border border-line bg-paper px-3 py-2 text-[11px] leading-5 text-muted">
                  If money left your account but this order still shows pending,
                  wait for the signed webhook or send order {order.id} to{" "}
                  <a href={`mailto:${PRODUCT.supportEmail}`} className="link">
                    {PRODUCT.supportEmail}
                  </a>
                  . Never pay twice for the same order.
                </p>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-[12.5px] leading-6 text-muted">
                  No matching order was found for this account. You can return to
                  the pricing table at any time.
                </p>
                <Link href="/#pricing" className="btn-primary btn-sm">
                  View pricing
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
