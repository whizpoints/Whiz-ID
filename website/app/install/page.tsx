import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Download,
  KeyRound,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ScreenshotFrame } from "@/components/ScreenshotFrame";
import { CopyButton } from "@/components/CopyButton";
import { PRODUCT } from "@/lib/product";
import { getActiveReleaseSafe } from "@/lib/queries";
import { getScreenshot } from "@/lib/screenshots";
import { getAvailableScreenshotFiles } from "@/lib/screenshotFiles";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Installation guide",
  description:
    "How to download, verify and install WhizPoint ID 1.4.7 on Windows 10 or 11 x64, complete first-run provisioning, activate the license and prepare an Epson A4 PVC tray.",
  alternates: { canonical: "/install" },
};

const BEFORE = [
  ["Windows version", "Windows 10 or Windows 11, 64-bit"],
  ["Administrator rights", "Required to install under Program Files and create the shared vault"],
  ["Disk space", "500 MB free, plus room for portraits and recovery snapshots"],
  ["Printer", "Epson L805, L8050 or L1800 with an A4 PVC card tray"],
  ["Account", "Verified WhizPoint ID account with a completed order"],
  ["Payment receipt", "Order ID and license key from the receipt email"],
];

const STEPS = [
  {
    title: "Download from your account",
    detail:
      "Sign in and open Licenses & downloads. Use the signed link attached to the paid order. The link is unique, capped, expiring and audited; the private upstream URL is never exposed.",
    hint: "A fresh link can be issued from the same page if the previous one expired.",
  },
  {
    title: "Verify the SHA-256 checksum",
    detail:
      "Before running the installer, compare the file hash with the active release record on the Specifications page. A mismatch means the file is incomplete or has been altered.",
    hint: "PowerShell: Get-FileHash .\\WhizPoint-ID-Setup-1.4.7.exe -Algorithm SHA256",
  },
  {
    title: "Run the Windows installer",
    detail:
      "Launch WhizPoint-ID-Setup-1.4.7.exe and follow the setup wizard. Keep the default installation directory unless organisational policy requires otherwise. The runtime is bundled.",
    hint: "Windows SmartScreen may ask for confirmation because the publisher certificate is new. Verify the hash first.",
  },
  {
    title: "Complete first-run provisioning",
    detail:
      "The wizard captures the vault location, tenant identity, logo and default printer/tray. This identity appears once in the proof-PDF footer, so enter it carefully.",
    hint: "Budget roughly 46.5 seconds for the provisioning flow.",
  },
  {
    title: "Activate the license",
    detail:
      "Enter the license key from your receipt when prompted. Seat allowance follows the purchased tier. Keep the key with the order record for support and reinstallation.",
    hint: "License keys follow the pattern WID-XXXX-XXXX-XXXX-XXXX.",
  },
  {
    title: "Calibrate the PVC tray",
    detail:
      "Open the Epson calibration wizard, select the printer model and A4 PVC tray, then print the calibration target. Adjust Slot 1 and Slot 2 independently at 0.1 mm resolution.",
    hint: "Save the profile as .whizcal so it can be reused or shared as a WP-CAL code.",
  },
];

export default async function InstallPage() {
  const release = await getActiveReleaseSafe();
  const setupShot = getScreenshot("first-run-setup");
  const calibrationShot = getScreenshot("calibration");
  const screenshotFiles = getAvailableScreenshotFiles();

  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="container-site py-9 sm:py-12">
          <nav aria-label="Breadcrumb" className="font-mono text-[10px] text-muted">
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
            <span className="px-1.5">/</span>
            <span className="text-ink">Installation</span>
          </nav>
          <div className="mt-3 grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <div>
              <p className="eyebrow">Setup guide Â· v{PRODUCT.version}</p>
              <h1 className="mt-1.5 max-w-[26ch] text-[30px] font-semibold leading-9 tracking-[-0.03em] text-ink sm:text-[36px] sm:leading-10">
                Install WhizPoint ID on Windows
              </h1>
              <p className="mt-3 max-w-[66ch] text-[14px] leading-7 text-body">
                A clean installation takes one Windows setup pass and a short
                first-run wizard. After that, card production runs entirely
                offline against the local vault.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href="/account" className="btn-primary">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Open my downloads
                </Link>
                <Link href="/specs#integrity" className="btn-secondary">
                  Verify checksum
                </Link>
                <Link href="/docs/getting-started" className="btn-ghost">
                  Read getting started
                </Link>
              </div>
            </div>

            <div className="rounded border border-line bg-paper p-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                Current installer
              </p>
              <p className="mt-1 break-all font-mono text-[12px] font-semibold text-ink">
                {release.filename}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <dt className="text-muted">Size</dt>
                  <dd className="font-mono text-ink">{release.file_size_label}</dd>
                </div>
                <div>
                  <dt className="text-muted">Bytes</dt>
                  <dd className="font-mono text-ink">
                    {release.file_size_bytes.toLocaleString("en-US")}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Version</dt>
                  <dd className="font-mono text-ink">{release.version}</dd>
                </div>
                <div>
                  <dt className="text-muted">Platform</dt>
                  <dd className="font-mono text-ink">Windows x64</dd>
                </div>
              </dl>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  SHA-256
                </span>
                <CopyButton value={release.sha256_checksum} label="Copy" />
              </div>
              <p className="mt-1.5 break-all font-mono text-[9.5px] leading-4 text-muted">
                {release.sha256_checksum}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="container-site grid gap-8 py-8 sm:py-10 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
        <div className="min-w-0 space-y-8">
          <section>
            <h2 className="border-b border-line pb-2 text-[17px] font-semibold text-ink">
              Before you begin
            </h2>
            <div className="mt-3 overflow-hidden rounded border border-line">
              <table className="spec-table">
                <tbody>
                  {BEFORE.map(([label, value]) => (
                    <tr key={label}>
                      <td className="w-[36%]">{label}</td>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="border-b border-line pb-2 text-[17px] font-semibold text-ink">
              Installation sequence
            </h2>
            <ol className="mt-4 space-y-0 border-l border-line">
              {STEPS.map((step, index) => (
                <li key={step.title} className="relative pb-6 pl-8 last:pb-0">
                  <span className="absolute -left-[15px] top-0 flex h-7 w-7 items-center justify-center rounded-sm border border-line-strong bg-white font-mono text-[10px] font-semibold text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-[13.5px] font-semibold leading-6 text-ink">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-[13px] leading-6 text-body">{step.detail}</p>
                  <p className="mt-1.5 font-mono text-[10.5px] leading-5 text-muted">
                    {step.hint}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h2 className="border-b border-line pb-2 text-[17px] font-semibold text-ink">
              First-run provisioning
            </h2>
            <p className="mt-3 text-[13.5px] leading-6 text-body">
              The wizard has six visible stops: vault confirmation, tenant
              identity, logo upload, printer selection, tray selection and a
              review screen. The tenant identity and logo are used in proof
              footers, not printed onto the PVC artwork itself.
            </p>
            <div className="mt-4">
              <ScreenshotFrame
                shot={setupShot}
                available={screenshotFiles.has(setupShot.filename)}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="callout-info">
                <p className="text-[12px] font-semibold text-ink">Choose the vault deliberately</p>
                <p className="mt-1 text-[12px] leading-5">
                  The default is{" "}
                  <span className="font-mono text-[11px]">{PRODUCT.vaultPath}</span>.
                  Put it on a local disk with backup coverage. Avoid removable
                  media for live production.
                </p>
              </div>
              <div className="callout-warn">
                <p className="text-[12px] font-semibold text-ink">Do not skip the logo</p>
                <p className="mt-1 text-[12px] leading-5">
                  Proof PDFs carry one tenant-branded footer. A missing logo
                  produces a visibly incomplete client proof and can delay approval.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="border-b border-line pb-2 text-[17px] font-semibold text-ink">
              Printer and tray setup
            </h2>
            <p className="mt-3 text-[13.5px] leading-6 text-body">
              Install the Epson driver outside WhizPoint ID first, confirm the
              printer is online, then select it in the application. Use an A4 PVC
              card tray profile â€” not a standard paper tray. Print the calibration
              target on the same media you will use for production.
            </p>
            <div className="mt-4">
              <ScreenshotFrame
                shot={calibrationShot}
                available={screenshotFiles.has(calibrationShot.filename)}
                compact
              />
            </div>
            <div className="mt-3 rounded border border-line bg-paper p-3">
              <p className="text-[12px] font-semibold text-ink">Slot 1 vs Slot 2</p>
              <p className="mt-1 text-[12px] leading-5 text-body">
                Calibrate each slot independently. Correcting Slot 1 does not
                guarantee Slot 2 alignment, because the sheet path and tray
                geometry differ. Save the result as a named .whizcal profile and
                re-check after changing media thickness.
              </p>
            </div>
          </section>

          <section>
            <h2 className="border-b border-line pb-2 text-[17px] font-semibold text-ink">
              Activation, updates and removal
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="card">
                <div className="card-header">
                  <p className="text-[12.5px] font-semibold text-ink">Activation</p>
                  <KeyRound className="h-4 w-4 text-muted" aria-hidden="true" />
                </div>
                <div className="card-body">
                  <p className="text-[12px] leading-5 text-body">
                    Enter the WID-XXXX-XXXX-XXXX-XXXX key from the receipt. Seats
                    follow the purchased tier. If the seat count is exceeded,
                    deactivate a retired workstation before contacting support.
                  </p>
                </div>
              </div>
              <div className="card">
                <div className="card-header">
                  <p className="text-[12.5px] font-semibold text-ink">Updates</p>
                  <Sparkles className="h-4 w-4 text-muted" aria-hidden="true" />
                </div>
                <div className="card-body">
                  <p className="text-[12px] leading-5 text-body">
                    v1.4.x updates are included for the licensed release line.
                    Export a .whizbackup before installing a new build. Major
                    release lines may require a new license.
                  </p>
                </div>
              </div>
              <div className="card">
                <div className="card-header">
                  <p className="text-[12.5px] font-semibold text-ink">Backup</p>
                  <ShieldCheck className="h-4 w-4 text-muted" aria-hidden="true" />
                </div>
                <div className="card-body">
                  <p className="text-[12px] leading-5 text-body">
                    Use Export Backup to create a portable .whizbackup archive.
                    Recovery snapshots every 45 seconds protect against crashes,
                    not against disk failure â€” keep an external copy.
                  </p>
                </div>
              </div>
              <div className="card">
                <div className="card-header">
                  <p className="text-[12.5px] font-semibold text-ink">Uninstall</p>
                  <ShieldAlert className="h-4 w-4 text-muted" aria-hidden="true" />
                </div>
                <div className="card-body">
                  <p className="text-[12px] leading-5 text-body">
                    Uninstalling the application does not delete the vault by
                    default. Remove it deliberately after exporting a backup if
                    the machine is being retired or reassigned.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-20">
          <div className="card">
            <div className="card-header">
              <p className="text-[12.5px] font-semibold text-ink">Quick checklist</p>
              <BadgeCheck className="h-4 w-4 text-verified" aria-hidden="true" />
            </div>
            <div className="card-body">
              <ul className="space-y-2 text-[12px] leading-5 text-body">
                {[
                  "Windows x64 machine",
                  "Verified account and paid order",
                  "Installer hash matches",
                  "Vault on a backed-up local disk",
                  "Epson driver installed and online",
                  "A4 PVC tray loaded",
                  "One-card calibration test printed",
                ].map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-verified" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <p className="text-[12.5px] font-semibold text-ink">Stuck?</p>
              <Printer className="h-4 w-4 text-muted" aria-hidden="true" />
            </div>
            <div className="card-body space-y-2">
              <p className="text-[12px] leading-5 text-body">
                Check the troubleshooting guide first. If the issue persists, open
                an official ticket with your app version, Windows version, printer
                model and exact error text.
              </p>
              <div className="grid gap-1.5">
                <Link href="/docs/troubleshooting" className="btn-secondary btn-sm w-full">
                  Troubleshooting docs
                </Link>
                <a
                  href={PRODUCT.ticketPortal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary btn-sm w-full"
                >
                  Official support portal
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
