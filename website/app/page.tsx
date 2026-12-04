import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CircleDot,
  Cpu,
  Database,
  FileCheck2,
  FileSpreadsheet,
  HardDrive,
  Image as ImageIcon,
  Layers,
  MonitorCheck,
  Printer,
  ScanFace,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { ScreenshotFrame } from "@/components/ScreenshotFrame";
import { CheckoutButton } from "@/components/CheckoutButton";
import { InlineText } from "@/components/InlineText";
import { PRODUCT, FILE_FORMATS } from "@/lib/product";
import { getActivePlansSafe, getActiveReleaseSafe } from "@/lib/queries";
import { getSessionUser } from "@/lib/auth";
import type { PlanRow } from "@/lib/types";
import { planFeatures } from "@/lib/types";
import { formatKes } from "@/lib/validation";
import { getScreenshot, HERO_SCREENSHOT_KEYS } from "@/lib/screenshots";
import { getAvailableScreenshotFiles } from "@/lib/screenshotFiles";
import { HeroScreenshotSwitcher } from "@/components/HeroScreenshotSwitcher";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "WhizPoint ID â€” Offline ID Card Production at 600 DPI",
  description:
    "Design CR80 cards at 600 DPI, import Excel rosters, match portraits, generate watermarked proof PDFs and print on calibrated Epson L805, L8050 and L1800 PVC trays. Windows desktop software.",
  alternates: { canonical: "/" },
};

const FACTS = [
  { label: "Card canvas", value: "600 DPI", detail: "2031 Ã— 1276 px Â· 86 Ã— 54 mm" },
  { label: "Installer", value: PRODUCT.installerSizeLabel, detail: `${PRODUCT.installerSizeBytes.toLocaleString("en-US")} bytes` },
  { label: "Platform", value: "Windows x64", detail: "Windows 10 / 11" },
  { label: "Data location", value: "Local vault", detail: PRODUCT.vaultPath },
];

const PIPELINE = [
  {
    step: "01",
    title: "Design",
    icon: Layers,
    text: "Build front and back CR80 pages on a native 600 DPI canvas with millimetre rulers, layers, token fields, barcodes and QR codes.",
    points: ["86 Ã— 54 mm production frame", "Front/back page tabs", "{{Token}} interpolation"],
  },
  {
    step: "02",
    title: "Data",
    icon: FileSpreadsheet,
    text: "Import .xlsx, .xls or .csv rosters, auto-detect Name and ID columns, then match portrait files by admission or staff number.",
    points: ["Direct Excel parsing", "SmartCrop portrait framing", "Missing-photo exceptions"],
  },
  {
    step: "03",
    title: "Proof",
    icon: FileCheck2,
    text: "Export a watermarked A4 proof PDF before a single PVC sheet is committed. One compact tenant-branded footer, collision-proof filenames.",
    points: ["Diagonal watermark", "Tenant footer", "Timestamped filenames"],
  },
  {
    step: "04",
    title: "Print",
    icon: Printer,
    text: "Calibrate Epson L805, L8050 and L1800 A4 PVC trays with independent Slot 1 and Slot 2 offsets, then save the profile as .whizcal.",
    points: ["0.1 mm X/Y controls", "Independent Slot 2 drift", "WP-CAL share codes"],
  },
];

const CAPABILITIES = [
  {
    title: "Silent save for open templates",
    text: "Ctrl+S overwrites the current .wid document without a dialog. Save As and save-on-new remain explicit, and the titlebar shows the dirty state.",
    icon: CircleDot,
  },
  {
    title: "Crash recovery every 45 seconds",
    text: "Recovery snapshots are written into the local vault. After an unexpected close, relaunch, compare the snapshot and restore or save under a new name.",
    icon: ShieldCheck,
  },
  {
    title: "Portable vault backups",
    text: "Export the complete vault as a .whizbackup archive for migration between PCs, pre-upgrade checkpoints or disaster recovery.",
    icon: HardDrive,
  },
  {
    title: "Collision-proof batch exports",
    text: "Batch output names include stable identifiers and timestamps so repeated production runs never silently overwrite an earlier proof or print set.",
    icon: Database,
  },
  {
    title: "Tray profiles that travel",
    text: "Export and import .whizcal calibration profiles between workstations, or exchange a compact WP-CAL share code with another operator.",
    icon: Printer,
  },
  {
    title: "Operator-first exceptions",
    text: "Missing portraits, duplicate IDs and unmatched rows are collected into an exception sheet before production instead of surfacing mid-print.",
    icon: TriangleAlert,
  },
];

const REQUIREMENTS = [
  ["Operating system", "Windows 10 or Windows 11, 64-bit (x64)"],
  ["Display", "1366 Ã— 768 minimum Â· 1440 Ã— 900 or higher recommended"],
  ["Memory", "4 GB minimum Â· 8 GB recommended for large portrait batches"],
  ["Disk", "500 MB free for the application and working vault"],
  ["Printers", "Epson L805, L8050 and L1800 with A4 PVC card trays"],
  ["Network", "Not required for card production; needed only for licensing and updates"],
];

const FAQ = [
  {
    q: "Does WhizPoint ID upload rosters or portraits to the cloud?",
    a: "No. Card production is offline. Rosters, portraits, templates, logos and printed output stay inside the local vault at C:\\ProgramData\\whizid, with a per-user fallback. The website only handles account, licensing, download and payment-reference data.",
  },
  {
    q: "Which Epson printers and trays are supported?",
    a: "The bundled calibration profiles target Epson L805, L8050 and L1800 A4 PVC card trays. Slot 1 and Slot 2 offsets are stored independently because the second tray position can drift differently from the first.",
  },
  {
    q: "What exactly is in the 99.62 MB installer?",
    a: "WhizPoint-ID-Setup-1.4.7.exe is 104,459,777 bytes. It contains the Windows x64 desktop application, bundled starter templates, calibration targets and the offline vault bootstrap. The published SHA-256 checksum lets you verify the file before running it.",
  },
  {
    q: "Can I install on more than one computer?",
    a: "That depends on the license tier. Single Workstation covers one PC activation, Studio / Bureau Pack covers up to three, and Institutional Site License covers campus or site deployment. Each order issues a license key with the matching seat allowance.",
  },
  {
    q: "How is the installer delivered after payment?",
    a: "Checkout completion creates a signed, unique download link bound to your account and order. The link has a download cap, an expiry window and a per-request audit log. The upstream private URL is never exposed to the browser.",
  },
  {
    q: "Does the proof PDF watermark appear on the printed card?",
    a: "No. The diagonal watermark and tenant footer are proof-sheet controls. They are applied to the reviewed A4 proof PDF, not baked into the PVC card artwork that goes to the printer.",
  },
];

function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
      <div className="max-w-[62ch]">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-1.5 text-[22px] font-semibold leading-7 tracking-[-0.02em] text-ink sm:text-[26px] sm:leading-8">
          {title}
        </h2>
        {description && (
          <p className="mt-2 text-[13.5px] leading-6 text-body">{description}</p>
        )}
      </div>
      {action && (
        <Link href={action.href} className="btn-secondary btn-sm shrink-0">
          {action.label}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function PlanCard({
  plan,
  featured,
  authenticated,
  verified,
}: {
  plan: PlanRow;
  featured: boolean;
  authenticated: boolean;
  verified: boolean;
}) {
  const features = planFeatures(plan);
  return (
    <div
      className={
        featured
          ? "relative flex flex-col rounded border-2 border-ink bg-white"
          : "relative flex flex-col rounded border border-line bg-white"
      }
    >
      {featured && (
        <div className="absolute -top-2.5 left-4">
          <span className="badge-info bg-white">Most common</span>
        </div>
      )}
      <div className="border-b border-line px-4 py-4">
        <h3 className="text-[14px] font-semibold leading-5 text-ink">{plan.name}</h3>
        <p className="mt-1 min-h-[3rem] text-[12px] leading-5 text-muted">
          {plan.description}
        </p>
        <p className="mt-3 flex items-baseline gap-1.5">
          <span className="text-[24px] font-semibold leading-7 tracking-[-0.02em] text-ink">
            {formatKes(plan.price_kes)}
          </span>
          <span className="font-mono text-[10px] text-muted">one-off</span>
        </p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.07em] text-muted">
          {plan.max_seats >= 999
            ? "Unlimited site seats"
            : `${plan.max_seats} workstation seat${plan.max_seats === 1 ? "" : "s"}`}{" "}
          Â· lifetime v1.4.x
        </p>
      </div>

      <ul className="flex-1 space-y-2 px-4 py-4">
        {features.map((feature) => (
          <li key={feature} className="flex gap-2 text-[12.5px] leading-5 text-body">
            <Check
              className="mt-[3px] h-3.5 w-3.5 shrink-0 text-verified"
              aria-hidden="true"
            />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className="border-t border-line px-4 py-4">
        <CheckoutButton
          planId={plan.id}
          planName={plan.name}
          authenticated={authenticated}
          verified={verified}
          className={featured ? "btn-primary w-full" : "btn-secondary w-full"}
          label="Purchase license"
        />
        <p className="mt-2 text-center font-mono text-[9.5px] text-muted">
          Secure checkout Â· M-Pesa & PayPal
        </p>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const [plans, release, user] = await Promise.all([
    getActivePlansSafe(),
    getActiveReleaseSafe(),
    getSessionUser(),
  ]);

  const dataShot = getScreenshot("data-manager");
  const proofShot = getScreenshot("proof-pdf");
  const heroShots = HERO_SCREENSHOT_KEYS.map((key) => getScreenshot(key));
  const screenshotFiles = getAvailableScreenshotFiles();

  return (
    <>
      {/* Hero */}
      <section className="border-b border-line bg-white">
        <div className="container-site grid items-start gap-8 py-10 sm:py-14 lg:grid-cols-[1.02fr_1fr] lg:gap-12 lg:py-16">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge-success">
                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                v{PRODUCT.version} released
              </span>
              <span className="badge-neutral">Windows Â· Offline</span>
              <span className="badge-neutral">600 DPI</span>
            </div>

            <h1 className="mt-4 max-w-[24ch] text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[42px] sm:leading-[1.08]">
              ID card production that stays on your desk.
            </h1>

            <p className="mt-4 max-w-[54ch] text-[14.5px] leading-7 text-body">
              WhizPoint ID is an offline Windows desktop suite for print bureaus,
              schools, colleges, corporates and security offices. Design CR80
              cards at 600 DPI, import an Excel roster, match portraits, review a
              watermarked proof PDF, then print on a calibrated Epson PVC tray.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Link href="#pricing" className="btn-primary">
                Purchase a license
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/screenshots" className="btn-secondary">
                See production screenshots
              </Link>
              <Link href="/install" className="btn-ghost">
                Installation guide
              </Link>
            </div>

            <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-4">
              {FACTS.map((fact) => (
                <div key={fact.label} className="bg-white px-3 py-2.5">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                    {fact.label}
                  </dt>
                  <dd className="mt-0.5 text-[12.5px] font-semibold leading-5 text-ink">
                    {fact.value}
                  </dd>
                  <dd className="truncate font-mono text-[9px] text-muted">
                    {fact.detail}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="min-w-0">
            <HeroScreenshotSwitcher
              shots={heroShots}
              availableFiles={[...screenshotFiles]}
            />
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded border border-line bg-paper px-3 py-2">
                <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  Installer
                </p>
                <p className="mt-0.5 break-all font-mono text-[10.5px] leading-5 text-ink">
                  {PRODUCT.installer}
                </p>
                <p className="font-mono text-[9.5px] text-muted">
                  {PRODUCT.installerSizeLabel} Â· {PRODUCT.installerSizeBytes.toLocaleString("en-US")} bytes
                </p>
              </div>
              <div className="rounded border border-line bg-paper px-3 py-2">
                <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  Active release
                </p>
                <p className="mt-0.5 font-mono text-[10.5px] leading-5 text-ink">
                  v{release.version} Â· {release.file_size_label}
                </p>
                <Link
                  href="/specs#integrity"
                  className="font-mono text-[9.5px] text-accent underline decoration-accent/30 underline-offset-2"
                >
                  Verify SHA-256
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Assurance strip */}
      <section className="border-b border-line bg-paper">
        <div className="container-site grid gap-px py-0 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: MonitorCheck,
              title: "Offline by design",
              text: "Card production runs without an internet connection.",
            },
            {
              icon: ScanFace,
              title: "Portrait matching",
              text: "Filename-keyed matching with manual crop review.",
            },
            {
              icon: FileCheck2,
              title: "Proof before print",
              text: "Watermarked A4 proof PDFs with a tenant footer.",
            },
            {
              icon: Printer,
              title: "Calibrated trays",
              text: "L805, L8050 and L1800 A4 PVC tray profiles.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex gap-3 py-4 sm:px-4 sm:first:pl-0">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <p className="text-[12.5px] font-semibold leading-5 text-ink">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-5 text-muted">{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pipeline */}
      <section id="pipeline" className="anchor-offset border-b border-line bg-white">
        <div className="container-site py-10 sm:py-14">
          <SectionHeading
            eyebrow="Production pipeline"
            title="Four stages, one offline application"
            description="WhizPoint ID keeps design, roster data, proofing and printer calibration inside a single desktop workflow. Nothing about a learner, staff member or visitor record is uploaded to the website."
          />

          <div className="mt-5 grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE.map((stage) => {
              const Icon = stage.icon;
              return (
                <div key={stage.step} className="flex flex-col bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] tracking-[0.08em] text-muted">
                      {stage.step}
                    </span>
                    <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                  </div>
                  <h3 className="mt-2 text-[14px] font-semibold leading-5 text-ink">
                    {stage.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-[12px] leading-5 text-body">
                    {stage.text}
                  </p>
                  <ul className="mt-3 space-y-1 border-t border-line pt-2.5">
                    {stage.points.map((point) => (
                      <li
                        key={point}
                        className="flex gap-1.5 font-mono text-[9.5px] leading-4 text-muted"
                      >
                        <span className="text-line-strong">â€”</span>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Screenshots */}
      <section className="border-b border-line bg-paper">
        <div className="container-site py-10 sm:py-14">
          <SectionHeading
            eyebrow="Inside the application"
            title="Real desktop surfaces, not marketing renders"
            description="Every frame on this site maps to a named capture in the v1.4.7 build. Where a capture has not been supplied yet, the frame states exactly what must be produced rather than substituting a fabricated mockup."
            action={{ href: "/screenshots", label: "All screenshots" }}
          />

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <div>
              <ScreenshotFrame
                shot={dataShot}
                available={screenshotFiles.has(dataShot.filename)}
                compact
              />
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[12px] font-semibold text-ink">{dataShot.title}</p>
                <span className="font-mono text-[9.5px] text-muted">{dataShot.step}</span>
              </div>
            </div>
            <div>
              <ScreenshotFrame
                shot={proofShot}
                available={screenshotFiles.has(proofShot.filename)}
                compact
              />
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[12px] font-semibold text-ink">{proofShot.title}</p>
                <span className="font-mono text-[9.5px] text-muted">{proofShot.step}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr]">
            <div className="card flex gap-3 p-4">
              <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <div>
                <p className="text-[12.5px] font-semibold text-ink">SmartCrop review</p>
                <p className="mt-1 text-[11.5px] leading-5 text-body">
                  Face-safe framing proposals are reviewed by the operator before a
                  batch is committed. Accept, nudge or crop manually.
                </p>
                <Link href="/screenshots#crop-review" className="link mt-1.5 inline-block text-[11.5px]">
                  View capture spec
                </Link>
              </div>
            </div>
            <div className="card flex gap-3 p-4">
              <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <div>
                <p className="text-[12.5px] font-semibold text-ink">Epson calibration target</p>
                <p className="mt-1 text-[11.5px] leading-5 text-body">
                  Independent Slot 1 and Slot 2 offsets at 0.1 mm resolution, saved
                  as a portable .whizcal profile.
                </p>
                <Link href="/docs/epson-calibration" className="link mt-1.5 inline-block text-[11.5px]">
                  Read calibration guide
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="border-b border-line bg-white">
        <div className="container-site py-10 sm:py-14">
          <SectionHeading
            eyebrow="Operational detail"
            title="Built for the realities of a production desk"
            description="The small behaviours that decide whether a batch is finished in an hour or rebuilt twice."
          />
          <div className="mt-5 grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((capability) => {
              const Icon = capability.icon;
              return (
                <div key={capability.title} className="bg-white p-4">
                  <Icon className="h-4 w-4 text-ink" aria-hidden="true" />
                  <h3 className="mt-2.5 text-[13px] font-semibold leading-5 text-ink">
                    {capability.title}
                  </h3>
                  <p className="mt-1.5 text-[12px] leading-5 text-body">
                    {capability.text}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
            <div className="overflow-hidden rounded border border-line">
              <div className="border-b border-line bg-paper px-3 py-2">
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                  Native file formats
                </p>
              </div>
              <table className="spec-table">
                <thead>
                  <tr>
                    <th scope="col">Extension</th>
                    <th scope="col">Format</th>
                    <th scope="col">Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {FILE_FORMATS.map(([ext, name, purpose]) => (
                    <tr key={ext}>
                      <td className="whitespace-nowrap font-mono text-[11px]">{ext}</td>
                      <td className="whitespace-nowrap">{name}</td>
                      <td>{purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="text-[13px] font-semibold text-ink">Local vault</h3>
                <span className="badge-neutral">offline</span>
              </div>
              <div className="card-body">
                <p className="break-all rounded-sm border border-line bg-paper px-2.5 py-2 font-mono text-[11px] text-ink">
                  {PRODUCT.vaultPath}
                </p>
                <p className="mt-2 text-[12px] leading-5 text-body">
                  Config, branding, the roster index, portraits, recovery
                  snapshots, logs and exports live here. If the primary path is
                  inaccessible, the app falls back to{" "}
                  <code className="rounded-sm border border-line bg-paper px-1 py-0.5 font-mono text-[11px] text-ink">
                    {PRODUCT.vaultFallback}
                  </code>
                  .
                </p>
                <Link href="/specs#vault" className="link mt-2 inline-block text-[11.5px]">
                  Vault layout & backup policy
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="anchor-offset border-b border-line bg-paper">
        <div className="container-site py-10 sm:py-14">
          <SectionHeading
            eyebrow="Licensing"
            title="One-time licenses for v1.4.x"
            description="Every tier includes the complete desktop suite and lifetime updates across the v1.4.x release line. Checkout opens after your account email is verified."
            action={{ href: "/legal/refunds", label: "Billing policy" }}
          />

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {plans.map((plan, index) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                featured={index === 1}
                authenticated={Boolean(user)}
                verified={Boolean(user?.email_verified)}
              />
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-2 rounded border border-line bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-[11.5px] leading-5 text-muted">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" aria-hidden="true" />
              Prices are in Kenyan Shillings. WhizPoint Checkout supports M-Pesa
              Express and PayPal / card. A verified email is required before
              checkout; unverified accounts receive HTTP 403.
            </p>
            <Link href="/account" className="btn-ghost btn-sm shrink-0">
              Already licensed? Open account
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Requirements + installation */}
      <section className="border-b border-line bg-white">
        <div className="container-site grid gap-8 py-10 sm:py-14 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <SectionHeading
              eyebrow="Before you install"
              title="System requirements"
              description="A clean Windows x64 machine and an A4 PVC-capable Epson printer are enough. No server, no cloud subscription for production."
            />
            <div className="mt-4 overflow-hidden rounded border border-line">
              <table className="spec-table">
                <tbody>
                  {REQUIREMENTS.map(([label, value]) => (
                    <tr key={label}>
                      <td className="w-[38%] whitespace-nowrap">{label}</td>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <SectionHeading
              eyebrow="Installation"
              title="From receipt to first card"
              description="The installer is a standard Windows setup. The first-run wizard takes roughly 46.5 seconds and captures the tenant identity used in proof footers."
              action={{ href: "/install", label: "Full guide" }}
            />
            <ol className="mt-4 space-y-0 border-l border-line">
              {[
                {
                  title: "Download from your unique link",
                  text: "Sign in, open Licenses & downloads, and use the signed link issued for your order. The link is capped and audited.",
                },
                {
                  title: "Verify the installer checksum",
                  text: `Compare SHA-256 ${PRODUCT.installerSha256.slice(0, 16)}â€¦ against the value on the Specifications page before running.`,
                },
                {
                  title: "Run the Windows setup",
                  text: "WhizPoint-ID-Setup-1.4.7.exe installs the x64 desktop application. Keep the default vault path unless policy requires otherwise.",
                },
                {
                  title: "Complete first-run provisioning",
                  text: "Confirm the vault, enter the bureau or school identity, upload the logo, and select the Epson printer and A4 PVC tray.",
                },
              ].map((step, index) => (
                <li key={step.title} className="relative pb-5 pl-7 last:pb-0">
                  <span className="absolute -left-[13px] top-0 flex h-6 w-6 items-center justify-center rounded-sm border border-line-strong bg-white font-mono text-[9px] font-semibold text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p className="text-[12.5px] font-semibold leading-5 text-ink">
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-5 text-body">{step.text}</p>
                </li>
              ))}
            </ol>
            <div className="callout-warn mt-2">
              <p className="text-[12px] font-semibold text-ink">
                Do not print a full tray on the first attempt
              </p>
              <p className="mt-1 text-[12px] leading-5">
                Print a one-card calibration target, verify Slot 1 and Slot 2
                alignment, then scale to production. A wasted PVC sheet costs more
                than the test.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-b border-line bg-paper">
        <div className="container-site py-10 sm:py-14">
          <SectionHeading
            eyebrow="Common questions"
            title="What buyers ask before licensing"
            description="Factual answers about data location, printer support, seats and delivery."
            action={{ href: "/contact", label: "Ask support" }}
          />
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {FAQ.map((item) => (
              <details key={item.q} className="card group">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <span className="text-[13px] font-semibold leading-5 text-ink">
                    {item.q}
                  </span>
                  <span className="mt-0.5 font-mono text-[14px] leading-4 text-muted group-open:hidden">
                    +
                  </span>
                  <span className="mt-0.5 hidden font-mono text-[14px] leading-4 text-muted group-open:inline">
                    âˆ’
                  </span>
                </summary>
                <div className="border-t border-line px-4 py-3">
                  <p className="text-[12.5px] leading-6 text-body">
                    <InlineText text={item.a} />
                  </p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Support CTA */}
      <section className="bg-white">
        <div className="container-site py-10 sm:py-12">
          <div className="grid gap-6 rounded border border-line bg-paper p-5 sm:p-6 lg:grid-cols-[1.3fr_1fr] lg:items-center">
            <div>
              <p className="eyebrow">Support & sales</p>
              <h2 className="mt-1.5 text-[21px] font-semibold leading-7 tracking-[-0.02em] text-ink sm:text-[24px]">
                Talk to the people who build and print with it
              </h2>
              <p className="mt-2 max-w-[58ch] text-[13px] leading-6 text-body">
                Pre-sales sizing, Epson tray calibration, payment queries and
                download-link issues are handled from Nairobi. Official tracked
                tickets live on the centralized WhizPoint support portal.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={PRODUCT.ticketPortal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary"
                >
                  Open official support portal
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a href={`mailto:${PRODUCT.supportEmail}`} className="btn-secondary">
                  {PRODUCT.supportEmail}
                </a>
                <a href={`tel:${PRODUCT.supportPhoneTel}`} className="btn-ghost">
                  {PRODUCT.supportPhoneDisplay}
                </a>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line">
              {[
                ["Response", "Within 1 business day"],
                ["Hours", "Monâ€“Sat Â· 08:00â€“18:00 EAT"],
                ["WhatsApp", "Business line available"],
                ["Payments", "M-Pesa Â· PayPal / card"],
              ].map(([label, value]) => (
                <div key={label} className="bg-white px-3 py-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                    {label}
                  </dt>
                  <dd className="mt-0.5 text-[12px] font-medium leading-5 text-ink">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </>
  );
}
