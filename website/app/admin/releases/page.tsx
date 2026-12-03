import { Package, ShieldCheck, UploadCloud } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminReleaseManager } from "@/components/admin/AdminReleaseManager";
import { requireAdminPage } from "@/lib/auth";
import { getAllReleases, getActiveReleaseSafe } from "@/lib/queries";
import { PRODUCT } from "@/lib/product";
import { formatBytes, formatDateTime } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function AdminReleasesPage() {
  await requireAdminPage();
  const [releases, active] = await Promise.all([
    getAllReleases(),
    getActiveReleaseSafe(),
  ]);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={`${releases.length} release record${releases.length === 1 ? "" : "s"}`}
        title="Installer releases"
        description="Publish the private download origin, checksum and token policy used for every new order and reissued link."
        actions={
          <span className="badge-success">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            v{active.version} active
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card px-4 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
            Active installer
          </p>
          <p className="mt-1 break-all font-mono text-[11px] leading-5 text-ink">
            {active.filename}
          </p>
        </div>
        <div className="card px-4 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
            Size
          </p>
          <p className="mt-1 font-mono text-[13px] text-ink">
            {active.file_size_label}
          </p>
          <p className="font-mono text-[9.5px] text-muted">
            {formatBytes(active.file_size_bytes)}
          </p>
        </div>
        <div className="card px-4 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
            Published
          </p>
          <p className="mt-1 text-[12px] text-ink">
            {formatDateTime(active.created_at)}
          </p>
          <p className="font-mono text-[9.5px] text-muted">
            {active.max_downloads_default} downloads · {active.token_ttl_hours} h
            TTL
          </p>
        </div>
      </div>

      <div className="callout-info">
        <p className="flex items-center gap-2 text-[12px] font-semibold text-ink">
          <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
          The private upstream URL never reaches the browser
        </p>
        <p className="mt-1 text-[12px] leading-5">
          Download links resolve to{" "}
          <code className="rounded-sm border border-line bg-white px-1 py-0.5 font-mono text-[10.5px]">
            /api/download/&lt;token&gt;
          </code>
          , which validates the signed token, enforces the cap and expiry, then
          streams bytes from the origin above. Verify the installer before
          publishing: {PRODUCT.installer} is {PRODUCT.installerSizeLabel}.
        </p>
      </div>

      <AdminReleaseManager releases={releases} />

      <div className="flex items-start gap-2 rounded border border-line bg-paper px-4 py-3">
        <Package className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        <p className="text-[11.5px] leading-5 text-muted">
          Setting a release to latest clears the latest flag on every other
          record. Existing signed links keep pointing at the release they were
          issued against; only newly created tokens use the active release.
        </p>
      </div>
    </div>
  );
}
