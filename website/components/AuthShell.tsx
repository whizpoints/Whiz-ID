import type { ReactNode } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { PRODUCT } from "@/lib/product";

export function AuthShell({
  title,
  description,
  children,
  footer,
  aside,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="border-b border-line bg-paper">
      <div className="container-site grid gap-8 py-10 sm:py-12 lg:grid-cols-[minmax(0,440px)_1fr] lg:gap-14">
        <div>
          <div className="rounded border border-line bg-white">
            <div className="border-b border-line px-5 py-4">
              <p className="eyebrow">Account access</p>
              <h1 className="mt-1 text-[24px] font-semibold leading-8 tracking-[-0.02em] text-ink">
                {title}
              </h1>
              <p className="mt-1.5 text-[13px] leading-6 text-muted">{description}</p>
            </div>
            <div className="px-5 py-5">{children}</div>
            {footer && (
              <div className="border-t border-line bg-paper px-5 py-3 text-[12px] leading-5 text-muted">
                {footer}
              </div>
            )}
          </div>

          <p className="mt-3 flex items-center justify-center gap-1.5 font-mono text-[10px] text-muted">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Secure, HTTP-only session · {PRODUCT.website.replace("https://", "")}
          </p>
        </div>

        <div className="hidden lg:block">{aside || <DefaultAside />}</div>
      </div>
    </div>
  );
}

function DefaultAside() {
  const points = [
    {
      label: "Verified before payment",
      text: "Checkout stays locked until the account email is confirmed, so receipts and download links always reach the right inbox.",
    },
    {
      label: "Unique, capped links",
      text: "Every paid order receives a signed download link with a download cap, expiry and per-request audit trail.",
    },
    {
      label: "Offline production",
      text: "Rosters, portraits, templates and printed cards stay inside your local vault on the production PC.",
    },
  ];

  return (
    <div className="rounded border border-line bg-white">
      <div className="border-b border-line px-5 py-4">
        <p className="eyebrow">Why an account</p>
        <h2 className="mt-1 text-[16px] font-semibold leading-6 text-ink">
          Licensing is separate from card production
        </h2>
      </div>
      <dl className="divide-y divide-line">
        {points.map((point, index) => (
          <div key={point.label} className="px-5 py-4">
            <dt className="flex items-baseline gap-2.5 text-[13px] font-semibold text-ink">
              <span className="font-mono text-[10px] text-muted">
                {String(index + 1).padStart(2, "0")}
              </span>
              {point.label}
            </dt>
            <dd className="mt-1 pl-[26px] text-[12.5px] leading-6 text-body">
              {point.text}
            </dd>
          </div>
        ))}
      </dl>
      <div className="border-t border-line px-5 py-3">
        <p className="text-[11.5px] leading-5 text-muted">
          Read the{" "}
          <Link href="/legal/privacy" className="link">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/legal/security" className="link">
            Security architecture
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
