import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  createDownloadToken,
  downloadUrlForToken,
  revokeDownloadToken,
} from "@/lib/downloadTokens";
import { sendReissuedLinkEmail } from "@/lib/email";
import { getLicenseForOrder } from "@/lib/license";
import {
  countRegeneratedTokensLastHour,
  getActiveRelease,
  getOrderDownloadUsage,
  getOrderForUser,
  getTokensForOrder,
} from "@/lib/queries";
import { rateLimit } from "@/lib/rateLimit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const limit = rateLimit(`regenerate:${user.id}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many link requests. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body: { order_id?: string };
  try {
    body = (await request.json()) as { order_id?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body.order_id) {
    return NextResponse.json({ error: "order_id is required." }, { status: 400 });
  }

  try {
    const order = await getOrderForUser(body.order_id, user.id);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (order.status !== "COMPLETED") {
      return NextResponse.json(
        { error: "Only completed orders can issue download links." },
        { status: 409 }
      );
    }

    const license = await getLicenseForOrder(order.id);
    if (!license || String(license.status).toUpperCase() !== "ACTIVE") {
      return NextResponse.json(
        {
          error:
            "The license for this order is revoked. Contact id@whizpoint.app to restore it.",
        },
        { status: 403 }
      );
    }

    const recent = await countRegeneratedTokensLastHour(order.id);
    if (recent >= 5) {
      return NextResponse.json(
        {
          error:
            "This order reached its hourly link limit. Contact id@whizpoint.app if you need help.",
        },
        { status: 429 }
      );
    }

    const release = await getActiveRelease();
    if (!release) {
      return NextResponse.json(
        { error: "No active installer release is published. Contact support." },
        { status: 503 }
      );
    }

    const allowance = release.max_downloads_default;
    const used = await getOrderDownloadUsage(order.id);
    if (used >= allowance) {
      return NextResponse.json(
        {
          error: `This order has used all ${allowance} installer downloads. Contact id@whizpoint.app for help.`,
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
      userId: user.id,
      orderId: order.id,
      release,
      maxDownloads: allowance,
      initialDownloadCount: used,
    });
    const remaining = Math.max(0, allowance - used);

    const mail = await sendReissuedLinkEmail({
      to: user.email,
      name: user.name,
      orderId: order.id,
      downloadUrl: created.url,
      expiresAt: created.expiresAt,
      maxDownloads: remaining,
    });

    return NextResponse.json({
      ok: true,
      download_url: created.url,
      expires_at: created.expiresAt,
      max_downloads: remaining,
      max_downloads_total: allowance,
      downloads_used: used,
      email_sent: mail.ok && !mail.skipped,
    });
  } catch (error) {
    console.error("[regenerate-link]", error);
    return NextResponse.json(
      { error: "Could not issue a new link. Try again shortly." },
      { status: 500 }
    );
  }
}
