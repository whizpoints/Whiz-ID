"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, Download, Loader2, RefreshCw } from "lucide-react";

export function TokenActions({
  tokenId,
  orderId,
  url,
  disabled,
}: {
  tokenId: string;
  orderId: string;
  url: string;
  disabled: boolean;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Copy failed. Select the link manually.");
    }
  }

  async function regenerate() {
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/account/regenerate-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderId }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        download_url?: string;
      };
      if (!response.ok) {
        setError(data.error || "Could not regenerate the link.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <a
        href={disabled ? undefined : url}
        aria-disabled={disabled}
        className={
          disabled
            ? "btn-secondary btn-sm pointer-events-none opacity-50"
            : "btn-primary btn-sm"
        }
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Download
      </a>
      <button type="button" onClick={copy} className="btn-secondary btn-sm">
        {copied ? (
          <Check className="h-3.5 w-3.5 text-verified" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {copied ? "Copied" : "Copy link"}
      </button>
      <button
        type="button"
        onClick={regenerate}
        disabled={loading || !tokenId}
        className="btn-secondary btn-sm"
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        New link
      </button>
      {error && (
        <p className="w-full text-[11px] leading-5 text-[#b91c1c]">{error}</p>
      )}
    </div>
  );
}
