import { Boxes, Info } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminPlanManager } from "@/components/admin/AdminPlanManager";
import { requireAdminPage } from "@/lib/auth";
import { getAllPlans } from "@/lib/queries";
import { formatKes } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function AdminPlansPage() {
  await requireAdminPage();
  const plans = await getAllPlans();
  const active = plans.filter((plan) => plan.is_active);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={`${active.length} public · ${plans.length} total`}
        title="License plans"
        description="Prices are charged in Kenyan Shillings through WhizPoint Checkout. Hidden plans remain valid for existing orders but disappear from the public pricing table."
        actions={
          <span className="badge-neutral">
            <Boxes className="h-3 w-3" aria-hidden="true" />
            KES pricing
          </span>
        }
      />

      <div className="grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {active.map((plan) => (
          <div key={plan.id} className="bg-white px-4 py-3">
            <p className="text-[12.5px] font-semibold text-ink">{plan.name}</p>
            <p className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.07em] text-muted">
              {plan.max_seats >= 999
                ? "unlimited site seats"
                : `${plan.max_seats} seat${plan.max_seats === 1 ? "" : "s"}`}
            </p>
            <p className="mt-1.5 text-[16px] font-semibold text-ink">
              {formatKes(plan.price_kes)}
            </p>
          </div>
        ))}
      </div>

      <AdminPlanManager plans={plans} />

      <div className="flex items-start gap-2 rounded border border-line bg-paper px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        <p className="text-[11.5px] leading-5 text-muted">
          Editing a plan changes the public price immediately. Existing orders and
          licenses retain the amount recorded at purchase time. Slugs must stay
          unique and lowercase; they are used for support references.
        </p>
      </div>
    </div>
  );
}
