import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  createDownloadToken,
  resetDownloadCount,
  revokeDownloadToken,
} from "@/lib/downloadTokens";
import { sendReissuedLinkEmail } from "@/lib/email";
import { getLicenseForOrder, setLicenseStatusForOrder } from "@/lib/license";
import {
  getActiveRelease,
  getLatestTokenForOrder,
  getOrderById,
  getOrderDownloadUsage,
  getTokensForOrder,
} from "@/lib/queries";
import { adminOrderActionSchema, zodError } from "@/lib/validation";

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

  const parsed = adminOrderActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  const { order_id, token_id, action } = parsed.data;

  try {
    const order = await getOrderById(order_id);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (action === "revoke_license" || action === "restore_license") {
      const status = action === "revoke_license" ? "REVOKED" : "ACTIVE";
      const updated = await setLicenseStatusForOrder(order.id, status);
      if (!updated) {
        return NextResponse.json(
          { error: "This order has no license to update." },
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

    if (action === "reissue") {
      if (order.status !== "COMPLETED") {
        return NextResponse.json(
          { error: "Only completed orders can receive a download link." },
          { status: 409 }
        );
      }
      const license = await getLicenseForOrder(order.id);
      if (!license || String(license.status).toUpperCase() !== "ACTIVE") {
        return NextResponse.json(
          {
            error:
              "The license for this order is revoked. Restore the license before reissuing a link.",
          },
          { status: 409 }
        );
      }
      const release = await getActiveRelease();
      if (!release) {
        return NextResponse.json(
          { error: "No active release is published." },
          { status: 503 }
        );
      }

      const allowance = release.max_downloads_default;
      const used = await getOrderDownloadUsage(order.id);
      if (used >= allowance) {
        return NextResponse.json(
          {
            error: `This order has used all ${allowance} installer downloads. Reset a link counter first if you intend to grant more.`,
          },
          { status: 410 }
        );
      }

      const existing = await getTokensForOrder(order.id);
      await Promise.all(
        existing
          .filter((token) => !token.is_revoked)
          .map((token) => revokeDownloadToken(token.id))
      );

      const created = await createDownloadToken({
        userId: order.user_id,
        orderId: order.id,
        release,
        maxDownloads: allowance,
        initialDownloadCount: used,
      });
      const remaining = Math.max(0, allowance - used);

      let emailSent = false;
      if (order.user_email) {
        const mail = await sendReissuedLinkEmail({
          to: order.user_email,
          name: order.user_name || "Customer",
          orderId: order.id,
          downloadUrl: created.url,
          expiresAt: created.expiresAt,
          maxDownloads: remaining,
        });
        emailSent = mail.ok && !mail.skipped;
      }

      return NextResponse.json({
        ok: true,
        message: `Fresh link issued${emailSent ? " and emailed" : ""}.`,
        download_url: created.url,
        token_id: created.id,
        downloads_used: used,
        max_downloads: remaining,
      });
    }

    let targetTokenId = token_id;
    if (!targetTokenId) {
      const latest = await getLatestTokenForOrder(order.id);
      targetTokenId = latest?.id;
    }
    if (!targetTokenId) {
      return NextResponse.json(
        { error: "This order has no download token yet. Use Reissue." },
        { status: 409 }
      );
    }

    if (action === "revoke") {
      await revokeDownloadToken(targetTokenId);
      return NextResponse.json({ ok: true, message: "Download link revoked." });
    }

    if (action === "reset") {
      await resetDownloadCount(targetTokenId);
      return NextResponse.json({
        ok: true,
        message: "Download counter reset and token re-enabled.",
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("[admin/orders]", error);
    return NextResponse.json({ error: "Could not apply the action." }, { status: 500 });
  }
}
