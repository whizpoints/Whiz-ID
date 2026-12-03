import Link from "next/link";
import { Search, UserPlus, Users } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminUserActions } from "@/components/admin/AdminUserActions";
import { requireAdminPage } from "@/lib/auth";
import { getActivePlansSafe, getAdminUsers } from "@/lib/queries";
import { formatDate } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const admin = await requireAdminPage();
  const query = (searchParams.q || "").trim();

  const [users, plans] = await Promise.all([
    getAdminUsers(query),
    getActivePlansSafe(),
  ]);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={`${users.length} account${users.length === 1 ? "" : "s"}`}
        title="Users & licenses"
        description="Verify email addresses, suspend accounts and grant a manual license without a payment record."
        actions={
          <Link href="/admin/orders" className="btn-secondary btn-sm">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            View orders
          </Link>
        }
      />

      <form
        method="GET"
        className="flex flex-wrap items-end gap-2 rounded border border-line bg-white px-3 py-3"
      >
        <div className="min-w-[14rem] flex-1">
          <label htmlFor="user-search" className="label">
            Search accounts
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted"
              aria-hidden="true"
            />
            <input
              id="user-search"
              name="q"
              defaultValue={query}
              placeholder="Name, email, phone or organization"
              className="field pl-8"
            />
          </div>
        </div>
        <button type="submit" className="btn-secondary">
          Search
        </button>
        {query && (
          <Link href="/admin/users" className="btn-ghost">
            Clear
          </Link>
        )}
      </form>

      <section className="card min-w-0">
        <div className="card-header">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">Accounts</h2>
            <p className="font-mono text-[10px] text-muted">
              Limit 250 · newest first
            </p>
          </div>
          <UserPlus className="h-4 w-4 text-muted" aria-hidden="true" />
        </div>

        {users.length === 0 ? (
          <div className="card-body">
            <p className="text-[12.5px] leading-6 text-muted">
              No accounts match this search.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[960px]">
              <thead>
                <tr>
                  <th scope="col">Account</th>
                  <th scope="col">Organization</th>
                  <th scope="col">Role</th>
                  <th scope="col">Email</th>
                  <th scope="col">State</th>
                  <th scope="col">Created</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf = user.id === admin.id;
                  return (
                    <tr key={user.id}>
                      <td>
                        <p className="max-w-[15rem] truncate text-[12px] font-medium text-ink">
                          {user.name}
                          {isSelf && (
                            <span className="ml-1.5 font-mono text-[9px] text-muted">
                              you
                            </span>
                          )}
                        </p>
                        <p className="max-w-[15rem] truncate font-mono text-[10px] text-muted">
                          {user.email}
                        </p>
                      </td>
                      <td>
                        <p className="max-w-[13rem] truncate text-[11.5px] text-body">
                          {user.organization_name || "—"}
                        </p>
                        <p className="font-mono text-[10px] text-muted">
                          {user.phone || "no phone"}
                        </p>
                      </td>
                      <td>
                        <span
                          className={
                            user.role === "ADMIN"
                              ? "badge-info"
                              : "badge-neutral"
                          }
                        >
                          {user.role}
                        </span>
                      </td>
                      <td>
                        {user.email_verified ? (
                          <span className="badge-success">verified</span>
                        ) : (
                          <span className="badge-warn">unverified</span>
                        )}
                      </td>
                      <td>
                        {user.is_suspended ? (
                          <span className="badge-danger">suspended</span>
                        ) : (
                          <span className="badge-neutral">active</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap font-mono text-[10px] text-muted">
                        {formatDate(user.created_at)}
                      </td>
                      <td>
                        <AdminUserActions
                          userId={user.id}
                          verified={Boolean(user.email_verified)}
                          suspended={Boolean(user.is_suspended)}
                          licenseStatus={user.license_status || null}
                          plans={plans}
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

      <div className="callout">
        <p className="text-[12px] font-semibold text-ink">
          Manual grants are zero-value orders
        </p>
        <p className="mt-1 text-[12px] leading-5">
          Granting a license creates a completed order with method{" "}
          <code className="rounded-sm border border-line bg-white px-1 py-0.5 font-mono text-[10.5px]">
            manual
          </code>{" "}
          and reference{" "}
          <code className="rounded-sm border border-line bg-white px-1 py-0.5 font-mono text-[10.5px]">
            ADMIN-GRANT-…
          </code>
          . The license key is active immediately. It does not issue a download
          link until the order is reissued from the Orders page.
        </p>
      </div>
    </div>
  );
}
