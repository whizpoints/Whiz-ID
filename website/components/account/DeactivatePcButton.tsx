"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MonitorX } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export function DeactivatePcButton({
  activationId,
  machineName,
}: {
  activationId: string;
  machineName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deactivate() {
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
      setOpen(false);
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
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="btn-secondary btn-sm"
        title="Free this seat so another PC can use the license"
      >
        <MonitorX className="h-3 w-3" aria-hidden="true" />
        Deactivate
      </button>
      {error && !open && (
        <p className="max-w-[220px] text-right text-[10.5px] text-[#b91c1c]">
          {error}
        </p>
      )}

      <ConfirmDialog
        open={open}
        title={`Deactivate ${machineName}?`}
        description={
          <>
            WhizPoint ID on{" "}
            <span className="font-semibold text-ink">{machineName}</span> will
            stop working immediately, and that seat is freed for another PC. You
            can activate this machine again later with the same license key.
            {error && (
              <span className="mt-2 block rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11.5px] text-rose-700">
                {error}
              </span>
            )}
          </>
        }
        confirmLabel={loading ? "Deactivating…" : "Deactivate PC"}
        cancelLabel="Keep it active"
        tone="danger"
        busy={loading}
        onConfirm={() => void deactivate()}
        onCancel={() => {
          if (!loading) setOpen(false);
        }}
      />
    </div>
  );
}
