"use client";

import { useState } from "react";
import type { ScreenshotSpec } from "@/lib/screenshots";
import { ScreenshotFrame } from "./ScreenshotFrame";
import { cn } from "@/lib/utils";

export function HeroScreenshotSwitcher({
  shots,
  availableFiles = [],
}: {
  shots: ScreenshotSpec[];
  availableFiles?: string[];
}) {
  const [activeKey, setActiveKey] = useState(shots[0]?.key);
  const active = shots.find((shot) => shot.key === activeKey) || shots[0];
  const available = new Set(availableFiles);

  if (!active) return null;

  return (
    <div className="min-w-0">
      <div
        role="tablist"
        aria-label="Application screens"
        className="mb-2 flex flex-wrap gap-px overflow-hidden rounded border border-line bg-line"
      >
        {shots.map((shot) => {
          const selected = shot.key === active.key;
          return (
            <button
              key={shot.key}
              type="button"
              role="tab"
              id={`hero-tab-${shot.key}`}
              aria-selected={selected}
              aria-controls={`hero-panel-${shot.key}`}
              onClick={() => setActiveKey(shot.key)}
              className={cn(
                "flex-1 whitespace-nowrap px-2.5 py-2 font-mono text-[9.5px] uppercase tracking-[0.06em] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
                selected
                  ? "bg-ink text-white"
                  : "bg-white text-muted hover:bg-paper hover:text-ink"
              )}
            >
              {shot.shortTitle}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`hero-panel-${active.key}`}
        aria-labelledby={`hero-tab-${active.key}`}
      >
        <ScreenshotFrame
          shot={active}
          available={available.has(active.filename)}
        />
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[11.5px] font-medium leading-5 text-ink">
            {active.title}
          </p>
          <span className="font-mono text-[9px] text-muted">
            {active.step} · {active.resolution}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] leading-5 text-muted">
          {active.caption}
        </p>
      </div>
    </div>
  );
}
