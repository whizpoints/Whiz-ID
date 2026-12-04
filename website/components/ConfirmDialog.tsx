"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { AlertTriangle, Loader2, ShieldAlert, X } from "lucide-react";

type Tone = "danger" | "warning";

const TONES: Record<
  Tone,
  { tile: string; button: string; Icon: typeof AlertTriangle }
> = {
  danger: {
    tile: "border-rose-100 bg-rose-50 text-rose-600",
    button:
      "bg-rose-600 text-white shadow-lg shadow-rose-600/20 hover:bg-rose-700",
    Icon: ShieldAlert,
  },
  warning: {
    tile: "border-amber-100 bg-amber-50 text-amber-600",
    button:
      "bg-amber-600 text-white shadow-lg shadow-amber-600/20 hover:bg-amber-700",
    Icon: AlertTriangle,
  },
};

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: Tone;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    const timer = window.setTimeout(() => confirmRef.current?.focus(), 40);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(timer);
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  const styles = TONES[tone];
  const Icon = styles.Icon;

  return (
    <div
      className="wp-dialog-overlay fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/55 p-4 backdrop-blur-sm sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wp-confirm-title"
        aria-describedby="wp-confirm-description"
        className="wp-dialog-card w-full max-w-[430px] overflow-hidden rounded-[22px] border border-white/80 bg-white shadow-[0_32px_90px_-28px_rgba(15,23,42,0.6)]"
      >
        <div className="flex items-start gap-3.5 p-5 sm:p-6">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${styles.tile}`}
          >
            <Icon size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="wp-confirm-title"
              className="text-[15.5px] font-semibold tracking-[-0.01em] text-ink"
            >
              {title}
            </h2>
            <div
              id="wp-confirm-description"
              className="mt-1.5 text-[12.5px] leading-5 text-body"
            >
              {description}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close"
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-50"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line bg-paper/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-line-strong bg-white px-4 text-[12px] font-semibold text-body transition-colors hover:bg-paper hover:text-ink disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-xl px-4 text-[12px] font-semibold transition-colors disabled:opacity-60 ${styles.button}`}
          >
            {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
