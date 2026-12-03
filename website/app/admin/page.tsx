import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  CreditCard,
  Download,
  KeyRound,
  Package,
  ShieldCheck,
  TriangleAlert,
  Users,
  Webhook,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireAdminPage } from "@/lib/auth";
import {
  getActivePlansSafe,
  getActiveReleaseSafe,
  getAdminStats,
  getRecentOrders,
  getWebhookEvents,
} from "@/lib/queries";
import { PRODUCT } from "@/lib/product";
import { formatDateTime, formatKes } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await requireAdminPage();
  const [stats, orders, events, release, plans] = await Promise.all([
    getAdminStats(),
    getRecentOrders(8),
    getWebhookEvents(8),
    getActiveReleaseSafe(),
    getActivePlansSafe(),
  ]);

  const metrics = [
    {
      label: "Verified accounts",
      value: `${stats.verifiedUsers} / ${stats.totalUsers}`,
      detail: "email confirmed",
      icon: Users,
    },
    {
      label: "Completed orders",
      value: `${stats.completedOrders} / ${stats.totalOrders}`,
      detail: `${stats.pendingOrders} pending`,
      icon: CreditCard,
    },
    {
      label: "Recorded revenue",
      value: formatKes(stats.revenueKes),
      detail: "completed orders only",
      icon: KeyRound,
    },
    {
      label: "Active licenses",
      value: String(stats.activeLicenses),
      detail: "status = ACTIVE",
      icon: ShieldCheck,
    },
    {
      label: "Audited downloads",
      value: `${stats.downloads}`,
      detail: `cap ${stats.totalDownloadsAllowed}`,
      icon: Download,
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Administrator"
        title="Release console"
        description={`Signed in as ${admin.name}. Publish installers, inspect orders, manage download links and test the payment pipeline.`}
        actions={
          <>
            <Link href="/admin/releases" className="btn-secondary btn-sm">
              <Package className="h-3.5 w-3.5" aria-hidden="true" />
              Releases
            </Link>
            <Link href="/admin/orders" className="btn-primary btn-sm">
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              Orders
            </Link>
          </>
        }
      />

      <section
        aria-label="Key metrics"
        className="grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line md:grid-cols-3 xl:grid-cols-5"
      >
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.label} className="bg-white px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
                  {metric.label}
                </p>
                <Icon className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-[19px] font-semibold leading-6 tracking-[-0.02em] text-ink">
                {metric.value}
              </p>
              <p className="mt-0.5 font-mono text-[9.5px] text-muted">
                {metric.detail}
              </p>
            </div>
          );
        })}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <section className="card min-w-0">
          <div className="card-header">
            <div>
              <h2 className="text-[13px] font-semibold text-ink">Recent orders</h2>
              <p className="font-mono text-[10px] text-muted">
                Latest checkout activity
              </p>
            </div>
            <Link href="/admin/orders" className="btn-ghost btn-sm">
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {orders.length === 0 ? (
            <div className="card-body">
              <p className="text-[12.5px] leading-6 text-muted">
                No orders yet. Purchases appear here as soon as a checkout session
                is created.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Order</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Status</th>
                    <th scope="col">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="whitespace-nowrap font-mono text-[10.5px]">
                        {order.id}
                      </td>
                      <td>
                        <p className="max-w-[16rem] truncate text-[12px] font-medium text-ink">
                          {order.user_name || "—"}
                        </p>
                        <p className="max-w-[16rem] truncate font-mono text-[10px] text-muted">
                          {order.user_email || "—"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap font-mono text-[11px]">
                        {formatKes(order.amount)}
                      </td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="whitespace-nowrap font-mono text-[10px] text-muted">
                        {formatDateTime(order.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-4">
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="text-[13px] font-semibold text-ink">
                  Active release
                </h2>
                <p className="font-mono text-[10px] text-muted">
                  Download origin &amp; checksum
                </p>
              </div>
              <Package className="h-4 w-4 text-muted" aria-hidden="true" />
            </div>
            <div className="card-body space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-ink">
                  v{release.version}
                </p>
                <span className="badge-success">active</span>
              </div>
              <p className="break-all font-mono text-[10.5px] leading-5 text-body">
                {release.filename}
              </p>
              <dl className="space-y-1.5 border-t border-line pt-2.5 font-mono text-[10px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Size</dt>
                  <dd className="text-ink">{release.file_size_label}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Max downloads</dt>
                  <dd className="text-ink">{release.max_downloads_default}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Link TTL</dt>
                  <dd className="text-ink">{release.token_ttl_hours} h</dd>
                </div>
              </dl>
              <p className="break-all rounded-sm border border-line bg-paper px-2 py-1.5 font-mono text-[9.5px] leading-4 text-muted">
                SHA-256 {release.sha256_checksum}
              </p>
              <Link href="/admin/releases" className="btn-secondary btn-sm w-full">
                Manage releases
              </Link>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="text-[13px] font-semibold text-ink">
                  Catalogue
                </h2>
                <p className="font-mono text-[10px] text-muted">
                  {plans.length} public plan{plans.length === 1 ? "" : "s"}
                </p>
              </div>
              <Boxes className="h-4 w-4 text-muted" aria-hidden="true" />
            </div>
            <div className="divide-y divide-line">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-ink">
                      {plan.name}
                    </p>
                    <p className="font-mono text-[10px] text-muted">
                      {plan.max_seats >= 999
                        ? "site license"
                        : `${plan.max_seats} seat${plan.max_seats === 1 ? "" : "s"}`}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-[11px] text-ink">
                    {formatKes(plan.price_kes)}
                  </p>
                </div>
              ))}
              <div className="px-4 py-2.5">
                <Link href="/admin/plans" className="btn-ghost btn-sm w-full">
                  Edit plans
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <section className="card min-w-0">
          <div className="card-header">
            <div>
              <h2 className="text-[13px] font-semibold text-ink">
                Webhook events
              </h2>
              <p className="font-mono text-[10px] text-muted">
                Signature-verified payment notifications
              </p>
            </div>
            <Webhook className="h-4 w-4 text-muted" aria-hidden="true" />
          </div>
          {events.length === 0 ? (
            <div className="card-body">
              <p className="text-[12.5px] leading-6 text-muted">
                No webhook events recorded. Use the{" "}
                <Link href="/admin/settings" className="link">
                  webhook simulator
                </Link>{" "}
                to fulfil a pending order in development.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Session</th>
                    <th scope="col">Signature</th>
                    <th scope="col">Processed</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id}>
                      <td className="whitespace-nowrap font-mono text-[10px]">
                        {event.event_type}
                      </td>
                      <td className="max-w-[12rem] truncate font-mono text-[10px] text-muted">
                        {event.session_id || "—"}
                      </td>
                      <td>
                        {event.signature_valid ? (
                          <span className="badge-success">valid</span>
                        ) : (
                          <span className="badge-danger">failed</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap font-mono text-[10px] text-muted">
                        {formatDateTime(event.processed_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="text-[13px] font-semibold text-ink">
                Operational checks
              </h2>
              <p className="font-mono text-[10px] text-muted">
                Before opening sales
              </p>
            </div>
            <TriangleAlert className="h-4 w-4 text-muted" aria-hidden="true" />
          </div>
          <ul className="divide-y divide-line text-[12px] leading-5">
            <li className="flex items-start gap-2 px-4 py-3">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span className="text-body">
                Confirm the upstream installer URL is private and the published
                SHA-256 matches {PRODUCT.installer}.
              </span>
            </li>
            <li className="flex items-start gap-2 px-4 py-3">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span className="text-body">
                Verify Brevo SMTP delivery, then run a test message from Settings.
              </span>
            </li>
            <li className="flex items-start gap-2 px-4 py-3">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span className="text-body">
                Register the webhook endpoint{" "}
                <code className="rounded-sm border border-line bg-paper px-1 py-0.5 font-mono text-[10.5px] text-ink">
                  /api/webhooks/whizpoint
                </code>{" "}
                in WhizPoint Checkout.
              </span>
            </li>
            <li className="flex items-start gap-2 px-4 py-3">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />
              <span className="text-body">
                Decide whether download links require an authenticated session
                before public launch.
              </span>
            </li>
          </ul>
          <div className="border-t border-line px-4 py-3">
            <Link href="/admin/settings" className="btn-secondary btn-sm w-full">
              Open system settings
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
