"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save } from "lucide-react";
import type { ReleaseRow } from "@/lib/types";

function ReleaseForm({ release }: { release?: ReleaseRow }) {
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
      const response = await fetch("/api/admin/releases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: release?.id || undefined,
          version: form.get("version"),
          filename: form.get("filename"),
          download_source_url: form.get("download_source_url"),
          sha256_checksum: form.get("sha256_checksum"),
          file_size_bytes: form.get("file_size_bytes"),
          file_size_label: form.get("file_size_label"),
          release_notes: form.get("release_notes"),
          max_downloads_default: form.get("max_downloads_default"),
          token_ttl_hours: form.get("token_ttl_hours"),
          is_active: form.get("is_active") === "on",
          is_latest: form.get("is_latest") === "on",
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || "Could not save the release.");
        return;
      }
      setOk(release ? "Release updated." : "Release created.");
      router.refresh();
      if (!release) event.currentTarget.reset();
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
          <label className="label">Version</label>
          <input
            name="version"
            defaultValue={release?.version || "1.4.7"}
            required
            className="field"
          />
        </div>
        <div>
          <label className="label">Installer filename</label>
          <input
            name="filename"
            defaultValue={release?.filename || "WhizPoint-ID-Setup-1.4.7.exe"}
            required
            className="field-mono"
          />
        </div>
      </div>

      <div>
        <label className="label">Private upstream URL</label>
        <input
          name="download_source_url"
          type="url"
          defaultValue={release?.download_source_url || ""}
          required
          placeholder="https://r2.whizpoint.app/private/whizpoint-id/..."
          className="field-mono"
        />
        <p className="hint">
          Never exposed to the browser. The download route streams from this
          origin after token validation.
        </p>
      </div>

      <div>
        <label className="label">SHA-256 checksum</label>
        <input
          name="sha256_checksum"
          defaultValue={release?.sha256_checksum || ""}
          required
          pattern="[A-Fa-f0-9]{64}"
          className="field-mono uppercase"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Size (bytes)</label>
          <input
            name="file_size_bytes"
            type="number"
            min={1}
            defaultValue={release?.file_size_bytes || 104456014}
            required
            className="field-mono"
          />
        </div>
        <div>
          <label className="label">Size label</label>
          <input
            name="file_size_label"
            defaultValue={release?.file_size_label || "99.62 MB"}
            required
            className="field"
          />
        </div>
        <div>
          <label className="label">Max downloads</label>
          <input
            name="max_downloads_default"
            type="number"
            min={1}
            max={50}
            defaultValue={release?.max_downloads_default ?? 5}
            required
            className="field-mono"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Link TTL (hours)</label>
          <input
            name="token_ttl_hours"
            type="number"
            min={1}
            max={720}
            defaultValue={release?.token_ttl_hours ?? 72}
            required
            className="field-mono"
          />
        </div>
        <label className="flex items-end gap-2 pb-2 text-[12px] text-body">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked={release ? Boolean(release.is_active) : true}
            className="h-4 w-4 rounded-sm border-line-strong text-accent"
          />
          Active for new tokens
        </label>
        <label className="flex items-end gap-2 pb-2 text-[12px] text-body">
          <input
            type="checkbox"
            name="is_latest"
            defaultChecked={release ? Boolean(release.is_latest) : true}
            className="h-4 w-4 rounded-sm border-line-strong text-accent"
          />
          Mark as latest
        </label>
      </div>

      <div>
        <label className="label">Release notes</label>
        <textarea
          name="release_notes"
          rows={5}
          defaultValue={release?.release_notes || ""}
          className="field-mono resize-y text-[12px]"
        />
      </div>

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
        ) : release ? (
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {release ? "Save release" : "Create release"}
      </button>
    </form>
  );
}

export function AdminReleaseManager({ releases }: { releases: ReleaseRow[] }) {
  return (
    <div className="space-y-3">
      <details className="card" open={releases.length === 0}>
        <summary className="card-header cursor-pointer list-none text-[13px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
          Publish a new release
          <Plus className="h-4 w-4 text-muted" aria-hidden="true" />
        </summary>
        <div className="card-body">
          <ReleaseForm />
        </div>
      </details>

      {releases.map((release) => (
        <details key={release.id} className="card">
          <summary className="card-header cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-ink">
                  v{release.version}
                </span>
                {release.is_active ? (
                  <span className="badge-success">active</span>
                ) : (
                  <span className="badge-neutral">inactive</span>
                )}
                {release.is_latest ? (
                  <span className="badge-info">latest</span>
                ) : null}
              </span>
              <span className="mt-0.5 block truncate font-mono text-[10px] text-muted">
                {release.id} Â· {release.filename}
              </span>
            </span>
            <span className="shrink-0 font-mono text-[10px] text-muted">
              edit
            </span>
          </summary>
          <div className="card-body">
            <ReleaseForm release={release} />
          </div>
        </details>
      ))}
    </div>
  );
}
