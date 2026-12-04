"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Clock3,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { DownloadFailureCopy } from "@/lib/downloadTokens";

type UnlockProps = {
  mode: "unlock";
  token: string;
  ownerEmailMasked: string;
  currentEmail: string | null;
  releaseLabel: string;
  filename: string;
};

type UnavailableProps = {
  mode: "unavailable";
  copy: DownloadFailureCopy;
  accountHref: string;
};

export function DownloadAccess(props: UnlockProps | UnavailableProps) {
  return (
    <section className="relative isolate overflow-hidden border-b border-line bg-paper">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="absolute inset-0 bg-[radial-gradient(70%_55%_at_50%_-10%,#dbeafe_0%,rgba(248,250,252,0)_70%)]" />
        <div className="absolute -left-24 top-24 h-72 w-72 rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="absolute -right-24 bottom-10 h-72 w-72 rounded-full bg-sky-200/40 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.10)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.10)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(60%_60%_at_50%_40%,#000_20%,transparent_100%)]" />
      </div>

      <div className="container-site flex min-h-[calc(100vh-64px)] items-center justify-center py-14 sm:py-20">
        <div className="w-full max-w-[440px]">
          <div className="rounded-[28px] border border-white/80 bg-white/85 p-6 shadow-[0_32px_90px_-36px_rgba(15,23,42,0.45)] backdrop-blur-xl sm:p-8">
            {props.mode === "unlock" ? (
              <UnlockForm {...props} />
            ) : (
              <Unavailable {...props} />
            )}
          </div>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Unique link · capped · audited
          </p>
        </div>
      </div>
    </section>
  );
}

function UnlockForm({
  token,
  ownerEmailMasked,
  currentEmail,
  releaseLabel,
  filename,
}: UnlockProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);

    if (!password) {
      setError("Enter the password for this account.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(
        `/api/download/${encodeURIComponent(token)}/unlock`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        }
      );
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        downloadUrl?: string;
      };

      if (!response.ok || !data.downloadUrl) {
        setError(data.error || "Could not unlock this download. Try again.");
        setBusy(false);
        return;
      }

      window.location.assign(data.downloadUrl);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/25">
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Secure download
        </span>
      </div>

      <h1 className="mt-5 text-[25px] font-semibold leading-8 tracking-[-0.03em] text-ink">
        Confirm it&apos;s you
      </h1>
      <p className="mt-2 text-[13.5px] leading-6 text-body">
        This installer is reserved for the account that bought it. Sign in to
        start the download of{" "}
        <span className="font-semibold text-ink">{releaseLabel}</span>.
      </p>

      <div className="mt-5 flex items-center gap-3 rounded-2xl border border-line bg-paper px-3.5 py-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-accent">
          <KeyRound className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">
            Purchasing account
          </p>
          <p className="truncate text-[13.5px] font-semibold text-ink">
            {ownerEmailMasked}
          </p>
        </div>
      </div>

      {currentEmail && (
        <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-3">
          <p className="flex items-start gap-2 text-[12.5px] leading-5 text-amber-900">
            <UserRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              You&apos;re signed in as{" "}
              <span className="font-semibold">{currentEmail}</span>, which is a
              different account. Enter the password for{" "}
              <span className="font-semibold">{ownerEmailMasked}</span> to
              switch and download.
            </span>
          </p>
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
        <div>
          <label
            htmlFor="download-email"
            className="mb-1.5 block text-[11.5px] font-semibold text-ink"
          >
            Email
          </label>
          <div className="relative">
            <input
              id="download-email"
              type="text"
              value={ownerEmailMasked}
              readOnly
              disabled
              className="h-11 w-full rounded-xl border border-line bg-paper px-3.5 pr-10 text-[13.5px] font-medium text-body disabled:cursor-not-allowed"
            />
            <LockKeyhole
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 text-[11px] leading-5 text-muted">
            Locked to the account that purchased this license.
          </p>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="download-password"
              className="text-[11.5px] font-semibold text-ink"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-[11px] text-accent underline decoration-accent/30 underline-offset-2 hover:decoration-accent"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="download-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoFocus
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={error ? true : undefined}
              className="h-11 w-full rounded-xl border border-line-strong bg-white px-3.5 pr-11 text-[13.5px] text-ink placeholder:text-slate-400 focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted transition-colors hover:bg-paper hover:text-ink"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[12px] leading-5 text-rose-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 text-[13px] font-semibold text-white shadow-lg shadow-blue-600/25 transition-all hover:from-blue-500 hover:to-indigo-500 hover:shadow-blue-600/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-4 w-4" aria-hidden="true" />
          )}
          {busy ? "Verifying & preparing…" : "Sign in & download"}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between gap-3 text-[11.5px]">
        <Link href="/account" className="link-quiet">
          Open my account
        </Link>
        <span className="font-mono text-[10px] text-muted">{filename}</span>
      </div>

      <p className="mt-5 flex items-start gap-2 border-t border-line pt-4 text-[10.5px] leading-5 text-muted">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Your password is verified over HTTPS by the licensing server and is
        never stored on this page. The download link stays tied to this account.
      </p>
    </div>
  );
}

function Unavailable({ copy, accountHref }: UnavailableProps) {
  const tone = {
    revoked: {
      ring: "bg-rose-50 text-rose-600 border-rose-100",
      icon: Ban,
    },
    license: {
      ring: "bg-rose-50 text-rose-600 border-rose-100",
      icon: AlertTriangle,
    },
    unpaid: {
      ring: "bg-amber-50 text-amber-600 border-amber-100",
      icon: Clock3,
    },
    expired: {
      ring: "bg-amber-50 text-amber-600 border-amber-100",
      icon: Clock3,
    },
    exhausted: {
      ring: "bg-amber-50 text-amber-600 border-amber-100",
      icon: Clock3,
    },
    invalid: {
      ring: "bg-slate-100 text-slate-600 border-slate-200",
      icon: AlertTriangle,
    },
  }[copy.tone];

  const Icon = tone.icon;

  return (
    <div>
      <div
        className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${tone.ring}`}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>

      <h1 className="mt-5 text-[23px] font-semibold leading-8 tracking-[-0.03em] text-ink">
        {copy.title}
      </h1>
      <p className="mt-2 text-[13.5px] leading-6 text-body">{copy.message}</p>

      <div className="mt-6 space-y-2.5">
        <Link
          href={accountHref}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 text-[13px] font-semibold text-white shadow-lg shadow-blue-600/25 transition-all hover:from-blue-500 hover:to-indigo-500"
        >
          Open Licenses &amp; downloads
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <a
          href="mailto:id@whizpoint.app"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-white px-4 text-[13px] font-semibold text-body transition-colors hover:bg-paper hover:text-ink"
        >
          Contact support
        </a>
      </div>

      <p className="mt-5 border-t border-line pt-4 text-[10.5px] leading-5 text-muted">
        If you have just paid, wait for the receipt email before retrying — the
        installer unlocks only after the payment is confirmed.
      </p>
    </div>
  );
}
