import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { ContactForm } from "@/components/ContactForm";
import { PRODUCT } from "@/lib/product";

export const metadata: Metadata = {
  title: "Contact & support",
  description:
    "Contact WhizPoint ID sales and support in Nairobi: official ticket portal, id@whizpoint.app, +254 740 841 168 and WhatsApp Business.",
  alternates: { canonical: "/contact" },
};

const CHANNELS = [
  {
    label: "Official ticket portal",
    value: "www.whizpoint.app/contacts",
    href: PRODUCT.ticketPortal,
    external: true,
    icon: ArrowUpRight,
    detail:
      "Tracked support for licensing, payment reconciliation, calibration logs and bug reports.",
    primary: true,
  },
  {
    label: "Email",
    value: PRODUCT.supportEmail,
    href: `mailto:${PRODUCT.supportEmail}`,
    external: false,
    icon: Mail,
    detail: "Pre-sales sizing, invoices, data protection and account questions.",
    primary: false,
  },
  {
    label: "Telephone",
    value: PRODUCT.supportPhoneDisplay,
    href: `tel:${PRODUCT.supportPhoneTel}`,
    external: false,
    icon: Phone,
    detail: "Business hours only. For a written record, use the ticket portal.",
    primary: false,
  },
  {
    label: "WhatsApp Business",
    value: "wa.me/254740841168",
    href: PRODUCT.supportWhatsApp,
    external: true,
    icon: MessageCircle,
    detail: "Quick pre-sales and calibration questions during operating hours.",
    primary: false,
  },
];

const ROUTING = [
  {
    topic: "Buying a license",
    route: "Ticket portal or email",
    detail:
      "Tell us the number of production PCs, the printer model and whether you need campus deployment.",
  },
  {
    topic: "Payment or download link",
    route: "Ticket portal",
    detail:
      "Include the account email, order ID, checkout session ID and the exact error shown.",
  },
  {
    topic: "Epson tray alignment",
    route: "Ticket portal",
    detail:
      "Attach the .whizcal profile, printer model, slot number and the calibration target photo.",
  },
  {
    topic: "Bug report",
    route: "Ticket portal",
    detail:
      "Include app version v1.4.7, Windows build, steps to reproduce and a screenshot with de-identified data.",
  },
  {
    topic: "Data protection request",
    route: "Email",
    detail:
      "Write to id@whizpoint.app from the account email. We may need to verify ownership before acting.",
  },
  {
    topic: "Refund request",
    route: "Ticket portal",
    detail:
      "Quote the order ID and reason. Eligibility is defined in the Refunds & Billing policy.",
  },
];

export default function ContactPage() {
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="container-site py-9 sm:py-12">
          <nav aria-label="Breadcrumb" className="font-mono text-[10px] text-muted">
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
            <span className="px-1.5">/</span>
            <span className="text-ink">Contact</span>
          </nav>

          <div className="mt-3 grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-start">
            <div>
              <p className="eyebrow">Support &amp; sales Â· Nairobi</p>
              <h1 className="mt-1.5 max-w-[26ch] text-[30px] font-semibold leading-9 tracking-[-0.03em] text-ink sm:text-[36px] sm:leading-10">
                Talk to the WhizPoint ID desk
              </h1>
              <p className="mt-3 max-w-[64ch] text-[14px] leading-7 text-body">
                Official support is centralized on the WhizPoint portal. Open a
                tracked ticket for anything that needs a reference number, a
                payment check or a calibration log review.
              </p>

              <a
                href={PRODUCT.ticketPortal}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 flex items-center justify-between gap-4 rounded border-2 border-ink bg-ink px-4 py-3.5 text-white transition-colors hover:bg-[#1e293b]"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-sm border border-white/20 bg-white/10">
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-[13.5px] font-semibold leading-5">
                      Open the official support portal
                    </span>
                    <span className="block font-mono text-[10px] text-white/60">
                      https://www.whizpoint.app/contacts
                    </span>
                  </span>
                </span>
                <span className="hidden font-mono text-[10px] uppercase tracking-[0.08em] text-white/60 sm:block">
                  Opens in a new tab
                </span>
              </a>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {CHANNELS.map((channel) => {
                  const Icon = channel.icon;
                  return (
                    <a
                      key={channel.label}
                      href={channel.href}
                      {...(channel.external
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                      className="group rounded border border-line bg-white p-3 transition-colors hover:border-line-strong"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                          <Icon className="h-3 w-3" aria-hidden="true" />
                          {channel.label}
                        </span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 text-line-strong group-hover:text-accent"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="mt-1.5 block break-all text-[12.5px] font-semibold leading-5 text-ink">
                        {channel.value}
                      </span>
                      <span className="mt-1 block text-[11px] leading-5 text-muted">
                        {channel.detail}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>

            <div className="rounded border border-line bg-paper p-4">
              <p className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                <Clock className="h-3 w-3" aria-hidden="true" />
                Operating hours
              </p>
              <dl className="mt-2 space-y-2 text-[12.5px]">
                <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                  <dt className="text-muted">Monday â€“ Friday</dt>
                  <dd className="font-mono text-ink">08:00 â€“ 18:00 EAT</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                  <dt className="text-muted">Saturday</dt>
                  <dd className="font-mono text-ink">09:00 â€“ 14:00 EAT</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">Sunday &amp; public holidays</dt>
                  <dd className="font-mono text-ink">Closed</dd>
                </div>
              </dl>
              <p className="mt-3 border-t border-line pt-2 text-[11px] leading-5 text-muted">
                Typical first response is within one business day. Payment
                reconciliation can take longer while the checkout provider
                confirms the transaction.
              </p>
              <div className="mt-3 flex items-start gap-2 rounded-sm border border-line bg-white p-2.5">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-verified" aria-hidden="true" />
                <p className="text-[10.5px] leading-5 text-muted">
                  Never send learner portraits, full rosters, passwords, one-time
                  codes or card details. Support does not need production personal
                  data.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-paper">
        <div className="container-site py-8 sm:py-10">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
            <div>
              <p className="eyebrow">Routing</p>
              <h2 className="mt-1 text-[19px] font-semibold text-ink">
                Where each request goes
              </h2>
            </div>
            <Link href="/docs/troubleshooting" className="btn-secondary btn-sm">
              Troubleshooting first
            </Link>
          </div>
          <div className="mt-4 overflow-x-auto rounded border border-line bg-white">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Topic</th>
                  <th scope="col">Best channel</th>
                  <th scope="col">Include</th>
                </tr>
              </thead>
              <tbody>
                {ROUTING.map((row) => (
                  <tr key={row.topic}>
                    <td className="whitespace-nowrap font-medium text-ink">{row.topic}</td>
                    <td className="whitespace-nowrap">{row.route}</td>
                    <td>{row.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="container-site grid gap-8 py-8 sm:py-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <div className="border-b border-line pb-3">
              <p className="eyebrow">Website inquiry</p>
              <h2 className="mt-1 text-[19px] font-semibold text-ink">
                Send a message to the desk
              </h2>
              <p className="mt-1 text-[12.5px] leading-6 text-body">
                This form reaches the support inbox and triggers an
                acknowledgement. It does not create a tracked ticket â€” use the
                official portal when you need a reference number.
              </p>
            </div>
            <div className="mt-4 rounded border border-line p-4 sm:p-5">
              <ContactForm />
            </div>
          </div>

          <aside className="space-y-3">
            <div className="card">
              <div className="card-header">
                <p className="text-[12.5px] font-semibold text-ink">Company</p>
              </div>
              <div className="card-body space-y-2 text-[12px] leading-5 text-body">
                <p className="font-semibold text-ink">{PRODUCT.company}</p>
                <p>{PRODUCT.location}</p>
                <p>
                  Product: {PRODUCT.suite} v{PRODUCT.version}
                </p>
                <p className="font-mono text-[10.5px] text-muted">
                  Monâ€“Sat Â· 08:00â€“18:00 EAT
                </p>
              </div>
            </div>
            <div className="card">
              <div className="card-header">
                <p className="text-[12.5px] font-semibold text-ink">Fast links</p>
              </div>
              <div className="card-body grid gap-1.5">
                <Link href="/account" className="btn-secondary btn-sm w-full">
                  Licenses &amp; downloads
                </Link>
                <Link href="/install" className="btn-secondary btn-sm w-full">
                  Installation guide
                </Link>
                <Link href="/legal/refunds" className="btn-secondary btn-sm w-full">
                  Refunds &amp; billing
                </Link>
                <Link href="/legal/privacy" className="btn-secondary btn-sm w-full">
                  Privacy Policy
                </Link>
              </div>
            </div>
            <div className="callout-info">
              <p className="text-[12px] font-semibold text-ink">Security note</p>
              <p className="mt-1 text-[11.5px] leading-5">
                WhizPoint staff will never ask for your account password or a
                one-time code. Verify any payment instruction against the renewal
                receipt and the official portal.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
