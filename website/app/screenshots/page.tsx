import type { Metadata } from "next";
import Link from "next/link";
import { Camera, ImageOff, MonitorPlay } from "lucide-react";
import { ScreenshotGallery } from "@/components/ScreenshotGallery";
import { PRODUCT } from "@/lib/product";
import { SCREENSHOTS } from "@/lib/screenshots";
import { getAvailableScreenshotFiles } from "@/lib/screenshotFiles";

export const metadata: Metadata = {
  title: "Production screenshots",
  description:
    "Screenshot manifest for WhizPoint ID v1.4.7: template studio, Excel import, SmartCrop review, proof PDF, Epson tray calibration, recent files and batch exceptions.",
  alternates: { canonical: "/screenshots" },
};

export default function ScreenshotsPage() {
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="container-site py-9 sm:py-12">
          <nav aria-label="Breadcrumb" className="font-mono text-[10px] text-muted">
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
            <span className="px-1.5">/</span>
            <span className="text-ink">Screenshots</span>
          </nav>
          <p className="eyebrow mt-3">Screenshot manifest Â· v{PRODUCT.version}</p>
          <div className="mt-1.5 flex flex-wrap items-start justify-between gap-4">
            <h1 className="max-w-[28ch] text-[30px] font-semibold leading-9 tracking-[-0.03em] text-ink sm:text-[36px] sm:leading-10">
              Production screens
            </h1>
            <Link href="/install" className="btn-secondary btn-sm">
              Install guide
            </Link>
          </div>
          <p className="mt-3 max-w-[68ch] text-[14px] leading-7 text-body">
            Eight captures define the visible surface of the desktop application.
            Each entry names the exact screen, the data-safety rules for the
            capture and the on-disk filename. When a PNG is absent, the frame
            shows a labelled capture target instead of a fabricated interface.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded border border-line bg-paper p-3">
              <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                <Camera className="h-3 w-3" aria-hidden="true" />
                Capture size
              </p>
              <p className="mt-1 text-[13px] font-semibold text-ink">1440 Ã— 900 PNG</p>
              <p className="mt-0.5 text-[11px] leading-5 text-muted">
                Full application window, no macOS chrome.
              </p>
            </div>
            <div className="rounded border border-line bg-paper p-3">
              <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                <ImageOff className="h-3 w-3" aria-hidden="true" />
                Missing capture
              </p>
              <p className="mt-1 text-[13px] font-semibold text-ink">Honest fallback</p>
              <p className="mt-0.5 text-[11px] leading-5 text-muted">
                The site never substitutes invented interface art.
              </p>
            </div>
            <div className="rounded border border-line bg-paper p-3">
              <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                <MonitorPlay className="h-3 w-3" aria-hidden="true" />
                Delivery
              </p>
              <p className="mt-1 text-[13px] font-semibold text-ink">Drop-in PNG</p>
              <p className="mt-0.5 text-[11px] leading-5 text-muted">
                Add files to <span className="font-mono">public/screenshots/</span>; no code change.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-paper">
        <div className="container-site py-8 sm:py-10">
          <h2 className="sr-only">Capture manifest</h2>
          <div className="callout-info mb-5">
            <p className="text-[12px] font-semibold text-ink">
              Capture rules for the site owner
            </p>
            <p className="mt-1 text-[12px] leading-5">
              Use the real v1.4.7 build with de-identified roster data, synthetic
              or consented portraits, and no unpublished phone numbers. Keep
              Windows account names out of file paths. Store each capture as the
              exact filename shown on its frame, then reload this page.
            </p>
          </div>
          <ScreenshotGallery
            shots={SCREENSHOTS}
            availableFiles={[...getAvailableScreenshotFiles()]}
          />
        </div>
      </section>
    </>
  );
}
