"use client";

import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";

export function ForgotPasswordForm() {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email") }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || "Could not process the request.");
        return;
      }
      setSent(true);
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="callout-ok">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          <MailCheck className="h-4 w-4 text-verified" aria-hidden="true" />
          Check your inbox
        </p>
        <p className="mt-1 text-[12.5px] leading-6">
          If that email belongs to a WhizPoint ID account, a reset link valid for
          60 minutes has been sent. Check spam or promotions folders before
          requesting another link.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="forgot-email" className="label">
          Account email
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="field"
          placeholder="you@organisation.ac.ke"
        />
        <p className="hint">
          For privacy, the response is identical whether or not the account
          exists.
        </p>
      </div>

      {error && (
        <p className="rounded-sm border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] leading-5 text-[#b91c1c]">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <MailCheck className="h-4 w-4" aria-hidden="true" />
        )}
        {loading ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
