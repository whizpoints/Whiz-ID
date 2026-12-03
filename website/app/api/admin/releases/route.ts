import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { ensureMigrations, getDb } from "@/lib/db";
import { newId } from "@/lib/queries";
import { adminReleaseSchema, zodError } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await requireAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = adminReleaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;

  try {
    await ensureMigrations();
    const db = getDb();
    const now = new Date().toISOString();
    const isActive = data.is_active ? 1 : 0;
    const isLatest = data.is_latest ? 1 : 0;

    if (isLatest) {
      await db.execute({
        sql: "UPDATE releases SET is_latest = 0, updated_at = ?",
        args: [now],
      });
    }

    if (data.id) {
      const existing = await db.execute({
        sql: "SELECT id FROM releases WHERE id = ? LIMIT 1",
        args: [data.id],
      });
      if (existing.rows.length === 0) {
        return NextResponse.json({ error: "Release not found." }, { status: 404 });
      }

      await db.execute({
        sql: `UPDATE releases SET
          version = ?, filename = ?, download_source_url = ?, sha256_checksum = ?,
          file_size_bytes = ?, file_size_label = ?, release_notes = ?,
          is_active = ?, is_latest = ?, max_downloads_default = ?, token_ttl_hours = ?,
          updated_at = ?
          WHERE id = ?`,
        args: [
          data.version,
          data.filename,
          data.download_source_url,
          data.sha256_checksum.toUpperCase(),
          data.file_size_bytes,
          data.file_size_label,
          data.release_notes || null,
          isActive,
          isLatest,
          data.max_downloads_default,
          data.token_ttl_hours,
          now,
          data.id,
        ],
      });

      return NextResponse.json({ ok: true, id: data.id, updated: true });
    }

    const releaseId = newId("rel");
    await db.execute({
      sql: `INSERT INTO releases
        (id, version, filename, download_source_url, sha256_checksum, file_size_bytes,
         file_size_label, release_notes, is_active, is_latest, max_downloads_default,
         token_ttl_hours, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        releaseId,
        data.version,
        data.filename,
        data.download_source_url,
        data.sha256_checksum.toUpperCase(),
        data.file_size_bytes,
        data.file_size_label,
        data.release_notes || null,
        isActive,
        isLatest,
        data.max_downloads_default,
        data.token_ttl_hours,
        now,
        now,
      ],
    });

    return NextResponse.json({ ok: true, id: releaseId, created: true }, { status: 201 });
  } catch (error) {
    console.error("[admin/releases]", error);
    return NextResponse.json({ error: "Could not save the release." }, { status: 500 });
  }
}
