"use client";

import { useState } from "react";
import type { ScreenshotSpec } from "@/lib/screenshots";
import { ScreenshotFrame } from "./ScreenshotFrame";
import { ScreenshotLightbox } from "./ScreenshotLightbox";

export function ScreenshotGallery({
  shots,
  availableFiles = [],
}: {
  shots: ScreenshotSpec[];
  availableFiles?: string[];
}) {
  const [active, setActive] = useState<ScreenshotSpec | null>(null);
  const available = new Set(availableFiles);

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2">
        {shots.map((shot) => {
          const hasImage = available.has(shot.filename);
          return (
            <figure key={shot.key} id={shot.key} className="anchor-offset">
              <ScreenshotFrame
                shot={shot}
                available={hasImage}
                onOpen={hasImage ? () => setActive(shot) : undefined}
                compact
              />
              <figcaption className="mt-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[13px] font-semibold leading-5 text-ink">
                  {shot.title}
                </h3>
                <span className="font-mono text-[9.5px] text-muted">
                  {shot.step} · {shot.resolution}
                </span>
              </div>
              <p className="mt-1 text-[12px] leading-5 text-body">{shot.caption}</p>
              <ul className="mt-2 space-y-1 border-t border-line pt-2">
                {shot.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex gap-2 text-[11px] leading-5 text-muted"
                  >
                    <span className="font-mono text-line-strong">—</span>
                    {bullet}
                  </li>
                ))}
              </ul>
            </figcaption>
            </figure>
          );
        })}
      </div>
      <ScreenshotLightbox shot={active} onClose={() => setActive(null)} />
    </>
  );
}
