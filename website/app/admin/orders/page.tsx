import Link from "next/link";
import { CreditCard, Search } from "lucide-react";
import { AdminOrderActions } from "@/components/admin/AdminOrderActions";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireAdminPage } from "@/lib/auth";
import {
  getAdminOrders,
  getRecentDownloadTokens,
} from "@/lib/queries";
import type { DownloadTokenRow } from "@/lib/types";
import { formatDateTime, formatKes } from "@/lib/validation";

export const dynamic = "force-dynamic";

function tokenStateOf(
  token?: DownloadTokenRow,
  licenseStatus?: string | null
) {
  if (licenseStatus && licenseStatus.toUpperCase() !== "ACTIVE") {
    return "license_revoked" as const;
  }
  if (!token) return "none" as const;
  if (token.is_revoked) return "revoked" as const;
  if (new Date(token.expires_at).getTime() <= Date.now()) return "expired" as const;
  if (token.download_count >= token.max_downloads) return "exhausted" as const;
  return "ok" as const;
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: { q?: string; status?: string };
}) {
  await requireAdminPage();

  const [orders, tokens] = await Promise.all([
    getAdminOrders(300),
    getRecentDownloadTokens(500),
  ]);

  const latestToken = new Map<string, DownloadTokenRow>();
  for (const token of tokens) {
    if (!latestToken.has(token.order_id)) latestToken.set(token.order_id, token);
  }

  const query = (searchParams.q || "").trim().toLowerCase();
  const status = (searchParams.status || "").toUpperCase();

  const filtered = orders.filter((order) => {
    if (status && order.status !== status) return false;
    if (!query) return true;
    return [
      order.id,
      order.user_name,
      order.user_email,
      order.plan_name,
      order.reference_number,
      order.checkout_session_id,
    ]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(query));
  });

  const statuses = ["", "PENDING", "COMPLETED", "FAILED", "CANCELLED", "REFUNDED"];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={`${orders.length} orders`}
        title="Orders & payments"
        description="Checkout sessions, fulfilment state and the unique download link attached to each completed order."
        actions={
          <Link href="/admin/settings" className="btn-secondary btn-sm">
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            Payment settings
          </Link>
        }
      />

      <form
        method="GET"
        className="flex flex-wrap items-end gap-2 rounded border border-line bg-white px-3 py-3"
      >
        <div className="min-w-[12rem] flex-1">
          <label htmlFor="order-search" className="label">
            Search
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted"
              aria-hidden="true"
            />
            <input
              id="order-search"
              name="q"
              defaultValue={searchParams.q || ""}
              placeholder="Order, email, session, reference"
              className="field pl-8"
            />
          </div>
        </div>
        <div>
          <label htmlFor="order-status" className="label">
            Status
          </label>
          <select
            id="order-status"
            name="status"
            defaultValue={status}
            className="field w-auto"
          >
            {statuses.map((value) => (
              <option key={value || "all"} value={value}>
                {value || "All statuses"}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-secondary">
          Apply
        </button>
        {(query || status) && (
          <Link href="/admin/orders" className="btn-ghost">
            Clear
          </Link>
        )}
      </form>

      <section className="card min-w-0">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">
              {filtered.length} matching order{filtered.length === 1 ? "" : "s"}
            </h2>
            <p className="font-mono text-[10px] text-muted">
              Newest first · limit 300
            </p>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="card-body">
            <p className="text-[12.5px] leading-6 text-muted">
              No orders match this filter. Clear the search to see all recorded
              checkouts.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[980px]">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Plan</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Status</th>
                  <th scope="col">Payment</th>
                  <th scope="col">Download link</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => {
                  const token = latestToken.get(order.id);
                  const state = tokenStateOf(token, order.license_status);
                  return (
                    <tr key={order.id}>
                      <td>
                        <p className="font-mono text-[10.5px] text-ink">
                          {order.id}
                        </p>
                        <p className="font-mono text-[9.5px] text-muted">
                          {formatDateTime(order.created_at)}
                        </p>
                        {order.checkout_session_id && (
                          <p className="max-w-[13rem] truncate font-mono text-[9px] text-muted">
                            {order.checkout_session_id}
                          </p>
                        )}
                      </td>
                      <td>
                        <p className="max-w-[15rem] truncate text-[12px] font-medium text-ink">
                          {order.user_name || "—"}
                        </p>
                        <p className="max-w-[15rem] truncate font-mono text-[10px] text-muted">
                          {order.user_email || "—"}
                        </p>
                        {order.organization_name && (
                          <p className="max-w-[15rem] truncate text-[10px] text-muted">
                            {order.organization_name}
                          </p>
                        )}
                      </td>
                      <td>
                        <p className="text-[11.5px] text-body">{order.plan_name}</p>
                        {order.license_key && (
                          <div className="space-y-0.5">
                            <p className="whitespace-nowrap font-mono text-[9.5px] text-muted">
                              {order.license_key}
                            </p>
                            {order.license_status && (
                              <StatusBadge status={order.license_status} />
                            )}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap font-mono text-[11px]">
                        {formatKes(order.amount)}
                      </td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td>
                        <p className="text-[11px] capitalize text-body">
                          {order.payment_method || "—"}
                        </p>
                        <p className="max-w-[11rem] truncate font-mono text-[9.5px] text-muted">
                          {order.reference_number || "no reference"}
                        </p>
                        {order.paid_at && (
                          <p className="font-mono text-[9px] text-muted">
                            {formatDateTime(order.paid_at)}
                          </p>
                        )}
                      </td>
                      <td>
                        {token ? (
                          <div className="space-y-0.5">
                            <StatusBadge status={state} />
                            <p className="whitespace-nowrap font-mono text-[9.5px] text-muted">
                              {token.download_count}/{token.max_downloads} used
                            </p>
                            <p className="whitespace-nowrap font-mono text-[9px] text-muted">
                              exp {formatDateTime(token.expires_at)}
                            </p>
                          </div>
                        ) : (
                          <span className="badge-neutral">none</span>
                        )}
                      </td>
                      <td>
                        <AdminOrderActions
                          orderId={order.id}
                          tokenId={token?.id || null}
                          tokenState={state}
                          licenseStatus={order.license_status || null}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="callout-warn">
        <p className="text-[12px] font-semibold text-ink">
          Reissue replaces the active link
        </p>
        <p className="mt-1 text-[12px] leading-5">
          Reissuing revokes every non-revoked token for the order, creates a fresh
          signed link, and emails it to the purchasing account when SMTP is
          configured. Reset re-enables an exhausted or revoked token without
          changing the URL. Use the signed webhook in production; the simulator
          intentionally skips amount verification.
        </p>
      </div>
    </div>
  );
}
