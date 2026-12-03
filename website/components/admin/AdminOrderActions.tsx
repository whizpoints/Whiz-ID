"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, RotateCcw, Ban, KeyRound } from "lucide-react";

export function AdminOrderActions({
  orderId,
  tokenId,
  tokenState,
  licenseStatus,
}: {
  orderId: string;
  tokenId: string | null;
  tokenState: "ok" | "revoked" | "expired" | "exhausted" | "none" | "license_revoked" | "order_not_paid";
  licenseStatus?: string | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: "revoke" | "reset" | "reissue" | "revoke_license" | "restore_license") {
    setError(null);
    setMessage(null);
    setLoading(action);
    try {
      const response = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderId, token_id: tokenId, action }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setError(data.error || "Action failed.");
        return;
      }
      setMessage(data.message || "Done.");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => run("reissue")}
          disabled={loading !== null}
          className="btn-secondary btn-sm"
          title="Issue a new signed download link"
        >
          {loading === "reissue" ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
          )}
          Reissue
        </button>
        <button
          type="button"
          onClick={() => run("reset")}
          disabled={loading !== null || !tokenId}
          className="btn-secondary btn-sm"
          title="Reset the download counter"
        >
          {loading === "reset" ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          ) : (
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
          )}
          Reset
        </button>
        <button
          type="button"
          onClick={() => run("revoke")}
          disabled={loading !== null || !tokenId || tokenState === "revoked"}
          className="btn-danger btn-sm"
          title="Revoke the current link"
        >
          {loading === "revoke" ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          ) : (
            <Ban className="h-3 w-3" aria-hidden="true" />
          )}
          Revoke
        </button>
        {licenseStatus && (
          <button
            type="button"
            onClick={() =>
              run(
                licenseStatus === "ACTIVE" ? "revoke_license" : "restore_license"
              )
            }
            disabled={loading !== null}
            className={
              licenseStatus === "ACTIVE" ? "btn-danger btn-sm" : "btn-secondary btn-sm"
            }
            title={
              licenseStatus === "ACTIVE"
                ? "Revoke the license, active PCs and all links for this order"
                : "Restore the license for this order"
            }
          >
            {loading === "revoke_license" || loading === "restore_license" ? (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-3 w-3" aria-hidden="true" />
            )}
            {licenseStatus === "ACTIVE" ? "Revoke key" : "Restore key"}
          </button>
        )}
      </div>
      {message && <p className="text-[11px] leading-5 text-verified">{message}</p>}
      {error && <p className="text-[11px] leading-5 text-[#b91c1c]">{error}</p>}
    </div>
  );
}
