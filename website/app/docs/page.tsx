import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { DocsSidebar } from "@/components/DocsSidebar";
import { DOCS } from "@/lib/docs";
import { PRODUCT } from "@/lib/product";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "WhizPoint ID v1.4.7 documentation: getting started, document workflow, card design, Excel import, Epson tray calibration, proof PDFs, backup and restore, troubleshooting.",
  alternates: { canonical: "/docs" },
};

export default function DocsIndexPage() {
  return (
    <div className="container-site grid gap-8 py-8 sm:py-10 lg:grid-cols-[240px_minmax(0,1fr)]">
      <DocsSidebar />

      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="font-mono text-[10px] text-muted">
          <Link href="/" className="hover:text-ink">
            Home
          </Link>
          <span className="px-1.5">/</span>
          <span className="text-ink">Documentation</span>
        </nav>

        <div className="mt-3 border-b border-line pb-5">
          <p className="eyebrow">Documentation Â· v{PRODUCT.version}</p>
          <h1 className="mt-1.5 text-[30px] font-semibold leading-9 tracking-[-0.03em] text-ink sm:text-[36px] sm:leading-10">
            Operator documentation
          </h1>
          <p className="mt-3 max-w-[68ch] text-[14px] leading-7 text-body">
            Eight focused guides covering the desktop application end to end. They
            describe the behaviour of the v1.4.7 build, including the local vault,
            proof-PDF controls and Epson PVC tray calibration.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/install" className="btn-secondary btn-sm">
              Installation guide
            </Link>
            <Link href="/specs" className="btn-ghost btn-sm">
              Technical specifications
            </Link>
            <a
              href={PRODUCT.ticketPortal}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost btn-sm"
            >
              Support portal
            </a>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {DOCS.map((doc, index) => (
            <Link
              key={doc.slug}
              href={`/docs/${doc.slug}`}
              className="group rounded border border-line bg-white p-4 transition-colors hover:border-line-strong"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-mono text-[10px] text-muted">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="flex items-center gap-1 font-mono text-[9.5px] text-muted">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {doc.readingTime}
                </span>
              </div>
              <h2 className="mt-2 text-[14px] font-semibold leading-5 text-ink group-hover:text-accent">
                {doc.title}
              </h2>
              <p className="mt-1.5 text-[12px] leading-5 text-body">
                {doc.description}
              </p>
              <p className="mt-3 flex items-center justify-between border-t border-line pt-2 font-mono text-[9.5px] text-muted">
                <span>{doc.sections.length} sections</span>
                <span className="inline-flex items-center gap-1 text-accent">
                  Open <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </p>
            </Link>
          ))}
        </div>

        <div className="mt-6 flex items-start gap-3 rounded border border-line bg-paper p-4">
          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <div>
            <p className="text-[12.5px] font-semibold text-ink">
              Documentation reflects the v1.4.7 build
            </p>
            <p className="mt-1 text-[12px] leading-5 text-body">
              Screens and menu labels can differ slightly if your organisation
              applies a branded first-run profile. If a documented control is
              missing, confirm the installed version before filing a ticket.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
