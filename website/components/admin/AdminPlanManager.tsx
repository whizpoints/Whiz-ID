"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save } from "lucide-react";
import type { PlanRow } from "@/lib/types";
import { planFeatures } from "@/lib/types";

function PlanForm({ plan }: { plan?: PlanRow }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setOk(null);
    setLoading(true);
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: plan?.id || undefined,
          slug: form.get("slug"),
          name: form.get("name"),
          description: form.get("description"),
          price_kes: form.get("price_kes"),
          max_seats: form.get("max_seats"),
          features: form.get("features"),
          sort_order: form.get("sort_order"),
          is_active: form.get("is_active") === "on",
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || "Could not save the plan.");
        return;
      }
      setOk(plan ? "Plan updated." : "Plan created.");
      router.refresh();
      if (!plan) event.currentTarget.reset();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Name</label>
          <input name="name" defaultValue={plan?.name || ""} required className="field" />
        </div>
        <div>
          <label className="label">Slug</label>
          <input
            name="slug"
            defaultValue={plan?.slug || ""}
            required
            pattern="[a-z0-9-]+"
            className="field-mono"
          />
        </div>
      </div>

      <div>
        <label className="label">Description</label>
        <textarea
          name="description"
          rows={2}
          defaultValue={plan?.description || ""}
          className="field resize-y"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Price (KES)</label>
          <input
            name="price_kes"
            type="number"
            min={1}
            defaultValue={plan?.price_kes ?? 12500}
            required
            className="field-mono"
          />
        </div>
        <div>
          <label className="label">Max seats</label>
          <input
            name="max_seats"
            type="number"
            min={1}
            defaultValue={plan?.max_seats ?? 1}
            required
            className="field-mono"
          />
        </div>
        <div>
          <label className="label">Sort order</label>
          <input
            name="sort_order"
            type="number"
            min={0}
            defaultValue={plan?.sort_order ?? 10}
            required
            className="field-mono"
          />
        </div>
      </div>

      <div>
        <label className="label">Features (one per line)</label>
        <textarea
          name="features"
          rows={6}
          defaultValue={plan ? planFeatures(plan).join("\n") : ""}
          className="field resize-y text-[12.5px]"
        />
      </div>

      <label className="flex items-center gap-2 text-[12px] text-body">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={plan ? Boolean(plan.is_active) : true}
          className="h-4 w-4 rounded-sm border-line-strong text-accent"
        />
        Visible on the public pricing section
      </label>

      {error && (
        <p className="rounded-sm border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]">
          {error}
        </p>
      )}
      {ok && (
        <p className="rounded-sm border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-2 text-[12px] text-verified">
          {ok}
        </p>
      )}

      <button type="submit" disabled={loading} className="btn-primary btn-sm">
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : plan ? (
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {plan ? "Save plan" : "Create plan"}
      </button>
    </form>
  );
}

export function AdminPlanManager({ plans }: { plans: PlanRow[] }) {
  return (
    <div className="space-y-3">
      <details className="card">
        <summary className="card-header cursor-pointer list-none text-[13px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
          Create a plan
          <Plus className="h-4 w-4 text-muted" aria-hidden="true" />
        </summary>
        <div className="card-body">
          <PlanForm />
        </div>
      </details>

      {plans.map((plan) => (
        <details key={plan.id} className="card">
          <summary className="card-header cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-ink">
                  {plan.name}
                </span>
                {plan.is_active ? (
                  <span className="badge-success">active</span>
                ) : (
                  <span className="badge-neutral">hidden</span>
                )}
              </span>
              <span className="mt-0.5 block font-mono text-[10px] text-muted">
                {plan.id} · KES {plan.price_kes.toLocaleString("en-KE")} ·{" "}
                {plan.max_seats} seat{plan.max_seats === 1 ? "" : "s"}
              </span>
            </span>
            <span className="shrink-0 font-mono text-[10px] text-muted">edit</span>
          </summary>
          <div className="card-body">
            <PlanForm plan={plan} />
          </div>
        </details>
      ))}
    </div>
  );
}
