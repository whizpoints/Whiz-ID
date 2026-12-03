"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { DOC_NAV } from "@/lib/docs";
import { cn } from "@/lib/utils";

export function DocsSidebar() {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = needle
    ? DOC_NAV.filter(
        (doc) =>
          doc.title.toLowerCase().includes(needle) ||
          doc.slug.includes(needle) ||
          (doc.description || "").toLowerCase().includes(needle)
      )
    : DOC_NAV;

  return (
    <aside className="lg:sticky lg:top-20 lg:self-start">
      <div className="flex items-center gap-2 border-b border-line pb-3">
        <BookOpen className="h-4 w-4 text-muted" aria-hidden="true" />
        <h2 className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
          Documentation
        </h2>
      </div>
      <div className="relative mt-2">
        <label htmlFor="docs-search" className="sr-only">
          Search documentation
        </label>
        <Search
          className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted"
          aria-hidden="true"
        />
        <input
          id="docs-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search documentation"
          className="field py-1.5 pl-8 text-[12px]"
          autoComplete="off"
        />
      </div>
      <nav aria-label="Documentation" className="mt-2">
        <ul className="grid gap-0.5">
          <li>
            <Link
              href="/docs"
              className={cn(
                "block rounded-sm px-2.5 py-2 text-[12.5px] leading-5",
                pathname === "/docs"
                  ? "bg-paper font-semibold text-ink"
                  : "text-body hover:bg-paper hover:text-ink"
              )}
            >
              Overview
            </Link>
          </li>
          {matches.map((doc) => {
            const href = `/docs/${doc.slug}`;
            const active = pathname === href;
            return (
              <li key={doc.slug}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "block rounded-sm border-l-2 px-2.5 py-2 text-[12.5px] leading-5",
                    active
                      ? "border-accent bg-paper font-semibold text-ink"
                      : "border-transparent text-body hover:bg-paper hover:text-ink"
                  )}
                >
                  {doc.title}
                </Link>
              </li>
            );
          })}
        </ul>
        {needle && matches.length === 0 && (
          <p className="px-2.5 py-2 text-[11.5px] leading-5 text-muted">
            No document matches “{query.trim()}”. Try “vault”, “calibration” or
            “Excel”.
          </p>
        )}
      </nav>

      <div className="mt-5 rounded border border-line bg-paper p-3">
        <p className="text-[12px] font-semibold text-ink">Need a tracked ticket?</p>
        <p className="mt-1 text-[11.5px] leading-5 text-muted">
          Official support runs through the centralized WhizPoint desk.
        </p>
        <a
          href="https://www.whizpoint.app/contacts"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block text-[11.5px] font-medium text-accent underline decoration-accent/30 underline-offset-2 hover:decoration-accent"
        >
          Open support portal
        </a>
      </div>
    </aside>
  );
}
