import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CreditCard,
  Lock,
  MailWarning,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import { CheckoutButton } from "@/components/CheckoutButton";
import { VerifyActions } from "@/components/auth/VerifyActions";
import { requireUserPage } from "@/lib/auth";
import { getActivePlansSafe } from "@/lib/queries";
import type { PlanRow } from "@/lib/types";
import { formatKes } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Purchase a WhizPoint ID v1.4.x license with M-Pesa Express or PayPal / card through WhizPoint Checkout.",
  robots: { index: false, follow: false },
};

function planFeatures(plan: PlanRow): string[] {
  if (!plan.features_json) return [];
  try {
    const parsed = JSON.parse(plan.features_json);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export default async function CheckoutPage() {
  const user = await requireUserPage("/checkout");
  const plans = await getActivePlansSafe();
  const verified = Boolean(user.email_verified);

  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="container-site py-8 sm:py-10">
          <nav aria-label="Breadcrumb" className="font-mono text-[10px] text-muted">
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
            <span className="px-1.5">/</span>
            <Link href="/account" className="hover:text-ink">
              Account
            </Link>
            <span className="px-1.5">/</span>
            <span className="text-ink">Checkout</span>
          </nav>
          <p className="eyebrow mt-3">Secure checkout</p>
          <h1 className="mt-1.5 max-w-[30ch] text-[30px] font-semibold leading-9 tracking-[-0.03em] text-ink sm:text-[36px] sm:leading-10">
            Choose a license
          </h1>
          <p className="mt-2 max-w-[70ch] text-[13.5px] leading-7 text-body">
            One-time pricing in Kenyan Shillings. WhizPoint Checkout handles
            M-Pesa Express and PayPal / card payments, then returns you here with
            a receipt and a unique, capped download link bound to{" "}
            <span className="font-mono text-[12.5px] text-ink">{user.email}</span>.
          </p>
        </div>
      </section>

      <section className="bg-paper">
        <div className="container-site py-8 sm:py-10">
          {!verified ? (
            <div className="mx-auto max-w-[640px]">
              <div className="rounded border border-line bg-white">
                <div className="flex items-start gap-3 border-b border-line px-5 py-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[#fde68a] bg-[#fffbeb]">
                    <MailWarning className="h-4 w-4 text-warn" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-semibold leading-6 text-ink">
                      Verify your email before payment
                    </h2>
                    <p className="mt-0.5 text-[12.5px] leading-6 text-muted">
                      Checkout is locked until{" "}
                      <span className="font-mono text-[11.5px] text-ink">
                        {user.email}
                      </span>{" "}
                      is confirmed. This ensures the receipt and download link
                      reach the right inbox.
                    </p>
                  </div>
                </div>
                <div className="px-5 py-5">
                  <VerifyActions email={user.email} verified={verified} />
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
              <div className="space-y-3">
                {plans.map((plan) => {
                  const featured = plan.slug === "studio-bureau-pack";
                  return (
                    <div
                      key={plan.id}
                      className={
                        featured
                          ? "rounded border-2 border-ink bg-white"
                          : "rounded border border-line bg-white"
                      }
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-[14px] font-semibold leading-5 text-ink">
                              {plan.name}
                            </h2>
                            {featured && <span className="badge-info">Most common</span>}
                          </div>
                          <p className="mt-1 max-w-[52ch] text-[12px] leading-5 text-muted">
                            {plan.description}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-ink">
                            {formatKes(plan.price_kes)}
                          </p>
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.07em] text-muted">
                            one-off Â· KES
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-x-6 gap-y-1.5 px-4 py-3.5 sm:grid-cols-2">
                        {planFeatures(plan).map((feature) => (
                          <p
                            key={feature}
                            className="flex gap-2 text-[12px] leading-5 text-body"
                          >
                            <Check
                              className="mt-[3px] h-3.5 w-3.5 shrink-0 text-verified"
                              aria-hidden="true"
                            />
                            <span>{feature}</span>
                          </p>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper px-4 py-3">
                        <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
                          {plan.max_seats >= 999
                            ? "Unlimited site seats"
                            : `${plan.max_seats} workstation seat${plan.max_seats === 1 ? "" : "s"}`}{" "}
                          Â· lifetime v1.4.x
                        </p>
                        <CheckoutButton
                          planId={plan.id}
                          planName={plan.name}
                          authenticated
                          verified={verified}
                          className={featured ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
                          label="Purchase license"
                        />
                      </div>
                    </div>
                  );
                })}

                <p className="flex items-start gap-2 rounded border border-line bg-white px-4 py-3 text-[11.5px] leading-5 text-muted">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                  Card details and M-Pesa prompts are handled entirely by
                  WhizPoint Checkout. This site never sees or stores your payment
                  credentials. Pricing and eligibility are governed by the{" "}
                  <Link href="/legal/refunds" className="link">
                    Refunds &amp; Billing policy
                  </Link>
                  .
                </p>
              </div>

              <aside className="space-y-3 lg:sticky lg:top-20">
                <div className="card">
                  <div className="card-header flex items-center gap-2">
                    <ReceiptText className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                    <p className="text-[12.5px] font-semibold text-ink">
                      What happens after payment
                    </p>
                  </div>
                  <div className="card-body">
                    <ol className="space-y-3">
                      {[
                        "WhizPoint Checkout confirms the transaction and returns you to the success page.",
                        "The order is reconciled server-side, then a license key and signed download link are created.",
                        "The link is emailed to your verified address and appears under Account â†’ Downloads.",
                        "Download the v1.4.7 installer, verify its SHA-256, then activate on the licensed PC.",
                      ].map((step, index) => (
                        <li key={step} className="flex gap-2.5">
                          <span className="font-mono text-[10px] leading-5 text-muted">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="text-[12px] leading-5 text-body">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                <div className="card">
                  <div className="card-header flex items-center gap-2">
                    <CreditCard className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                    <p className="text-[12.5px] font-semibold text-ink">Accepted methods</p>
                  </div>
                  <div className="card-body space-y-2 text-[12px] leading-5 text-body">
                    <p className="flex items-center justify-between gap-2 border-b border-line pb-2">
                      <span>M-Pesa Express</span>
                      <span className="font-mono text-[10px] text-verified">STK push</span>
                    </p>
                    <p className="flex items-center justify-between gap-2 border-b border-line pb-2">
                      <span>PayPal</span>
                      <span className="font-mono text-[10px] text-verified">verified</span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>Visa Â· Mastercard Â· AMEX</span>
                      <span className="font-mono text-[10px] text-verified">card</span>
                    </p>
                    <p className="pt-1 font-mono text-[10px] leading-5 text-muted">
                      Settlement is zero-escrow. WhizPoint Solutions does not store
                      card numbers or M-Pesa PINs.
                    </p>
                  </div>
                </div>

                <div className="callout-info">
                  <p className="flex items-center gap-2 text-[12px] font-semibold text-ink">
                    <ShieldCheck className="h-3.5 w-3.5 text-verified" aria-hidden="true" />
                    Need an invoice or PO?
                  </p>
                  <p className="mt-1 text-[11.5px] leading-5">
                    Use the{" "}
                    <a
                      href="https://www.whizpoint.app/contacts"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link"
                    >
                      official ticket portal
                    </a>{" "}
                    before paying so we can issue a quotation for your school or
                    bureau.
                  </p>
                </div>

                <Link href="/account" className="btn-ghost btn-sm w-full">
                  Back to account
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </aside>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
