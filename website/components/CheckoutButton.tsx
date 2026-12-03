"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";

export function CheckoutButton({
  planId,
  planName,
  authenticated,
  verified,
  className = "btn-primary w-full",
  label = "Purchase license",
}: {
  planId: string;
  planName: string;
  authenticated: boolean;
  verified: boolean;
  className?: string;
  label?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setError(null);

    if (!authenticated) {
      router.push(`/login?next=${encodeURIComponent("/checkout")}`);
      return;
    }

    if (!verified) {
      router.push("/checkout");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/checkout/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_id: planId }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        checkout_url?: string;
        error?: string;
      };

      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent("/checkout")}`);
        return;
      }

      if (response.status === 403) {
        setError(
          data.error ||
            "Verify your email address before purchasing a license."
        );
        return;
      }

      if (!response.ok || !data.checkout_url) {
        setError(data.error || "Could not start checkout. Please try again.");
        return;
      }

      window.location.href = data.checkout_url;
    } catch {
      setError("Could not reach the checkout service. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={start}
        disabled={loading}
        className={className}
        aria-label={`${label}: ${planName}`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        )}
        {loading ? "Opening checkout…" : label}
      </button>
      {error && (
        <p className="mt-2 rounded-sm border border-[#fecaca] bg-[#fef2f2] px-2 py-1.5 text-[11.5px] leading-5 text-[#b91c1c]">
          {error}
        </p>
      )}
    </div>
  );
}
