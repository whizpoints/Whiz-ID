import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  MonitorX,
  RefreshCw,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { LicenseMachineInfo } from '@/types/electron';
import { useLicenseStore } from '@/store/useLicenseStore';

export function LicensePanel() {
  const status = useLicenseStore((s) => s.status);
  const setStatus = useLicenseStore((s) => s.setStatus);
  const [info, setInfo] = useState<LicenseMachineInfo | null>(null);
  const [busy, setBusy] = useState<'refresh' | 'deactivate' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    window.electronAPI?.licenseGetInfo?.().then((next) => {
      if (!cancelled) setInfo(next);
    }).catch(() => {});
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
      setError(err instanceof Error ? err.message : 'Could not revalidate the license.');
    } finally {
      setBusy(null);
    }
  }

  async function deactivate() {
    if (
      !window.confirm(
        'Deactivate this PC? The app will lock until the license is activated again on a machine. This frees the seat for another PC.'
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    setBusy('deactivate');
    try {
      const next = await window.electronAPI?.licenseDeactivate?.();
      if (next) {
        setStatus(next);
        if (next.status === 'active') {
          setError(next.message || 'Could not release this seat.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not release this seat.');
    } finally {
      setBusy(null);
    }
  }

  const active = status?.status === 'active';

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">License &amp; Activation</h2>
        <p className="text-xs text-slate-500 mt-1">
          This PC is bound to one seat of your WhizPoint ID license. Manage
          seats from your account portal, or release this PC before moving to a
          new machine.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-start gap-4">
            <div
              className={`p-3 rounded-full shrink-0 ${
                active
                  ? 'bg-emerald-50 border border-emerald-100 text-emerald-600'
                  : 'bg-rose-50 border border-rose-100 text-rose-600'
              }`}
            >
              {active ? <ShieldCheck size={22} /> : <AlertTriangle size={22} />}
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {active ? 'License active' : 'License not active'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {active
                  ? status?.online
                    ? 'Verified online just now.'
                    : `Offline lease valid for ${status?.offlineDaysRemaining ?? 0} more day${status?.offlineDaysRemaining === 1 ? '' : 's'}.`
                  : status?.message || 'Enter a license key to activate this PC.'}
              </p>
            </div>
          </div>
          {active && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
              {status?.online ? <Wifi size={11} /> : <WifiOff size={11} />}
              {status?.online ? 'online' : 'offline'}
            </span>
          )}
        </div>

        <dl className="grid gap-4 sm:grid-cols-2 text-xs">
          <div>
            <dt className="font-semibold text-slate-500">License key</dt>
            <dd className="mt-0.5 font-mono text-[12px] text-slate-900">
              {status?.licenseKey || '—'}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Plan</dt>
            <dd className="mt-0.5 text-slate-900">
              {status?.planName || '—'}
              {typeof status?.seats === 'number' ? (
                <span className="text-slate-500">
                  {' '}
                  · {status.seats >= 999 ? 'site license' : `${status.seats} seat${status.seats === 1 ? '' : 's'}`}
                </span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Machine</dt>
            <dd className="mt-0.5 text-slate-900">
              {info?.machineName || status?.machineName || '—'}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Machine ID</dt>
            <dd className="mt-0.5 font-mono text-[10.5px] break-all text-slate-600">
              {info?.machineId || status?.machineId || '—'}
            </dd>
          </div>
          {active && status?.expiresAt && (
            <div>
              <dt className="font-semibold text-slate-500">Offline lease expires</dt>
              <dd className="mt-0.5 text-slate-900">
                {new Date(status.expiresAt).toLocaleString()}
              </dd>
            </div>
          )}
        </dl>

        {(message || error) && (
          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-[11.5px] ${
              error
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {error ? <AlertTriangle size={14} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={14} className="mt-0.5 shrink-0" />}
            <span>{error || message}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void revalidate()}
            disabled={busy !== null || !active}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
          >
            {busy === 'refresh' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Revalidate now
          </button>
          <button
            type="button"
            onClick={() => void deactivate()}
            disabled={busy !== null || !active}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
          >
            {busy === 'deactivate' ? <Loader2 size={14} className="animate-spin" /> : <MonitorX size={14} />}
            Deactivate this PC
          </button>
          <a
            href={`${info?.apiBase || 'https://api.whizpoint.app'}/account`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <KeyRound size={14} /> Manage seats
          </a>
        </div>
      </div>
    </div>
  );
}
