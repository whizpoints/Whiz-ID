import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { ensureMigrations, getDb } from "@/lib/db";
import { newId } from "@/lib/queries";
import { adminPlanSchema, zodError } from "@/lib/validation";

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

  const parsed = adminPlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  const features = (data.features || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  try {
    await ensureMigrations();
    const db = getDb();

    if (data.id) {
      const existing = await db.execute({
        sql: "SELECT id FROM plans WHERE id = ? LIMIT 1",
        args: [data.id],
      });
      if (existing.rows.length === 0) {
        return NextResponse.json({ error: "Plan not found." }, { status: 404 });
      }

      await db.execute({
        sql: `UPDATE plans SET
          slug = ?, name = ?, description = ?, price_kes = ?, max_seats = ?,
          features_json = ?, is_active = ?, sort_order = ?
          WHERE id = ?`,
        args: [
          data.slug,
          data.name,
          data.description || null,
          data.price_kes,
          data.max_seats,
          JSON.stringify(features),
          data.is_active ? 1 : 0,
          data.sort_order,
          data.id,
        ],
      });

      return NextResponse.json({ ok: true, id: data.id, updated: true });
    }

    const planId = newId("plan");
    await db.execute({
      sql: `INSERT INTO plans
        (id, slug, name, description, price_kes, currency, max_seats, features_json,
         is_active, sort_order, created_at)
        VALUES (?, ?, ?, ?, ?, 'KES', ?, ?, ?, ?, ?)`,
      args: [
        planId,
        data.slug,
        data.name,
        data.description || null,
        data.price_kes,
        data.max_seats,
        JSON.stringify(features),
        data.is_active ? 1 : 0,
        data.sort_order,
        new Date().toISOString(),
      ],
    });

    return NextResponse.json({ ok: true, id: planId, created: true }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("UNIQUE")) {
      return NextResponse.json(
        { error: "That slug is already used by another plan." },
        { status: 409 }
      );
    }
    console.error("[admin/plans]", error);
    return NextResponse.json({ error: "Could not save the plan." }, { status: 500 });
  }
}
