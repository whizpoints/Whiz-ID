import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle, Loader2, ShieldCheck, X } from 'lucide-react';

type Tone = 'danger' | 'warning' | 'primary';

const TONES: Record<
  Tone,
  {
    tile: string;
    button: string;
    Icon: typeof AlertTriangle;
  }
> = {
  danger: {
    tile: 'border-rose-100 bg-rose-50 text-rose-600',
    button:
      'bg-rose-600 text-white shadow-lg shadow-rose-600/20 hover:bg-rose-700',
    Icon: AlertTriangle,
  },
  warning: {
    tile: 'border-amber-100 bg-amber-50 text-amber-600',
    button:
      'bg-amber-600 text-white shadow-lg shadow-amber-600/20 hover:bg-amber-700',
    Icon: AlertTriangle,
  },
  primary: {
    tile: 'border-blue-100 bg-blue-50 text-blue-600',
    button:
      'bg-blue-600 text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700',
    Icon: ShieldCheck,
  },
};

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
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
      if (event.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => confirmRef.current?.focus(), 40);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  const toneStyles = TONES[tone];
  const Icon = toneStyles.Icon;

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
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        className="wp-dialog-card w-full max-w-[430px] overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_30px_80px_-24px_rgba(15,23,42,0.55)]"
      >
        <div className="flex items-start gap-3.5 p-5 sm:p-6">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${toneStyles.tile}`}
          >
            <Icon size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-dialog-title"
              className="text-[15px] font-bold tracking-tight text-slate-900"
            >
              {title}
            </h2>
            <p
              id="confirm-dialog-description"
              className="mt-1.5 text-[12.5px] leading-5 text-slate-500"
            >
              {description}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-[12px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-xl px-4 text-[12px] font-semibold transition-colors disabled:opacity-60 ${toneStyles.button}`}
          >
            {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
