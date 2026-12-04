import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LockKeyhole,
  MonitorX,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { LicenseMachineInfo } from '@/types/electron';
import { useLicenseStore } from '@/store/useLicenseStore';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

export function LicensePanel() {
  const status = useLicenseStore((s) => s.status);
  const setStatus = useLicenseStore((s) => s.setStatus);
  const [info, setInfo] = useState<LicenseMachineInfo | null>(null);
  const [busy, setBusy] = useState<'refresh' | 'deactivate' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    let cancelled = false;
    window.electronAPI
      ?.licenseGetInfo?.()
      .then((next) => {
        if (!cancelled) setInfo(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function revalidate() {
    setError(null);
    setMessage(null);
    setBusy('refresh');
    try {
      const next = await window.electronAPI?.licenseRefresh?.();
      if (next) {
        setStatus(next);
        if (next.status === 'active') {
          setMessage(
            next.online
              ? 'License revalidated with the server.'
              : 'Server unreachable — the signed offline lease is still valid.'
          );
        } else {
          setError(next.message || 'The license is not valid.');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not revalidate the license.'
      );
    } finally {
      setBusy(null);
    }
  }

  async function deactivate() {
    setError(null);
    setMessage(null);
    setBusy('deactivate');
    try {
      const next = await window.electronAPI?.licenseDeactivate?.();
      if (next) {
        setStatus(next);
        if (next.status === 'active') {
          setError(next.message || 'Could not release this seat.');
        } else {
          setMessage('This PC was released. The license is now free for another machine.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not release this seat.');
    } finally {
      setBusy(null);
      setConfirmDeactivate(false);
    }
  }

  const active = status?.status === 'active';
  const seatLabel =
    typeof status?.seats === 'number'
      ? status.seats >= 999
        ? 'Site license'
        : `${status.seatsUsed ?? '—'} of ${status.seats} in use`
      : '—';

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/20">
          <ShieldCheck size={21} aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            License &amp; Activation
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            This PC is bound to one seat of your WhizPoint ID license. Release it
            before moving to a new machine, or manage linked PCs from your
            account portal.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-b from-slate-50/80 to-white p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                active
                  ? 'border-emerald-100 bg-emerald-50 text-emerald-600'
                  : 'border-rose-100 bg-rose-50 text-rose-600'
              }`}
            >
              {active ? (
                <ShieldCheck size={22} aria-hidden="true" />
              ) : (
                <AlertTriangle size={22} aria-hidden="true" />
              )}
            </div>
            <div>
              <h3 className="text-[15px] font-bold tracking-tight text-slate-900">
                {active ? 'License active' : 'License not active'}
              </h3>
              <p className="mt-0.5 text-[11.5px] leading-5 text-slate-500">
                {active
                  ? status?.online
                    ? 'Verified with the server just now.'
                    : `Offline lease valid for ${status?.offlineDaysRemaining ?? 0} more day${
                        status?.offlineDaysRemaining === 1 ? '' : 's'
                      }.`
                  : status?.message || 'Enter a license key to activate this PC.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {active && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                {status?.online ? (
                  <Wifi size={11} aria-hidden="true" />
                ) : (
                  <WifiOff size={11} aria-hidden="true" />
                )}
                {status?.online ? 'Online' : 'Offline'}
              </span>
            )}
            {status?.planName && (
              <span className="inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">
                {status.planName}
              </span>
            )}
          </div>
        </div>

        <dl className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">
          <div>
            <dt className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              <UserRound size={12} aria-hidden="true" />
              Linked account
            </dt>
            <dd className="mt-1 text-[13px] font-semibold text-slate-900">
              {status?.accountEmailMasked || '—'}
            </dd>
            <p className="mt-0.5 text-[10.5px] text-slate-400">
              The account that owns this license
            </p>
          </div>

          <div>
            <dt className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              <KeyRound size={12} aria-hidden="true" />
              License key
            </dt>
            <dd className="mt-1 font-mono text-[13px] font-semibold tracking-wide text-slate-900">
              {status?.licenseKeyMasked || '—'}
            </dd>
            <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-slate-400">
              <LockKeyhole size={10} aria-hidden="true" />
              Masked for security
            </p>
          </div>

          <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              Seats
            </dt>
            <dd className="mt-1 text-[13px] text-slate-900">{seatLabel}</dd>
          </div>

          <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              This PC
            </dt>
            <dd className="mt-1 text-[13px] text-slate-900">
              {info?.machineName || status?.machineName || '—'}
            </dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              Machine ID
            </dt>
            <dd className="mt-1 break-all font-mono text-[10.5px] text-slate-500">
              {info?.machineId || status?.machineId || '—'}
            </dd>
          </div>

          {active && status?.expiresAt && (
            <div className="sm:col-span-2">
              <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Offline lease expires
              </dt>
              <dd className="mt-1 text-[13px] text-slate-900">
                {new Date(status.expiresAt).toLocaleString()}
              </dd>
            </div>
          )}
        </dl>

        {(message || error) && (
          <div className="px-5 pb-5 sm:px-6 sm:pb-6">
            <div
              className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[11.5px] leading-5 ${
                error
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              {error ? (
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <span>{error || message}</span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => void revalidate()}
            disabled={busy !== null || !active}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[11.5px] font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {busy === 'refresh' ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
            Revalidate now
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeactivate(true)}
            disabled={busy !== null || !active}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-[11.5px] font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50"
          >
            <MonitorX size={14} aria-hidden="true" />
            Deactivate this PC
          </button>
          <a
            href={`${info?.apiBase || 'https://api.whizpoint.app'}/account`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[11.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <KeyRound size={14} aria-hidden="true" />
            Manage linked PCs
          </a>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3 text-[10.5px] leading-5 text-slate-500">
        <LockKeyhole size={14} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
        <span>
          The license key is sealed to this PC and never shown in full. Removing
          or copying the app data to another machine does not transfer the
          license — activate it there with one of your seats.
        </span>
      </div>

      <ConfirmDialog
        open={confirmDeactivate}
        title="Deactivate this PC?"
        description="WhizPoint ID on this PC will lock immediately and the seat is freed for another machine. You can activate this PC again later with the same key."
        confirmLabel="Deactivate PC"
        cancelLabel="Keep active"
        tone="danger"
        busy={busy === 'deactivate'}
        onConfirm={() => void deactivate()}
        onCancel={() => {
          if (busy !== 'deactivate') setConfirmDeactivate(false);
        }}
      />
    </div>
  );
}
