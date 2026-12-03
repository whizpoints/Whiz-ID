"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";

export function VerifyActions({
  email,
  verified,
}: {
  email: string;
  verified: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setError(data.error || "Could not resend the verification email.");
        return;
      }
      setMessage(
        data.message ||
          "A fresh verification link has been sent. Check your inbox and spam folder."
      );
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  if (verified) {
    return (
      <div className="space-y-4">
        <div className="callout-ok">
          <p className="text-[13px] font-semibold text-ink">
            Email already verified
          </p>
          <p className="mt-1 text-[12.5px] leading-6">
            <span className="font-mono text-[11.5px]">{email}</span> is confirmed.
            You can sign in and purchase a license.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href="/login" className="btn-primary w-full">
            Sign in
          </Link>
          <Link href="/checkout" className="btn-secondary w-full">
            Continue to checkout
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-[13px] leading-6 text-body">
        We sent a verification link to{" "}
        <span className="font-mono text-[12px] text-ink">{email}</span>. Open it
        within 24 hours to unlock checkout, order history and download links.
      </p>

      <ol className="grid gap-2 text-[12.5px] leading-6 text-body">
        <li className="flex gap-2">
          <span className="font-mono text-[10px] text-muted">01</span>
          Check the inbox and spam or promotions folder.
        </li>
        <li className="flex gap-2">
          <span className="font-mono text-[10px] text-muted">02</span>
          Open the link once. It expires after 24 hours.
        </li>
        <li className="flex gap-2">
          <span className="font-mono text-[10px] text-muted">03</span>
          Return here if the link expired and request a new one.
        </li>
      </ol>

      {message && (
        <p className="rounded-sm border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-2 text-[12px] leading-5 text-verified">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-sm border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] leading-5 text-[#b91c1c]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={resend}
          disabled={loading || !email}
          className="btn-secondary"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <MailCheck className="h-4 w-4" aria-hidden="true" />
          )}
          {loading ? "Sending…" : "Resend verification email"}
        </button>
        <Link href="/login" className="btn-ghost">
          Back to sign in
        </Link>
      </div>

      <p className="font-mono text-[10px] leading-5 text-muted">
        Resends are throttled to one message per 60 seconds per account.
      </p>
    </div>
  );
}
