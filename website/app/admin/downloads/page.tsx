import Link from "next/link";
import { Download, History, ShieldAlert } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireAdminPage } from "@/lib/auth";
import {
  getAdminDownloadTokens,
  getRecentDownloadLogs,
} from "@/lib/queries";
import type { DownloadTokenRow } from "@/lib/types";
import { formatDateTime } from "@/lib/validation";

export const dynamic = "force-dynamic";

function stateOf(token: DownloadTokenRow): string {
  if (token.is_revoked) return "REVOKED";
  if (new Date(token.expires_at).getTime() <= Date.now()) return "EXPIRED";
  if (token.download_count >= token.max_downloads) return "EXHAUSTED";
  return "ACTIVE";
}

export default async function AdminDownloadsPage() {
  await requireAdminPage();
  const [tokens, logs] = await Promise.all([
    getAdminDownloadTokens(200),
    getRecentDownloadLogs(100),
  ]);

  const totalUsed = tokens.reduce((sum, token) => sum + token.download_count, 0);
  const totalCap = tokens.reduce((sum, token) => sum + token.max_downloads, 0);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={`${tokens.length} signed token${tokens.length === 1 ? "" : "s"}`}
        title="Download audit"
        description="Every unique link is capped, expiring and bound to one account and order. Each request is logged with its source address and user agent."
        actions={
          <Link href="/admin/orders" className="btn-secondary btn-sm">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Reissue from orders
          </Link>
        }
      />

      <div className="grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-3">
        <div className="bg-white px-4 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
            Downloads used
          </p>
          <p className="mt-1 text-[18px] font-semibold text-ink">{totalUsed}</p>
          <p className="font-mono text-[9.5px] text-muted">
            across issued tokens
          </p>
        </div>
        <div className="bg-white px-4 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
            Total cap
          </p>
          <p className="mt-1 text-[18px] font-semibold text-ink">{totalCap}</p>
          <p className="font-mono text-[9.5px] text-muted">
            maximum allowed slots
          </p>
        </div>
        <div className="bg-white px-4 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
            Audited requests
          </p>
          <p className="mt-1 text-[18px] font-semibold text-ink">{logs.length}</p>
          <p className="font-mono text-[9.5px] text-muted">latest 100 events</p>
        </div>
      </div>

      <section className="card min-w-0">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">Issued links</h2>
            <p className="font-mono text-[10px] text-muted">
              Newest first · limit 200
            </p>
          </div>
          <Download className="h-4 w-4 text-muted" aria-hidden="true" />
        </div>

        {tokens.length === 0 ? (
          <div className="card-body">
            <p className="text-[12.5px] leading-6 text-muted">
              No download tokens have been issued yet. A token is created when a
              pending order is fulfilled or reissued.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[1040px]">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">Account</th>
                  <th scope="col">Order / plan</th>
                  <th scope="col">Release</th>
                  <th scope="col">Usage</th>
                  <th scope="col">Expires</th>
                  <th scope="col">State</th>
                </tr>
              </thead>
              <tbody>
                {tokens.map((token) => (
                  <tr key={token.id}>
                    <td>
                      <p className="font-mono text-[10px] text-ink">
                        {token.id}
                      </p>
                      <p className="max-w-[11rem] truncate font-mono text-[9px] text-muted">
                        {token.token.slice(0, 24)}…
                      </p>
                    </td>
                    <td>
                      <p className="max-w-[14rem] truncate text-[11.5px] font-medium text-ink">
                        {token.user_name}
                      </p>
                      <p className="max-w-[14rem] truncate font-mono text-[9.5px] text-muted">
                        {token.user_email}
                      </p>
                    </td>
                    <td>
                      <p className="font-mono text-[10px] text-ink">
                        {token.order_id}
                      </p>
                      <p className="text-[10.5px] text-muted">
                        {token.order_plan_name}
                      </p>
                    </td>
                    <td>
                      <p className="font-mono text-[10.5px] text-ink">
                        v{token.release_version}
                      </p>
                      <p className="max-w-[12rem] truncate font-mono text-[9px] text-muted">
                        {token.release_filename}
                      </p>
                    </td>
                    <td>
                      <p className="font-mono text-[11px] text-ink">
                        {token.download_count}/{token.max_downloads}
                      </p>
                      <div className="mt-1 h-1 w-20 overflow-hidden rounded-sm bg-paper-deep">
                        <div
                          className="h-full bg-accent"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (token.download_count / token.max_downloads) * 100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                      <p className="mt-1 font-mono text-[9px] text-muted">
                        last {formatDateTime(token.last_downloaded_at)}
                      </p>
                    </td>
                    <td className="whitespace-nowrap font-mono text-[10px] text-muted">
                      {formatDateTime(token.expires_at)}
                    </td>
                    <td>
                      <StatusBadge status={stateOf(token)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card min-w-0">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">
              Request log
            </h2>
            <p className="font-mono text-[10px] text-muted">
              One row per completed download request
            </p>
          </div>
          <History className="h-4 w-4 text-muted" aria-hidden="true" />
        </div>

        {logs.length === 0 ? (
          <div className="card-body">
            <p className="text-[12.5px] leading-6 text-muted">
              No download requests have been recorded.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[820px]">
              <thead>
                <tr>
                  <th scope="col">Requested</th>
                  <th scope="col">Token</th>
                  <th scope="col">IP</th>
                  <th scope="col">User agent</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap font-mono text-[10px] text-muted">
                      {formatDateTime(log.downloaded_at)}
                    </td>
                    <td className="font-mono text-[10px] text-ink">
                      {log.download_token_id}
                    </td>
                    <td className="whitespace-nowrap font-mono text-[10px] text-body">
                      {log.ip_address || "—"}
                    </td>
                    <td className="max-w-[28rem] truncate text-[10.5px] text-muted">
                      {log.user_agent || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="flex items-start gap-2 rounded border border-[#fde68a] bg-[#fffbeb] px-4 py-3">
        <ShieldAlert
          className="mt-0.5 h-4 w-4 shrink-0 text-warn"
          aria-hidden="true"
        />
        <p className="text-[11.5px] leading-5 text-body">
          A range continuation request does not consume another slot, but the
          initial request does. If the upstream origin fails after a slot is
          consumed, the counter is rolled back automatically.
        </p>
      </div>
    </div>
  );
}
