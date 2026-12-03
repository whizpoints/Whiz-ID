"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, TriangleAlert } from "lucide-react";

interface StatusResponse {
  ok?: boolean;
  order?: { status?: string };
  gateway_status?: string | null;
  fulfilled?: boolean;
  error?: string;
}

export function SuccessPoller({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [attempts, setAttempts] = useState(0);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [stopped, setStopped] = useState(false);
  const doneRef = useRef(false);
  const maxAttempts = 30;

  const check = useCallback(async () => {
    setChecking(true);
    try {
      const response = await fetch(
        `/api/checkout/status?order_id=${encodeURIComponent(orderId)}`,
        { cache: "no-store" }
      );
      const data = (await response.json().catch(() => ({}))) as StatusResponse;

      if (data.fulfilled || data.order?.status === "COMPLETED") {
        doneRef.current = true;
        router.refresh();
        return true;
      }

      if (data.order?.status === "FAILED" || data.order?.status === "CANCELLED") {
        doneRef.current = true;
        setStopped(true);
        setMessage(
          data.error ||
            `Checkout reports ${data.order.status.toLowerCase()}. No license was issued.`
        );
        return true;
      }

      if (data.error) setMessage(data.error);
      return false;
    } catch {
      setMessage("Could not reach the status endpoint.");
      return false;
    } finally {
      setChecking(false);
    }
  }, [orderId, router]);

  useEffect(() => {
    if (stopped) return;
    const timer = window.setInterval(async () => {
      if (doneRef.current) {
        window.clearInterval(timer);
        return;
      }
      setAttempts((value) => {
        if (value + 1 >= maxAttempts) {
          window.clearInterval(timer);
          setStopped(true);
          return value + 1;
        }
        return value + 1;
      });
      await check();
    }, 4000);

    return () => window.clearInterval(timer);
  }, [check, stopped]);

  async function manualCheck() {
    setStopped(false);
    setAttempts(0);
    setMessage(null);
    const finished = await check();
    if (!finished) {
      setMessage(
        "Checkout has not confirmed payment yet. Wait a few seconds and check again."
      );
    }
  }

  return (
    <div className="rounded-sm border border-line bg-paper px-3 py-2.5">
      <div className="flex items-start gap-2">
        {stopped ? (
          <TriangleAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-warn"
            aria-hidden="true"
          />
        ) : (
          <Loader2
            className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-accent"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium leading-5 text-ink">
            {stopped
              ? "Status check paused"
              : "Waiting for payment confirmation from WhizPoint Checkout"}
          </p>
          <p className="mt-0.5 text-[11px] leading-5 text-muted">
            {message ||
              "The signed webhook usually arrives first. This page also checks the gateway directly every four seconds."}
          </p>
          <p className="mt-1 font-mono text-[9.5px] text-muted">
            attempt {Math.min(attempts, maxAttempts)} / {maxAttempts}
            {checking ? " · checking" : ""}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={manualCheck}
        disabled={checking}
        className="btn-secondary btn-sm mt-2"
      >
        {checking ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        Check status now
      </button>
    </div>
  );
}
