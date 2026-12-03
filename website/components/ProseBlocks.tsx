import { InlineText } from "./InlineText";
import type { DocBlock } from "@/lib/docs";

function toneClass(tone?: "info" | "warn" | "ok"): string {
  if (tone === "warn") return "callout-warn";
  if (tone === "ok") return "callout-ok";
  return "callout-info";
}

export function DocBlocks({ blocks }: { blocks: DocBlock[] }) {
  return (
    <div className="space-y-4">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "p":
            return (
              <p key={index} className="text-[14px] leading-7 text-body">
                <InlineText text={block.text} />
              </p>
            );
          case "list":
            return block.ordered ? (
              <ol
                key={index}
                className="ml-4 list-decimal space-y-2 text-[14px] leading-7 text-body marker:font-mono marker:text-[12px] marker:text-muted"
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="pl-1">
                    <InlineText text={item} />
                  </li>
                ))}
              </ol>
            ) : (
              <ul
                key={index}
                className="ml-4 list-disc space-y-2 text-[14px] leading-7 text-body marker:text-muted"
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="pl-1">
                    <InlineText text={item} />
                  </li>
                ))}
              </ul>
            );
          case "steps":
            return (
              <ol key={index} className="mt-2 space-y-0 border-l border-line pl-0">
                {block.items.map((step, stepIndex) => (
                  <li
                    key={stepIndex}
                    className="relative pb-6 pl-7 last:pb-0"
                  >
                    <span className="absolute -left-[13px] top-0 flex h-6 w-6 items-center justify-center rounded-sm border border-line-strong bg-white font-mono text-[10px] font-semibold text-muted">
                      {String(stepIndex + 1).padStart(2, "0")}
                    </span>
                    <p className="text-[13px] font-semibold leading-6 text-ink">
                      <InlineText text={step.title} />
                    </p>
                    <p className="mt-0.5 text-[13px] leading-6 text-body">
                      <InlineText text={step.text} />
                    </p>
                  </li>
                ))}
              </ol>
            );
          case "code":
            return (
              <div
                key={index}
                className="overflow-hidden rounded border border-line-strong bg-ink"
              >
                <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/50">
                    {block.label || "Example"}
                  </span>
                </div>
                <pre className="overflow-x-auto px-3 py-3 font-mono text-[12px] leading-6 text-[#E2E8F0]">
                  <code>{block.code}</code>
                </pre>
              </div>
            );
          case "note":
            return (
              <div key={index} className={toneClass(block.tone)}>
                <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink">
                  {block.title}
                </p>
                <p className="mt-1">
                  <InlineText text={block.text} />
                </p>
              </div>
            );
          case "table":
            return (
              <div
                key={index}
                className="overflow-x-auto rounded border border-line"
              >
                <table className="spec-table">
                  <thead>
                    <tr>
                      {block.headers.map((header) => (
                        <th key={header} scope="col">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex}>
                            <InlineText text={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "shortcuts":
            return (
              <div
                key={index}
                className="overflow-hidden rounded border border-line"
              >
                <table className="spec-table">
                  <tbody>
                    {block.items.map((item) => (
                      <tr key={item.keys}>
                        <td className="w-40 whitespace-nowrap">
                          <span className="kbd">{item.keys}</span>
                        </td>
                        <td>
                          <InlineText text={item.action} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
