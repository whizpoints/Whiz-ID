import type { Metadata } from "next";
import Link from "next/link";
import { Hash, HardDrive, Printer, ShieldCheck } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { PRODUCT, VAULT_DIRECTORIES, FILE_FORMATS } from "@/lib/product";
import { getActiveReleaseSafe } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Technical specifications",
  description:
    "WhizPoint ID v1.4.7 technical specifications: 600 DPI CR80 2031Ã—1276 canvas, installer size and SHA-256 checksum, local vault layout, file formats, Epson printer support and Windows requirements.",
  alternates: { canonical: "/specs" },
};

const GEOMETRY = [
  ["Card standard", "CR80 / ISO/IEC 7810 ID-1"],
  ["Physical size (ISO)", "85.6 Ã— 53.98 mm"],
  ["Production frame", "86 Ã— 54 mm (millimetre-safe bleed)"],
  ["Canvas resolution", "600 DPI"],
  ["Pixel dimensions", "2031 Ã— 1276 px"],
  ["Colour model", "RGB design canvas; printer-managed output"],
  ["Orientation", "Landscape front and back pages"],
  ["Safe area", "Configurable guides inside the production frame"],
];

const PRINTING = [
  ["Epson L805", "A4 PVC card tray Â· Slot 1 and Slot 2 profiles"],
  ["Epson L8050", "A4 PVC card tray Â· independent slot offsets"],
  ["Epson L1800", "A4 PVC card tray Â· independent slot offsets"],
  ["Calibration resolution", "0.1 mm X/Y offsets with scale compensation"],
  ["Calibration format", ".whizcal profile Â· WP-CAL share code"],
  ["Proof output", "Watermarked A4 PDF with one tenant footer"],
  ["Print spool", "Intermediate A4 HTML / PDF render"],
  ["Card output", "PVC card artwork without proof watermark"],
];

const REQUIREMENTS = [
  ["Operating system", "Windows 10 or Windows 11, 64-bit (x64)"],
  ["Architecture", "x64 only; no ARM-native build"],
  ["Display", "1366 Ã— 768 minimum; 1440 Ã— 900 recommended"],
  ["Memory", "4 GB minimum; 8 GB recommended for large batches"],
  ["Disk", "500 MB free plus vault growth for portraits and snapshots"],
  ["Runtime", "Bundled; no separate .NET or Java installation"],
  ["Production network", "Not required"],
  ["Licensing network", "Required for purchase, download and updates"],
];

const LIMITS = [
  ["Desktop data plane", "Rosters, portraits, templates, logos, proofs and print output remain local."],
  ["Website data plane", "Account identity, email verification, orders, payment references, licenses and download audit."],
  ["No cloud roster sync", "The website does not receive learner or staff records."],
  ["No remote print control", "Printing is initiated by the local operator only."],
  ["License enforcement", "Seat allowance is recorded per order; activation policy is enforced by the desktop build."],
  ["Download distribution", "Signed, capped, expiring and audited links; upstream URL stays private."],
];

export default async function SpecsPage() {
  const release = await getActiveReleaseSafe();

  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="container-site py-9 sm:py-12">
          <nav aria-label="Breadcrumb" className="font-mono text-[10px] text-muted">
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
            <span className="px-1.5">/</span>
            <span className="text-ink">Specifications</span>
          </nav>
          <p className="eyebrow mt-3">Reference Â· v{PRODUCT.version}</p>
          <h1 className="mt-1.5 max-w-[30ch] text-[30px] font-semibold leading-9 tracking-[-0.03em] text-ink sm:text-[36px] sm:leading-10">
            Technical specifications
          </h1>
          <p className="mt-3 max-w-[70ch] text-[14px] leading-7 text-body">
            Exact geometry, build identity and boundary conditions for WhizPoint
            ID {PRODUCT.version}. Values on this page are the same values printed
            in the desktop About dialog and used by the proof and calibration
            engines.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="badge-success">v{PRODUCT.version} current</span>
            <span className="badge-neutral">Release {PRODUCT.releaseDate}</span>
            <span className="badge-neutral">{release.file_size_label}</span>
            <span className="badge-neutral">Windows x64</span>
          </div>
        </div>
      </section>

      <div className="container-site grid gap-8 py-8 sm:py-10 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="rounded border border-line">
            <div className="border-b border-line bg-paper px-3 py-2">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
                Contents
              </p>
            </div>
            <nav aria-label="Specification sections" className="p-2">
              <ul className="grid gap-0.5">
                {[
                  ["geometry", "Card geometry"],
                  ["printing", "Printing & calibration"],
                  ["formats", "File formats"],
                  ["vault", "Local vault"],
                  ["integrity", "Build integrity"],
                  ["requirements", "Requirements"],
                  ["licensing", "Licensing & seats"],
                  ["boundaries", "Data boundaries"],
                ].map(([id, label]) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="block rounded-sm px-2 py-1.5 text-[12px] leading-5 text-body hover:bg-paper hover:text-ink"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <p className="mt-3 px-1 font-mono text-[9.5px] leading-5 text-muted">
            Last verified {PRODUCT.releaseDate}
          </p>
        </aside>

        <div className="min-w-0 space-y-10">
          <section id="geometry" className="anchor-offset">
            <div className="flex items-center gap-2 border-b border-line pb-2">
              <Hash className="h-4 w-4 text-muted" aria-hidden="true" />
              <h2 className="text-[17px] font-semibold text-ink">Card geometry</h2>
            </div>
            <p className="mt-3 text-[13.5px] leading-6 text-body">
              The production canvas is a 600 DPI, 86 Ã— 54 mm frame. That yields
              2031 Ã— 1276 pixels, which covers the ISO CR80 body of 85.6 Ã— 53.98
              mm with a fraction of a millimetre of bleed on each edge. Templates
              express positions in millimetres while the renderer works in device
              pixels.
            </p>
            <div className="mt-4 overflow-hidden rounded border border-line">
              <table className="spec-table">
                <tbody>
                  {GEOMETRY.map(([label, value]) => (
                    <tr key={label}>
                      <td className="w-[36%]">{label}</td>
                      <td className="font-mono text-[12px]">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {[
                ["Width", `${PRODUCT.card.productionWidthMm} mm`, `${PRODUCT.card.pixelWidth} px`],
                ["Height", `${PRODUCT.card.productionHeightMm} mm`, `${PRODUCT.card.pixelHeight} px`],
                ["Density", `${PRODUCT.dpi} DPI`, "device pixels"],
              ].map(([label, value, sub]) => (
                <div key={label} className="rounded border border-line bg-paper px-3 py-2.5">
                  <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                    {label}
                  </p>
                  <p className="mt-0.5 font-mono text-[15px] font-semibold text-ink">{value}</p>
                  <p className="font-mono text-[9.5px] text-muted">{sub}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="printing" className="anchor-offset">
            <div className="flex items-center gap-2 border-b border-line pb-2">
              <Printer className="h-4 w-4 text-muted" aria-hidden="true" />
              <h2 className="text-[17px] font-semibold text-ink">
                Printing &amp; calibration
              </h2>
            </div>
            <p className="mt-3 text-[13.5px] leading-6 text-body">
              Tray calibration is stored per printer and per slot. Slot 1 and Slot
              2 are deliberately independent: the second position on an A4 PVC
              tray can drift vertically by a different amount. Profiles export as{" "}
              <code className="rounded-sm border border-line bg-paper px-1 font-mono text-[12px]">
                .whizcal
              </code>{" "}
              files or compact WP-CAL share codes.
            </p>
            <div className="mt-4 overflow-hidden rounded border border-line">
              <table className="spec-table">
                <tbody>
                  {PRINTING.map(([label, value]) => (
                    <tr key={label}>
                      <td className="w-[36%]">{label}</td>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="callout-warn mt-3">
              <p className="text-[12px] font-semibold text-ink">
                Duplex alignment is a hardware property
              </p>
              <p className="mt-1 text-[12px] leading-5">
                Software compensation corrects placement inside the printable
                area. It cannot correct a tray that physically feeds a sheet
                skewed. Verify the first card of every new tray or media batch.
              </p>
            </div>
          </section>

          <section id="formats" className="anchor-offset">
            <div className="flex items-center gap-2 border-b border-line pb-2">
              <HardDrive className="h-4 w-4 text-muted" aria-hidden="true" />
              <h2 className="text-[17px] font-semibold text-ink">File formats</h2>
            </div>
            <div className="mt-3 overflow-hidden rounded border border-line">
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
                      <td className="whitespace-nowrap font-mono text-[11.5px]">{ext}</td>
                      <td className="whitespace-nowrap">{name}</td>
                      <td>{purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="vault" className="anchor-offset">
            <div className="flex items-center gap-2 border-b border-line pb-2">
              <HardDrive className="h-4 w-4 text-muted" aria-hidden="true" />
              <h2 className="text-[17px] font-semibold text-ink">Local vault</h2>
            </div>
            <p className="mt-3 text-[13.5px] leading-6 text-body">
              The app writes all production state beneath{" "}
              <code className="rounded-sm border border-line bg-paper px-1 font-mono text-[12px]">
                {PRODUCT.vaultPath}
              </code>
              . If that path cannot be created or written, the installer-time
              fallback is{" "}
              <code className="rounded-sm border border-line bg-paper px-1 font-mono text-[12px]">
                {PRODUCT.vaultFallback}
              </code>
              . The whole directory can be exported as a{" "}
              <code className="rounded-sm border border-line bg-paper px-1 font-mono text-[12px]">
                .whizbackup
              </code>{" "}
              archive.
            </p>
            <div className="mt-4 overflow-hidden rounded border border-line">
              <table className="spec-table">
                <thead>
                  <tr>
                    <th scope="col">Directory</th>
                    <th scope="col">Contents</th>
                  </tr>
                </thead>
                <tbody>
                  {VAULT_DIRECTORIES.map((entry) => (
                    <tr key={entry.name}>
                      <td className="whitespace-nowrap font-mono text-[11.5px]">
                        {entry.name}
                      </td>
                      <td>{entry.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="integrity" className="anchor-offset">
            <div className="flex items-center gap-2 border-b border-line pb-2">
              <ShieldCheck className="h-4 w-4 text-muted" aria-hidden="true" />
              <h2 className="text-[17px] font-semibold text-ink">Build integrity</h2>
            </div>
            <p className="mt-3 text-[13.5px] leading-6 text-body">
              Verify the installer before running it. The active release record
              below is the source of truth served by this website.
            </p>

            <div className="mt-4 rounded border border-line">
              <div className="border-b border-line bg-paper px-3 py-2">
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                  Active release record
                </p>
              </div>
              <dl className="divide-y divide-line">
                {[
                  ["Version", release.version],
                  ["Filename", release.filename],
                  ["Size", `${release.file_size_label} (${release.file_size_bytes.toLocaleString("en-US")} bytes)`],
                  ["Release date", PRODUCT.releaseDate],
                  ["Release ID", release.id],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                  >
                    <dt className="text-[11.5px] font-medium text-muted">{label}</dt>
                    <dd className="break-all font-mono text-[11.5px] text-ink sm:text-right">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-3 rounded border border-line">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                  SHA-256
                </p>
                <CopyButton value={release.sha256_checksum} label="Copy hash" />
              </div>
              <p className="break-all px-3 py-3 font-mono text-[11.5px] leading-6 text-ink">
                {release.sha256_checksum}
              </p>
            </div>

            <div className="mt-3 overflow-hidden rounded border border-line-strong bg-ink">
              <div className="border-b border-white/10 px-3 py-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/50">
                  PowerShell Â· verify download
                </span>
              </div>
              <pre className="overflow-x-auto px-3 py-3 font-mono text-[11.5px] leading-6 text-[#E2E8F0]">
                <code>{`Get-FileHash .\\${release.filename} -Algorithm SHA256 | Format-List`}</code>
              </pre>
            </div>
            <p className="mt-2 text-[11.5px] leading-5 text-muted">
              The computed hash must match exactly. If it differs, delete the file
              and request a fresh link from{" "}
              <Link href="/account" className="link">
                Licenses &amp; downloads
              </Link>
              .
            </p>
          </section>

          <section id="requirements" className="anchor-offset">
            <h2 className="border-b border-line pb-2 text-[17px] font-semibold text-ink">
              System requirements
            </h2>
            <div className="mt-3 overflow-hidden rounded border border-line">
              <table className="spec-table">
                <tbody>
                  {REQUIREMENTS.map(([label, value]) => (
                    <tr key={label}>
                      <td className="w-[36%]">{label}</td>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="licensing" className="anchor-offset">
            <h2 className="border-b border-line pb-2 text-[17px] font-semibold text-ink">
              Licensing &amp; seats
            </h2>
            <div className="mt-3 overflow-hidden rounded border border-line">
              <table className="spec-table">
                <thead>
                  <tr>
                    <th scope="col">Tier</th>
                    <th scope="col">Seats</th>
                    <th scope="col">Release line</th>
                    <th scope="col">Support</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Single Workstation</td>
                    <td>1 PC</td>
                    <td>Lifetime v1.4.x</td>
                    <td>Email &amp; ticket</td>
                  </tr>
                  <tr>
                    <td>Studio / Bureau Pack</td>
                    <td>3 PCs</td>
                    <td>Lifetime v1.4.x</td>
                    <td>Priority WhatsApp &amp; ticket</td>
                  </tr>
                  <tr>
                    <td>Institutional Site License</td>
                    <td>Unlimited site seats</td>
                    <td>Lifetime v1.4.x</td>
                    <td>Onboarding &amp; escalation</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11.5px] leading-5 text-muted">
              License keys are issued per completed order. See the{" "}
              <Link href="/legal/terms" className="link">
                Terms &amp; EULA
              </Link>{" "}
              for activation and transfer conditions.
            </p>
          </section>

          <section id="boundaries" className="anchor-offset">
            <h2 className="border-b border-line pb-2 text-[17px] font-semibold text-ink">
              Data boundaries
            </h2>
            <div className="mt-3 overflow-hidden rounded border border-line">
              <table className="spec-table">
                <tbody>
                  {LIMITS.map(([label, value]) => (
                    <tr key={label}>
                      <td className="w-[32%]">{label}</td>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11.5px] leading-5 text-muted">
              Full detail:{" "}
              <Link href="/legal/privacy" className="link">
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link href="/legal/security" className="link">
                Security architecture
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
