import { NextResponse } from "next/server";
import { generateId, requireAdminApi } from "@/lib/auth";
import { checkoutConfiguration, testCheckoutConnection } from "@/lib/checkout";
import { dbHealth, ensureMigrations, getDb, setSetting } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { fulfillOrder } from "@/lib/fulfillment";
import { getOrderById, getOrderBySession } from "@/lib/queries";
import { PRODUCT } from "@/lib/product";
import { adminSettingsSchema, zodError } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SimulatedPayload {
  event?: string;
  type?: string;
  data?: {
    sessionId?: string;
    session_id?: string;
    paymentMethod?: string;
    payment_method?: string;
    referenceNumber?: string;
    reference_number?: string;
    metadata?: Record<string, unknown>;
  };
  metadata?: Record<string, unknown>;
}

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

  const parsed = adminSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  try {
    await ensureMigrations();

    switch (parsed.data.action) {
      case "db-check": {
        const health = await dbHealth();
        if (!health.ok) {
          return NextResponse.json(
            { error: `Database check failed after ${health.latencyMs} ms: ${health.error}` },
            { status: 503 }
          );
        }
        return NextResponse.json({
          ok: true,
          message: `Database reachable in ${health.latencyMs} ms.`,
        });
      }

      case "test-email": {
        const to = parsed.data.to || admin.email;
        const mail = await sendMail({
          to,
          subject: "WhizPoint ID — SMTP test message",
          html: `<p>This is a transactional email test from the WhizPoint ID release console.</p>
            <p>Requested by: ${admin.email}<br/>Environment: ${process.env.NODE_ENV || "development"}</p>
            <p>If the production receipt is not delivered, verify the Brevo SMTP key, sender domain and spam configuration.</p>`,
          text: `WhizPoint ID SMTP test requested by ${admin.email}.`,
        });
        if (!mail.ok) {
          return NextResponse.json(
            { error: `SMTP failed: ${mail.error || "unknown error"}` },
            { status: 502 }
          );
        }
        return NextResponse.json({
          ok: true,
          message: mail.skipped
            ? "SMTP is not configured; the test was skipped. Configure Brevo SMTP to send real mail."
            : `Test email dispatched to ${to}.`,
        });
      }

      case "download-policy": {
        const value = parsed.data.require_session ? "true" : "false";
        await setSetting("download_require_session", value);
        return NextResponse.json({
          ok: true,
          message: `Download policy updated: strict account lock is ${value}.`,
        });
      }

      case "checkout-config": {
        const normalizedBaseUrl = parsed.data.base_url.replace(/\/+$/, "");
        await setSetting("whizpoint_checkout_base_url", normalizedBaseUrl);
        if (parsed.data.api_key) {
          await setSetting("whizpoint_api_key", parsed.data.api_key);
        }
        if (parsed.data.webhook_secret) {
          await setSetting("whizpoint_webhook_secret", parsed.data.webhook_secret);
        }
        const checkout = await checkoutConfiguration();
        return NextResponse.json({
          ok: true,
          message: "WhizPoint Checkout settings saved.",
          checkout,
        });
      }

      case "test-checkout": {
        const check = await testCheckoutConnection();
        if (!check.ok) {
          return NextResponse.json(
            { error: check.message },
            { status: check.status || 502 }
          );
        }
        return NextResponse.json({
          ok: true,
          message: check.message,
        });
      }

      case "simulate-webhook": {
        let payload: SimulatedPayload;
        try {
          payload = JSON.parse(parsed.data.payload) as SimulatedPayload;
        } catch {
          return NextResponse.json(
            { error: "The simulated payload is not valid JSON." },
            { status: 400 }
          );
        }

        const sessionId =
          payload.data?.sessionId || payload.data?.session_id || null;
        const metadata = payload.data?.metadata || payload.metadata || {};
        const orderIdFromMeta =
          typeof metadata.order_id === "string" ? metadata.order_id : null;

        const order = sessionId
          ? await getOrderBySession(sessionId)
          : orderIdFromMeta
            ? await getOrderById(orderIdFromMeta)
            : null;

        if (!order) {
          return NextResponse.json(
            {
              error:
                "No matching order. Use a real checkout session ID or metadata.order_id.",
            },
            { status: 404 }
          );
        }

        const eventType = payload.event || payload.type || "checkout.session.completed";
        const db = getDb();
        await db.execute({
          sql: `INSERT INTO webhook_events
            (id, session_id, event_type, signature_valid, payload_json, processed_at)
            VALUES (?, ?, ?, 1, ?, ?)`,
          args: [
            generateId("whk"),
            sessionId || order.checkout_session_id,
            `simulated:${eventType}`,
            parsed.data.payload.slice(0, 20000),
            new Date().toISOString(),
          ],
        });

        const result = await fulfillOrder({
          orderId: order.id,
          sessionId: sessionId || order.checkout_session_id || undefined,
          paymentMethod:
            payload.data?.paymentMethod || payload.data?.payment_method || "manual",
          referenceNumber:
            payload.data?.referenceNumber ||
            payload.data?.reference_number ||
            "SIMULATED",
        });

        return NextResponse.json({
          ok: true,
          message: result.alreadyCompleted
            ? `Order ${order.id} was already complete; nothing changed.`
            : `Order ${order.id} fulfilled. License and download token issued.`,
          order_id: order.id,
        });
      }

      default:
        return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
    }
  } catch (error) {
    console.error("[admin/settings]", error);
    return NextResponse.json(
      { error: "The settings action failed. Check server logs." },
      { status: 500 }
    );
  }
}
