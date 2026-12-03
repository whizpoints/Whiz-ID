import { NextResponse } from "next/server";
import { generateId } from "@/lib/auth";
import {
  getCheckoutSessionStatus,
  verifyWebhookSignature,
  CheckoutApiError,
} from "@/lib/checkout";
import { ensureMigrations, getDb } from "@/lib/db";
import {
  fulfillOrder,
  FulfillmentError,
} from "@/lib/fulfillment";
import { getOrderBySession } from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface WebhookPayload {
  event?: string;
  type?: string;
  data?: {
    sessionId?: string;
    session_id?: string;
    status?: string;
    amount?: number;
    currency?: string;
    paymentMethod?: string;
    payment_method?: string;
    referenceNumber?: string;
    reference_number?: string;
    metadata?: Record<string, unknown>;
  };
  metadata?: Record<string, unknown>;
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-whizpoint-signature");
  const valid = await verifyWebhookSignature(rawBody, signature);

  await ensureMigrations();
  const db = getDb();
  const eventId = generateId("whk");

  let payload: WebhookPayload = {};
  try {
    payload = rawBody ? (JSON.parse(rawBody) as WebhookPayload) : {};
  } catch {
    payload = {};
  }

  const eventType =
    payload.event || payload.type || (valid ? "unknown" : "invalid_signature");
  const sessionId =
    payload.data?.sessionId ||
    payload.data?.session_id ||
    null;

  await db
    .execute({
      sql: `INSERT INTO webhook_events
        (id, session_id, event_type, signature_valid, payload_json, processed_at)
        VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        eventId,
        sessionId,
        eventType,
        valid ? 1 : 0,
        rawBody.slice(0, 20000),
        new Date().toISOString(),
      ],
    })
    .catch((error) => console.error("[webhook:log]", error));

  if (!valid) {
    return NextResponse.json(
      { ok: false, error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  if (eventType !== "checkout.session.completed") {
    return NextResponse.json({ ok: true, ignored: true, event: eventType });
  }

  if (!sessionId) {
    return NextResponse.json(
      { ok: false, error: "Webhook is missing data.sessionId." },
      { status: 400 }
    );
  }

  const order = await getOrderBySession(sessionId);
  if (!order) {
    // Acknowledge so the provider does not retry indefinitely for an order
    // that belongs to another system.
    return NextResponse.json({ ok: true, matched: false });
  }

  let amount = typeof payload.data?.amount === "number" ? payload.data.amount : undefined;
  let currency =
    typeof payload.data?.currency === "string" ? payload.data.currency : undefined;
  let paymentMethod =
    payload.data?.paymentMethod || payload.data?.payment_method || null;
  let referenceNumber =
    payload.data?.referenceNumber || payload.data?.reference_number || null;

  // Prefer the authoritative status endpoint when it is reachable.
  try {
    const status = await getCheckoutSessionStatus(sessionId);
    if (status) {
      if (status.status.toUpperCase() !== "COMPLETED") {
        return NextResponse.json({
          ok: true,
          matched: true,
          completed: false,
          gateway_status: status.status,
        });
      }
      amount = status.amount;
      currency = status.currency;
      paymentMethod = status.paymentMethod || paymentMethod;
      referenceNumber = status.referenceNumber || referenceNumber;
    }
  } catch (error) {
    if (!(error instanceof CheckoutApiError)) {
      console.error("[webhook:status]", error);
    }
    // Fall through to the signed webhook payload.
  }

  try {
    const result = await fulfillOrder({
      orderId: order.id,
      sessionId,
      amount,
      currency,
      paymentMethod,
      referenceNumber,
    });

    return NextResponse.json({
      ok: true,
      matched: true,
      completed: true,
      order_id: result.order.id,
      already_completed: result.alreadyCompleted,
      license_issued: Boolean(result.license),
      token_issued: Boolean(result.token),
    });
  } catch (error) {
    if (error instanceof FulfillmentError) {
      console.error(
        `[webhook:fulfilment] ${order.id}: ${error.message} (${error.status})`
      );
      // Acknowledge permanent mismatches; retrying will not change the result.
      return NextResponse.json(
        { ok: false, matched: true, error: error.message },
        { status: error.status === 404 ? 200 : 409 }
      );
    }
    console.error("[webhook:fulfilment]", error);
    return NextResponse.json(
      { ok: false, error: "Fulfilment failed. Retry will be attempted." },
      { status: 500 }
    );
  }
}
