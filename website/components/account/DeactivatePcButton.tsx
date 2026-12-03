"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MonitorX } from "lucide-react";

export function DeactivatePcButton({
  activationId,
  machineName,
}: {
  activationId: string;
  machineName: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deactivate() {
    if (
      !window.confirm(
        `Deactivate ${machineName}? The app on that PC will stop working until it is activated again.`
      )
    ) {
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/account/activations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activation_id: activationId }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || "Could not deactivate that PC.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not deactivate that PC.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={deactivate}
        disabled={loading}
        className="btn-secondary btn-sm"
        title="Free this seat so another PC can use the license"
      >
        {loading ? (
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        ) : (
          <MonitorX className="h-3 w-3" aria-hidden="true" />
        )}
        Deactivate
      </button>
      {error && (
        <p className="max-w-[220px] text-right text-[10.5px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
