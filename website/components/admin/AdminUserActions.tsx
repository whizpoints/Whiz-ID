"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Ban, KeyRound, Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import type { PlanRow } from "@/lib/types";

export function AdminUserActions({
  userId,
  verified,
  suspended,
  licenseStatus,
  plans,
}: {
  userId: string;
  verified: boolean;
  suspended: boolean;
  licenseStatus?: string | null;
  plans: PlanRow[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planId, setPlanId] = useState(plans[0]?.id || "");

  async function run(action: string) {
    setError(null);
    setLoading(action);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          action,
          plan_id: action === "grant_license" ? planId : undefined,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || "Action failed.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => run(verified ? "unverify" : "verify")}
          disabled={loading !== null}
          className="btn-secondary btn-sm"
        >
          {loading === "verify" || loading === "unverify" ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          ) : verified ? (
            <ShieldOff className="h-3 w-3" aria-hidden="true" />
          ) : (
            <BadgeCheck className="h-3 w-3" aria-hidden="true" />
          )}
          {verified ? "Unverify" : "Verify"}
        </button>
        <button
          type="button"
          onClick={() => run(suspended ? "unsuspend" : "suspend")}
          disabled={loading !== null}
          className={suspended ? "btn-secondary btn-sm" : "btn-danger btn-sm"}
        >
          {loading === "suspend" || loading === "unsuspend" ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          ) : suspended ? (
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Ban className="h-3 w-3" aria-hidden="true" />
          )}
          {suspended ? "Unsuspend" : "Suspend"}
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
                ? "Revoke every license and download link on this account"
                : "Restore this account's license"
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
      <div className="flex flex-wrap items-center gap-1">
        <select
          value={planId}
          onChange={(event) => setPlanId(event.target.value)}
          className="field w-auto max-w-[9.5rem] px-1.5 py-1 text-[11px]"
          aria-label="Plan for granted license"
        >
          {plans.map((plan) => (
            <option key={plan.id} value={plan.id}>
              {plan.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => run("grant_license")}
          disabled={loading !== null || !planId}
          className="btn-secondary btn-sm"
        >
          {loading === "grant_license" ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          ) : null}
          Grant
        </button>
      </div>
      {error && <p className="text-[11px] leading-5 text-[#b91c1c]">{error}</p>}
    </div>
  );
}
