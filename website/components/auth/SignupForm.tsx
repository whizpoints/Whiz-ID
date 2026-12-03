"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";

export function SignupForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          organization_name: form.get("organization_name"),
          password: form.get("password"),
          confirm_password: form.get("confirm_password"),
          accept_terms: form.get("accept_terms") === "on" ? "on" : undefined,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        email?: string;
      };
      if (!response.ok) {
        setError(data.error || "Could not create the account.");
        return;
      }
      router.push(
        `/verify-email?email=${encodeURIComponent(
          data.email || String(form.get("email") || "")
        )}&sent=1`
      );
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="signup-name" className="label">
          Full name
        </label>
        <input
          id="signup-name"
          name="name"
          required
          minLength={2}
          maxLength={120}
          autoComplete="name"
          className="field"
          placeholder="Jane Wanjiku"
        />
      </div>

      <div>
        <label htmlFor="signup-email" className="label">
          Work email
        </label>
        <input
          id="signup-email"
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          className="field"
          placeholder="you@organisation.ac.ke"
        />
        <p className="hint">The verification link and receipts are sent here.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="signup-phone" className="label">
            Mobile <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="signup-phone"
            name="phone"
            type="tel"
            maxLength={30}
            autoComplete="tel"
            className="field"
            placeholder="0712 345 678"
          />
        </div>
        <div>
          <label htmlFor="signup-org" className="label">
            Organisation <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="signup-org"
            name="organization_name"
            maxLength={160}
            autoComplete="organization"
            className="field"
            placeholder="School or print bureau"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="signup-password" className="label">
            Password
          </label>
          <input
            id="signup-password"
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            className="field"
          />
          <p className="hint">8+ characters, at least one letter and one number.</p>
        </div>
        <div>
          <label htmlFor="signup-confirm" className="label">
            Confirm password
          </label>
          <input
            id="signup-confirm"
            name="confirm_password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            className="field"
          />
        </div>
      </div>

      <label className="flex items-start gap-2 text-[12px] leading-5 text-body">
        <input
          type="checkbox"
          name="accept_terms"
          required
          className="mt-0.5 h-4 w-4 rounded-sm border-line-strong text-accent focus:ring-accent"
        />
        <span>
          I accept the{" "}
          <Link href="/legal/terms" className="link">
            Terms &amp; EULA
          </Link>{" "}
          and{" "}
          <Link href="/legal/privacy" className="link">
            Privacy Policy
          </Link>
          .
        </span>
      </label>

      {error && (
        <p className="rounded-sm border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] leading-5 text-[#b91c1c]">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <UserPlus className="h-4 w-4" aria-hidden="true" />
        )}
        {loading ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
