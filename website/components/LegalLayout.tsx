import Link from "next/link";
import { FileText, ShieldCheck } from "lucide-react";
import { LEGAL_NAV, type LegalDoc } from "@/lib/legal";
import { PRODUCT } from "@/lib/product";
import { DocBlocks } from "./ProseBlocks";
import { PrintButton } from "./PrintButton";

export function LegalLayout({ doc }: { doc: LegalDoc }) {
  const currentIndex = LEGAL_NAV.findIndex((item) => item.slug === doc.slug);

  return (
    <div className="container-site py-8 sm:py-10">
      <nav aria-label="Legal documents" className="mb-5 flex flex-wrap gap-1.5">
        {LEGAL_NAV.map((item) => (
          <Link
            key={item.slug}
            href={`/legal/${item.slug}`}
            aria-current={item.slug === doc.slug ? "page" : undefined}
            className={
              item.slug === doc.slug
                ? "badge-info"
                : "badge-neutral hover:border-line-strong hover:text-ink"
            }
          >
            {item.title}
          </Link>
        ))}
      </nav>

      <div className="grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="rounded border border-line">
            <div className="border-b border-line bg-paper px-3 py-2">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
                On this page
              </p>
            </div>
            <nav aria-label="Document sections" className="max-h-[60vh] overflow-y-auto p-2">
              <ol className="grid gap-0.5">
                {doc.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block rounded-sm px-2 py-1.5 text-[12px] leading-5 text-body hover:bg-paper hover:text-ink"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>

          <div className="mt-3 rounded border border-line bg-paper p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
              <ShieldCheck className="h-3.5 w-3.5 text-verified" aria-hidden="true" />
              Document control
            </p>
            <dl className="mt-2 space-y-1 font-mono text-[10px] text-muted">
              <div className="flex justify-between gap-2">
                <dt>Version</dt>
                <dd>{doc.version}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Effective</dt>
                <dd>{doc.effectiveDate}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Applies to</dt>
                <dd>v{PRODUCT.version}</dd>
              </div>
            </dl>
          </div>
        </aside>

        <article className="legal-prose min-w-0">
          <header className="border-b border-line pb-5">
            <p className="eyebrow">Legal · {String(currentIndex + 1).padStart(2, "0")} / {String(LEGAL_NAV.length).padStart(2, "0")}</p>
            <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
              <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.02em] text-ink sm:text-[34px] sm:leading-10">
                {doc.title}
              </h1>
              <PrintButton />
            </div>
            <p className="mt-3 max-w-[70ch] text-[14px] leading-7 text-body">
              {doc.description}
            </p>
            <p className="mt-2 font-mono text-[10px] text-muted">
              Effective {doc.effectiveDate} · Version {doc.version}
            </p>
          </header>

          <div className="mt-5 rounded border border-line bg-paper p-4">
            <p className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Summary
            </p>
            <ul className="mt-2 grid gap-1.5 text-[13px] leading-6 text-body">
              {doc.summary.map((item, index) => (
                <li key={index} className="flex gap-2">
                  <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-line-strong" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 space-y-9">
            {doc.sections.map((section) => (
              <section key={section.id} id={section.id} className="anchor-offset">
                <h2 className="text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink">
                  {section.title}
                </h2>
                <div className="mt-3">
                  <DocBlocks blocks={section.blocks} />
                </div>
              </section>
            ))}
          </div>

          <div className="mt-10 border-t border-line pt-4 text-[12px] leading-6 text-muted">
            <p>
              Questions about this policy? Write to{" "}
              <a href={`mailto:${PRODUCT.supportEmail}`} className="link">
                {PRODUCT.supportEmail}
              </a>{" "}
              or open an official ticket at{" "}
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
        </article>
      </div>
    </div>
  );
}
