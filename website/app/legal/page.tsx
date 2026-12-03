import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, ShieldCheck } from "lucide-react";
import { LEGAL_DOCS } from "@/lib/legal";
import { PRODUCT } from "@/lib/product";

export const metadata: Metadata = {
  title: "Legal & compliance",
  description:
    "WhizPoint ID legal documents: privacy policy, terms and EULA, refunds and billing, security architecture, and cookie policy.",
  alternates: { canonical: "/legal" },
};

export default function LegalIndexPage() {
  return (
    <div className="container-site py-8 sm:py-10">
      <nav aria-label="Breadcrumb" className="font-mono text-[10px] text-muted">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        <span className="px-1.5">/</span>
        <span className="text-ink">Legal</span>
      </nav>

      <div className="mt-3 border-b border-line pb-5">
        <p className="eyebrow">Legal &amp; compliance</p>
        <h1 className="mt-1.5 text-[30px] font-semibold leading-9 tracking-[-0.03em] text-ink sm:text-[36px] sm:leading-10">
          Documents and policies
        </h1>
        <p className="mt-3 max-w-[68ch] text-[14px] leading-7 text-body">
          WhizPoint ID separates offline desktop card production from the website
          account, licensing and payment reference data that WhizPoint Solutions
          actually handles. These documents state each boundary explicitly.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="badge-neutral">Effective {PRODUCT.effectiveDate}</span>
          <span className="badge-neutral">Kenya DPA 2019</span>
          <span className="badge-neutral">GDPR-aligned</span>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {LEGAL_DOCS.map((doc, index) => (
          <Link
            key={doc.slug}
            href={`/legal/${doc.slug}`}
            className="group rounded border border-line bg-white p-4 transition-colors hover:border-line-strong"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-sm border border-line bg-paper text-muted">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="font-mono text-[10px] text-muted">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
            <h2 className="mt-3 text-[14px] font-semibold leading-5 text-ink group-hover:text-accent">
              {doc.title}
            </h2>
            <p className="mt-1.5 text-[12px] leading-5 text-body">{doc.description}</p>
            <p className="mt-3 flex items-center justify-between border-t border-line pt-2 font-mono text-[9.5px] text-muted">
              <span>v{doc.version} · {doc.effectiveDate}</span>
              <span className="inline-flex items-center gap-1 text-accent">
                Read <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </p>
          </Link>
        ))}
      </div>

      <div className="mt-6 flex items-start gap-3 rounded border border-line bg-paper p-4">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-verified" aria-hidden="true" />
        <div>
          <p className="text-[12.5px] font-semibold text-ink">
            Data protection and legal contact
          </p>
          <p className="mt-1 text-[12px] leading-5 text-body">
            WhizPoint Solutions, Nairobi, Kenya. Write to{" "}
            <a href={`mailto:${PRODUCT.supportEmail}`} className="link">
              {PRODUCT.supportEmail}
            </a>{" "}
            for data protection, privacy or contract questions. Operational
            support is tracked at{" "}
            <a
              href={PRODUCT.ticketPortal}
              target="_blank"
              rel="noopener noreferrer"
              className="link"
            >
              whizpoint.app/contacts
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
