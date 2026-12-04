import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import type { LicenseMachineInfo, LicenseStatus } from '@/types/electron';

function formatKeyInput(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const withoutPrefix = cleaned.startsWith('WID') ? cleaned.slice(3) : cleaned;
  const groups = withoutPrefix.slice(0, 16).match(/.{1,4}/g) || [];
  return ['WID', ...groups].join('-');
}

export function LicenseGate({
  status,
  onStatusChange,
}: {
  status: LicenseStatus;
  onStatusChange: (next: LicenseStatus) => void;
}) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState<'activate' | 'refresh' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [keyFormOverride, setKeyFormOverride] = useState<boolean | null>(null);
  const [info, setInfo] = useState<LicenseMachineInfo | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    window.electronAPI?.licenseGetInfo?.().then((next) => {
      if (!cancelled) setInfo(next);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const showKeyForm =
    keyFormOverride ?? status.status === 'unactivated';

  const accountUrl = useMemo(
    () => `${info?.apiBase || 'https://api.whizpoint.app'}/account`,
    [info?.apiBase]
  );
  const pricingUrl = useMemo(
    () => `${info?.apiBase || 'https://api.whizpoint.app'}/#pricing`,
    [info?.apiBase]
  );

  async function activate() {
    setError(null);
    const api = window.electronAPI;
    if (!api?.licenseActivate) {
      setError('Activation is only available in the installed desktop app.');
      return;
    }
    setBusy('activate');
    try {
      const next = await api.licenseActivate(key);
      if (next.status === 'active') {
        setKey('');
        onStatusChange(next);
      } else {
        setError(next.message || 'Could not activate this key.');
        onStatusChange(next);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not activate this key.');
    } finally {
      setBusy(null);
    }
  }

  async function retry() {
    setError(null);
    const api = window.electronAPI;
    if (!api?.licenseRefresh) return;
    setBusy('refresh');
    try {
      const next = await api.licenseRefresh();
      onStatusChange(next);
      if (next.status !== 'active') {
        setError(next.message || 'The license is still not valid.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach the licensing server.');
    } finally {
      setBusy(null);
    }
  }

  async function copyMachineId() {
    const value = info?.machineId || status.machineId;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard is unavailable; the ID is visible on screen.
    }
  }

  const isBlocked = status.status === 'blocked';
  const isExpired = status.status === 'expired';

  return (
    <div className="flex-1 overflow-y-auto bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center">
            {isBlocked ? (
              <AlertTriangle size={22} className="text-rose-400" />
            ) : isExpired ? (
              <WifiOff size={22} className="text-amber-400" />
            ) : (
              <KeyRound size={22} className="text-blue-300" />
            )}
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
              WhizPoint ID · Desktop Edition
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {isBlocked
                ? 'License blocked'
                : isExpired
                  ? 'Reconnect to renew'
                  : 'Activate this PC'}
            </h1>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 shadow-2xl p-6 space-y-5">
          {status.message && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12px] leading-5 ${
                isBlocked
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                  : isExpired
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-100'
                    : 'border-slate-700 bg-slate-800/60 text-slate-300'
              }`}
            >
              {isBlocked ? (
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              ) : (
                <ShieldCheck size={16} className="mt-0.5 shrink-0" />
              )}
              <span>{status.message}</span>
            </div>
          )}

          {(status.licenseKeyMasked || status.accountEmailMasked) && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3">
              {status.accountEmailMasked && (
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-500">
                    Linked account
                  </span>
                  <span className="truncate text-[12px] font-semibold text-slate-200">
                    {status.accountEmailMasked}
                  </span>
                </div>
              )}
              {status.licenseKeyMasked && (
                <div className="mt-1.5 flex items-center justify-between gap-3">
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-500">
                    License key
                  </span>
                  <span className="font-mono text-[12px] font-semibold tracking-wide text-slate-200">
                    {status.licenseKeyMasked}
                  </span>
                </div>
              )}
              {status.planName && (
                <p className="mt-2 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                  {status.planName}
                  {typeof status.seats === 'number'
                    ? ` · ${
                        status.seats >= 999
                          ? 'site license'
                          : `${status.seats} seat${status.seats === 1 ? '' : 's'}`
                      }`
                    : ''}
                </p>
              )}
            </div>
          )}

          {showKeyForm ? (
            <div className="space-y-3">
              <label
                htmlFor="license-key"
                className="block text-[11px] font-semibold text-slate-300"
              >
                License key
              </label>
              <input
                id="license-key"
                value={key}
                onChange={(event) => setKey(formatKeyInput(event.target.value))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !busy) void activate();
                }}
                placeholder="WID-XXXX-XXXX-XXXX-XXXX"
                autoFocus
                spellCheck={false}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 font-mono text-sm tracking-wider text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <p className="text-[11px] leading-5 text-slate-400">
                Your key is on the receipt email from your purchase. Activation
                binds this PC to one seat; the key is then sealed to this machine
                and never shown in full again.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void activate()}
                  disabled={busy !== null || key.length < 23}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === 'activate' ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <KeyRound size={14} />
                  )}
                  Activate this PC
                </button>
                {(isBlocked || isExpired) && (
                  <button
                    type="button"
                    onClick={() => setKeyFormOverride(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800"
                  >
                    Back
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void retry()}
                disabled={busy !== null}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-500 disabled:opacity-50"
              >
                {busy === 'refresh' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                Re-check license
              </button>
              <button
                type="button"
                onClick={() => setKeyFormOverride(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800"
              >
                <KeyRound size={14} /> Use a different key
              </button>
            </div>
          )}

          {error && (
            <p className="text-[11.5px] leading-5 text-rose-300" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4 text-[11px]">
            <div className="flex flex-wrap gap-3">
              <a
                href={pricingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-blue-300 hover:text-blue-200"
              >
                Buy a license <ExternalLink size={11} />
              </a>
              <a
                href={accountUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-slate-400 hover:text-slate-200"
              >
                Manage seats <ExternalLink size={11} />
              </a>
            </div>
            <span className="text-slate-500">id@whizpoint.app</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/40 px-4 py-3 text-[10.5px] text-slate-400">
          <span className="truncate">
            {info?.machineName || status.machineName} ·{' '}
            <span className="font-mono">
              {(info?.machineId || status.machineId).slice(0, 19)}…
            </span>
          </span>
          <button
            type="button"
            onClick={() => void copyMachineId()}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 font-semibold text-slate-300 hover:bg-slate-800"
            title="Copy this PC's machine ID for support"
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? 'Copied' : 'Copy machine ID'}
          </button>
        </div>
      </div>
    </div>
  );
}
