import Link from "next/link";
import { PRODUCT } from "@/lib/product";

const COLUMNS = [
  {
    heading: "Product",
    links: [
      { label: "Overview", href: "/" },
      { label: "Production screenshots", href: "/screenshots" },
      { label: "Technical specifications", href: "/specs" },
      { label: "Installation guide", href: "/install" },
      { label: "Pricing & licensing", href: "/#pricing" },
    ],
  },
  {
    heading: "Documentation",
    links: [
      { label: "Getting started", href: "/docs/getting-started" },
      { label: "Document workflow", href: "/docs/document-workflow" },
      { label: "Excel & photo matching", href: "/docs/batch-import" },
      { label: "Epson tray calibration", href: "/docs/epson-calibration" },
      { label: "Troubleshooting", href: "/docs/troubleshooting" },
    ],
  },
  {
    heading: "Legal & compliance",
    links: [
      { label: "Privacy Policy", href: "/legal/privacy" },
      { label: "Terms & EULA", href: "/legal/terms" },
      { label: "Refunds & billing", href: "/legal/refunds" },
      { label: "Security architecture", href: "/legal/security" },
      { label: "Cookie Policy", href: "/legal/cookies" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="container-site">
        <div className="grid gap-8 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr_1.15fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-sm border border-ink bg-ink font-mono text-sm font-bold text-white">
                W
              </span>
              <span className="flex flex-col">
                <span className="text-[14px] font-bold leading-4 text-ink">
                  WhizPoint ID
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                  Desktop Edition
                </span>
              </span>
            </div>
            <p className="mt-4 max-w-[26ch] text-[12px] leading-5 text-muted">
              Offline ID card production for print bureaus, schools, colleges,
              corporates and security offices.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-sm border border-line bg-paper px-2 py-1 font-mono text-[10px] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-verified" />
              v{PRODUCT.version} · Windows x64
            </div>
          </div>

          {COLUMNS.map((column) => (
            <div key={column.heading}>
              <h2 className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
                {column.heading}
              </h2>
              <ul className="mt-3 space-y-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[12px] leading-5 text-body hover:text-ink hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h2 className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
              Support desk
            </h2>
            <ul className="mt-3 space-y-2 text-[12px] leading-5">
              <li>
                <a
                  href={PRODUCT.ticketPortal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-ink underline decoration-line-strong underline-offset-2 hover:decoration-slate-400"
                >
                  Official ticket portal
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${PRODUCT.supportEmail}`}
                  className="text-body hover:text-ink hover:underline"
                >
                  {PRODUCT.supportEmail}
                </a>
              </li>
              <li>
                <a
                  href={`tel:${PRODUCT.supportPhoneTel}`}
                  className="text-body hover:text-ink hover:underline"
                >
                  {PRODUCT.supportPhoneDisplay}
                </a>
              </li>
              <li>
                <a
                  href={PRODUCT.supportWhatsApp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-body hover:text-ink hover:underline"
                >
                  WhatsApp Business
                </a>
              </li>
              <li className="pt-1 font-mono text-[10px] text-muted">
                Mon–Sat · 08:00–18:00 EAT
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-line py-5 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © 2026 {PRODUCT.company}. {PRODUCT.location}. All rights reserved.
          </p>
          <p className="font-mono text-[10px]">
            Installer SHA-256 published on{" "}
            <Link href="/specs#integrity" className="link">
              Specifications
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
