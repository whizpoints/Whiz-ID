import { NextResponse } from "next/server";
import {
  generateLicenseKey,
  generateId,
  requireAdminApi,
} from "@/lib/auth";
import { ensureMigrations, getDb } from "@/lib/db";
import { setLicenseStatusForUser } from "@/lib/license";
import { getPlanById, getUserById, newId } from "@/lib/queries";
import { adminUserActionSchema, zodError } from "@/lib/validation";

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

  const parsed = adminUserActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  const { user_id, action } = parsed.data;

  try {
    await ensureMigrations();
    const db = getDb();
    const user = await getUserById(user_id);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const now = new Date().toISOString();

    switch (action) {
      case "verify":
      case "unverify": {
        const verified = action === "verify" ? 1 : 0;
        await db.execute({
          sql: "UPDATE users SET email_verified = ?, updated_at = ? WHERE id = ?",
          args: [verified, now, user.id],
        });
        if (verified) {
          await db.execute({
            sql: `UPDATE email_verification_tokens SET used_at = ?
                  WHERE user_id = ? AND type = 'VERIFY_EMAIL' AND used_at IS NULL`,
            args: [now, user.id],
          });
        }
        return NextResponse.json({
          ok: true,
          message: verified ? "Email marked verified." : "Email marked unverified.",
        });
      }

      case "suspend":
      case "unsuspend": {
        if (action === "suspend" && user.id === admin.id) {
          return NextResponse.json(
            { error: "You cannot suspend your own administrator account." },
            { status: 400 }
          );
        }
        await db.execute({
          sql: "UPDATE users SET is_suspended = ?, updated_at = ? WHERE id = ?",
          args: [action === "suspend" ? 1 : 0, now, user.id],
        });
        return NextResponse.json({
          ok: true,
          message: action === "suspend" ? "Account suspended." : "Account restored.",
        });
      }

      case "revoke_license":
      case "restore_license": {
        const status = action === "revoke_license" ? "REVOKED" : "ACTIVE";
        const updated = await setLicenseStatusForUser(user.id, status);
        if (updated === 0) {
          return NextResponse.json(
            { error: "This account has no license to update." },
            { status: 404 }
          );
        }
        return NextResponse.json({
          ok: true,
          message:
            status === "REVOKED"
              ? "License revoked. Active PCs and download links were disabled."
              : "License restored. The customer can activate again; issue a fresh download link if they need the installer.",
        });
      }

      case "grant_license": {
        if (!parsed.data.plan_id) {
          return NextResponse.json({ error: "Choose a plan to grant." }, { status: 400 });
        }
        const plan = await getPlanById(parsed.data.plan_id);
        if (!plan) {
          return NextResponse.json({ error: "Plan not found." }, { status: 404 });
        }

        const orderId = newId("ord");
        const licenseId = generateId("lic");
        const licenseKey = generateLicenseKey();

        await db.execute({
          sql: `INSERT INTO orders
            (id, user_id, plan_id, amount, currency, status, payment_method,
             reference_number, paid_at, metadata_json, created_at)
            VALUES (?, ?, ?, 0, 'KES', 'COMPLETED', 'manual', ?, ?, ?, ?)`,
          args: [
            orderId,
            user.id,
            plan.id,
            `ADMIN-GRANT-${licenseKey}`,
            now,
            JSON.stringify({ grantedBy: admin.id, plan: plan.slug }),
            now,
          ],
        });

        await db.execute({
          sql: `INSERT INTO licenses
            (id, user_id, order_id, plan_id, license_key, max_seats, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`,
          args: [
            licenseId,
            user.id,
            orderId,
            plan.id,
            licenseKey,
            plan.max_seats,
            now,
          ],
        });

        return NextResponse.json({
          ok: true,
          message: `License ${licenseKey} granted on ${plan.name}.`,
          order_id: orderId,
          license_key: licenseKey,
        });
      }

      default:
        return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
    }
  } catch (error) {
    console.error("[admin/users]", error);
    return NextResponse.json({ error: "Could not apply the action." }, { status: 500 });
  }
}
