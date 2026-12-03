"use client";

import { useEffect, useState } from "react";
import { Crosshair, ImageOff } from "lucide-react";
import type { ScreenshotSpec } from "@/lib/screenshots";
import { cn } from "@/lib/utils";

export function ScreenshotFrame({
  shot,
  className,
  onOpen,
  onAvailability,
  compact = false,
  available,
}: {
  shot: ScreenshotSpec;
  className?: string;
  onOpen?: () => void;
  onAvailability?: (available: boolean) => void;
  compact?: boolean;
  /** Server-detected file presence. `undefined` falls back to onError detection. */
  available?: boolean;
}) {
  const [failed, setFailed] = useState(available === false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(available === false);
    setLoaded(false);
  }, [shot.filename, available]);

  useEffect(() => {
    if (loaded || failed) onAvailability?.(loaded && !failed);
  }, [loaded, failed, onAvailability]);

  const inner = (
    <div
      className={cn(
        "overflow-hidden rounded border border-line-strong bg-white shadow-panel",
        className
      )}
    >
      <div className="flex h-8 items-center justify-between gap-3 border-b border-line-strong bg-ink px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex gap-1" aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
          </span>
          <span className="truncate font-mono text-[10px] text-white/80">
            WhizPointID.exe
          </span>
        </div>
        <span className="shrink-0 truncate font-mono text-[9px] uppercase tracking-[0.08em] text-white/60">
          {shot.step}
        </span>
      </div>

      <div className="relative aspect-[1440/900] w-full overflow-hidden bg-paper">
        {!failed && (
          // Plain img keeps the fallback deterministic and avoids build-time
          // image optimisation requirements for owner-supplied captures.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/screenshots/${shot.filename}`}
            alt={`${shot.title} â€” WhizPoint ID v1.4.7 desktop application`}
            className={cn(
              "h-full w-full object-cover",
              loaded ? "opacity-100" : "opacity-0"
            )}
            loading={compact ? "lazy" : "eager"}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        )}

        {(failed || !loaded) && (
          <div className="blueprint-grid-dense absolute inset-0 flex flex-col justify-between p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  Capture pending
                </p>
                <p className="mt-1 max-w-[30ch] font-mono text-[10px] leading-5 text-body">
                  1440 Ã— 900 PNG Â· /public/screenshots/{shot.filename}
                </p>
              </div>
              <span className="flex h-7 w-7 items-center justify-center rounded-sm border border-line-strong bg-white text-muted">
                <ImageOff className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>

            <div className="relative hidden flex-1 items-center justify-center sm:flex">
              <div
                className="absolute inset-x-0 top-1/2 h-px bg-line-strong"
                aria-hidden="true"
              />
              <div
                className="absolute inset-y-0 left-1/2 w-px bg-line-strong"
                aria-hidden="true"
              />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-sm border border-line-strong bg-white text-muted">
                <Crosshair className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="absolute left-0 top-1/2 -translate-y-1/2 bg-paper py-1 pr-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                {shot.shortTitle}
              </div>
              <div className="absolute bottom-0 right-0 bg-paper pl-2 pt-1 font-mono text-[9px] text-muted">
                {shot.resolution}
              </div>
            </div>

            <p className="max-w-[68ch] text-[10px] leading-5 text-muted sm:text-[11px]">
              {shot.instructions}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  if (!onOpen) return inner;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
    >
      {inner}
    </button>
  );
}
