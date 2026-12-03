"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import type { ScreenshotSpec } from "@/lib/screenshots";
import { ScreenshotFrame } from "./ScreenshotFrame";

export function ScreenshotLightbox({
  shot,
  onClose,
}: {
  shot: ScreenshotSpec | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!shot) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [shot, onClose]);

  if (!shot) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${shot.title} — full resolution`}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/80 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-[1180px] overflow-y-auto rounded border border-line-strong bg-white"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-white px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {shot.title}
            </p>
            <p className="font-mono text-[10px] text-muted">
              {shot.filename} · {shot.resolution}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary btn-sm"
            aria-label="Close full resolution view"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Close
          </button>
        </div>
        <div className="p-3 sm:p-5">
          <ScreenshotFrame shot={shot} compact />
          <p className="mt-3 text-[12px] leading-6 text-body">{shot.caption}</p>
        </div>
      </div>
    </div>
  );
}
