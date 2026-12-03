import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { DocsSidebar } from "@/components/DocsSidebar";
import { DocBlocks } from "@/components/ProseBlocks";
import { DOCS, getDoc } from "@/lib/docs";
import { PRODUCT } from "@/lib/product";

export function generateStaticParams() {
  return DOCS.map((doc) => ({ slug: doc.slug }));
}

export function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Metadata {
  const doc = getDoc(params.slug);
  if (!doc) return { title: "Document not found" };
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: `/docs/${doc.slug}` },
  };
}

export default function DocPage({ params }: { params: { slug: string } }) {
  const doc = getDoc(params.slug);
  if (!doc) notFound();

  const index = DOCS.findIndex((entry) => entry.slug === doc.slug);
  const previous = index > 0 ? DOCS[index - 1] : null;
  const next = index < DOCS.length - 1 ? DOCS[index + 1] : null;

  return (
    <div className="container-site grid gap-8 py-8 sm:py-10 lg:grid-cols-[240px_minmax(0,1fr)]">
      <DocsSidebar />

      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="font-mono text-[10px] text-muted">
          <Link href="/" className="hover:text-ink">
            Home
          </Link>
          <span className="px-1.5">/</span>
          <Link href="/docs" className="hover:text-ink">
            Docs
          </Link>
          <span className="px-1.5">/</span>
          <span className="text-ink">{doc.shortTitle}</span>
        </nav>

        <header className="mt-3 border-b border-line pb-5">
          <p className="eyebrow">
            Guide {String(index + 1).padStart(2, "0")} / {String(DOCS.length).padStart(2, "0")}
          </p>
          <h1 className="mt-1.5 max-w-[32ch] text-[28px] font-semibold leading-8 tracking-[-0.025em] text-ink sm:text-[32px] sm:leading-9">
            {doc.title}
          </h1>
          <p className="mt-2.5 max-w-[68ch] text-[13.5px] leading-6 text-body">
            {doc.description}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[10px] text-muted">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {doc.readingTime}
            </span>
            <span>Updated {doc.updated}</span>
            <span>Applies to v{PRODUCT.version}</span>
          </div>
        </header>

        <div className="mt-5 grid gap-8 xl:grid-cols-[minmax(0,1fr)_200px]">
          <article className="min-w-0 space-y-9">
            {doc.sections.map((section) => (
              <section key={section.id} id={section.id} className="anchor-offset">
                <h2 className="text-[18px] font-semibold leading-6 tracking-[-0.01em] text-ink">
                  {section.title}
                </h2>
                <div className="mt-3">
                  <DocBlocks blocks={section.blocks} />
                </div>
              </section>
            ))}
          </article>

          <aside className="hidden xl:block">
            <div className="sticky top-20 rounded border border-line">
              <div className="border-b border-line bg-paper px-3 py-2">
                <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.08em] text-muted">
                  On this page
                </p>
              </div>
              <nav aria-label="Page sections" className="max-h-[58vh] overflow-y-auto p-2">
                <ol className="grid gap-0.5">
                  {doc.sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="block rounded-sm px-2 py-1.5 text-[11.5px] leading-5 text-body hover:bg-paper hover:text-ink"
                      >
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </div>
          </aside>
        </div>

        <nav
          aria-label="Guide pagination"
          className="mt-10 grid gap-3 border-t border-line pt-4 sm:grid-cols-2"
        >
          {previous ? (
            <Link
              href={`/docs/${previous.slug}`}
              className="group rounded border border-line p-3 hover:border-line-strong"
            >
              <span className="flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                Previous
              </span>
              <span className="mt-1 block text-[12.5px] font-semibold text-ink group-hover:text-accent">
                {previous.title}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link
              href={`/docs/${next.slug}`}
              className="group rounded border border-line p-3 text-right hover:border-line-strong"
            >
              <span className="flex items-center justify-end gap-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
                Next
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </span>
              <span className="mt-1 block text-[12.5px] font-semibold text-ink group-hover:text-accent">
                {next.title}
              </span>
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}
