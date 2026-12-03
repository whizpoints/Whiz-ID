"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setUnverified(null);
    setLoading(true);
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        email_verified?: boolean;
        email?: string;
        user?: { role?: string };
      };
      if (!response.ok) {
        setError(data.error || "Could not sign in.");
        return;
      }
      if (data.email_verified === false) {
        setUnverified(data.email || String(form.get("email") || ""));
        return;
      }
      const target =
        next || (data.user?.role === "ADMIN" ? "/admin" : "/account");
      router.push(target);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="login-email" className="label">
          Email address
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="field"
          placeholder="you@organisation.ac.ke"
        />
      </div>
      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="login-password" className="label">
            Password
          </label>
          <Link
            href="/forgot-password"
            className="mb-1.5 text-[11.5px] text-accent underline decoration-accent/30 underline-offset-2 hover:decoration-accent"
          >
            Forgot password?
          </Link>
        </div>
        <input
          id="login-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="field"
        />
      </div>

      {error && (
        <p className="rounded-sm border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] leading-5 text-[#b91c1c]">
          {error}
        </p>
      )}

      {unverified && (
        <div className="rounded-sm border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[12px] leading-5 text-warn">
          Email not verified.{" "}
          <Link
            href={`/verify-email?email=${encodeURIComponent(unverified)}&required=1`}
            className="font-semibold underline decoration-warn/40 underline-offset-2"
          >
            Verify now
          </Link>
          .
        </div>
      )}

      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogIn className="h-4 w-4" aria-hidden="true" />
        )}
        {loading ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
