import { generateLicenseKey, generateId } from "./auth";
import { ensureMigrations, getDb } from "./db";
import {
  createDownloadToken,
  downloadUrlForToken,
  type CreatedDownloadToken,
} from "./downloadTokens";
import { sendOrderReceiptEmail } from "./email";
import { getActiveRelease, getLatestTokenForOrder } from "./queries";
import type { DownloadTokenRow, LicenseRow, OrderRow } from "./types";

export class FulfillmentError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "FulfillmentError";
    this.status = status;
  }
}

export interface FulfillOrderInput {
  orderId?: string;
  sessionId?: string;
  paymentMethod: string | null;
  referenceNumber: string | null;
  amount?: number;
  currency?: string;
  paidAt?: string;
}

export interface FulfillOrderResult {
  order: OrderRow;
  license: LicenseRow | null;
  token: DownloadTokenRow | null;
  created: CreatedDownloadToken | null;
  alreadyCompleted: boolean;
  emailSent: boolean;
}

export async function fulfillOrder(
  input: FulfillOrderInput
): Promise<FulfillOrderResult> {
  await ensureMigrations();
  const db = getDb();

  let order: OrderRow | null = null;
  if (input.orderId) {
    const result = await db.execute({
      sql: "SELECT * FROM orders WHERE id = ? LIMIT 1",
      args: [input.orderId],
    });
    order = result.rows.length
      ? (result.rows[0] as unknown as OrderRow)
      : null;
  } else if (input.sessionId) {
    const result = await db.execute({
      sql: "SELECT * FROM orders WHERE checkout_session_id = ? LIMIT 1",
      args: [input.sessionId],
    });
    order = result.rows.length
      ? (result.rows[0] as unknown as OrderRow)
      : null;
  }

  if (!order) {
    throw new FulfillmentError("Order not found.", 404);
  }

  if (order.status === "REFUNDED") {
    throw new FulfillmentError("Refunded orders cannot be fulfilled.", 409);
  }

  if (input.amount !== undefined) {
    const expected = Math.round(order.amount);
    const received = Math.round(input.amount);
    if (Math.abs(expected - received) > 1) {
      throw new FulfillmentError(
        `Paid amount does not match the order (expected ${expected}, received ${received}).`,
        409
      );
    }
  }

  if (input.currency) {
    const expected = order.currency.toUpperCase();
    const received = input.currency.toUpperCase();
    if (expected !== received) {
      throw new FulfillmentError(
        `Paid currency does not match the order (expected ${expected}, received ${received}).`,
        409
      );
    }
  }

  let alreadyCompleted = order.status === "COMPLETED";
  let license: LicenseRow | null = null;
  let token: DownloadTokenRow | null = null;
  let created: CreatedDownloadToken | null = null;
  let emailSent = false;

  if (!alreadyCompleted) {
    const paidAt = input.paidAt || new Date().toISOString();
    const method = normalizeMethod(input.paymentMethod);
    const update = await db.execute({
      sql: `UPDATE orders SET status = 'COMPLETED', payment_method = ?, reference_number = ?,
             paid_at = ?, metadata_json = ?
            WHERE id = ? AND status != 'COMPLETED'`,
      args: [
        method,
        input.referenceNumber || `CHECKOUT-${order.id}`,
        paidAt,
        JSON.stringify({
          fulfilledAt: paidAt,
          sessionId: input.sessionId || order.checkout_session_id,
          reference: input.referenceNumber,
        }),
        order.id,
      ],
    });
    alreadyCompleted = update.rowsAffected === 0;

    const refreshed = await db.execute({
      sql: "SELECT * FROM orders WHERE id = ? LIMIT 1",
      args: [order.id],
    });
    order = refreshed.rows[0] as unknown as OrderRow;
  }

  // Ensure a license exists (idempotent).
  const licenseResult = await db.execute({
    sql: "SELECT * FROM licenses WHERE order_id = ? LIMIT 1",
    args: [order.id],
  });
  if (licenseResult.rows.length > 0) {
    license = licenseResult.rows[0] as unknown as LicenseRow;
  } else {
    const planResult = await db.execute({
      sql: "SELECT max_seats FROM plans WHERE id = ? LIMIT 1",
      args: [order.plan_id],
    });
    const maxSeats = Number(planResult.rows[0]?.max_seats ?? 1);
    const licenseId = generateId("lic");
    await db.execute({
      sql: `INSERT INTO licenses
        (id, user_id, order_id, plan_id, license_key, max_seats, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`,
      args: [
        licenseId,
        order.user_id,
        order.id,
        order.plan_id,
        generateLicenseKey(),
        maxSeats,
        new Date().toISOString(),
      ],
    });
    const createdLicense = await db.execute({
      sql: "SELECT * FROM licenses WHERE id = ? LIMIT 1",
      args: [licenseId],
    });
    license = createdLicense.rows[0] as unknown as LicenseRow;
  }

  // Ensure a download token exists for the active release.
  const latest = await getLatestTokenForOrder(order.id);
  if (latest) {
    token = latest;
  } else {
    const release = await getActiveRelease();
    if (release) {
      created = await createDownloadToken({
        userId: order.user_id,
        orderId: order.id,
        release,
      });
      const tokenResult = await db.execute({
        sql: "SELECT * FROM download_tokens WHERE id = ? LIMIT 1",
        args: [created.id],
      });
      token = tokenResult.rows[0] as unknown as DownloadTokenRow;
    }
  }

  // Only send the receipt on the first successful transition.
  if (!alreadyCompleted) {
    const userResult = await db.execute({
      sql: "SELECT name, email FROM users WHERE id = ? LIMIT 1",
      args: [order.user_id],
    });
    const planResult = await db.execute({
      sql: "SELECT name FROM plans WHERE id = ? LIMIT 1",
      args: [order.plan_id],
    });
    const user = userResult.rows[0];
    if (user?.email) {
      const mail = await sendOrderReceiptEmail({
        to: String(user.email),
        name: String(user.name || "Customer"),
        orderId: order.id,
        planName: String(planResult.rows[0]?.name || "WhizPoint ID License"),
        amountKes: order.amount,
        paymentMethod: order.payment_method || "checkout",
        reference: order.reference_number || "",
        licenseKey: license?.license_key || "Pending",
        downloadUrl: token ? downloadUrlForToken(token.token) : null,
        tokenExpiresAt: token?.expires_at || null,
        maxDownloads: token?.max_downloads || 0,
      });
      emailSent = mail.ok && !mail.skipped;
    }
  }

  return {
    order,
    license,
    token,
    created,
    alreadyCompleted,
    emailSent,
  };
}

function normalizeMethod(value: string | null): string {
  const method = (value || "checkout").toLowerCase();
  if (method.includes("mpesa") || method.includes("m-pesa")) return "mpesa";
  if (method.includes("paypal") || method.includes("card")) return "paypal";
  if (method.includes("manual")) return "manual";
  return method;
}

export async function verifyAndFulfillFromCheckout(input: {
  orderId: string;
  sessionId?: string;
  status: string;
  amount: number;
  currency: string;
  paymentMethod: string | null;
  referenceNumber: string | null;
}): Promise<FulfillOrderResult> {
  if (input.status.toUpperCase() !== "COMPLETED") {
    throw new FulfillmentError(
      `Checkout session is not completed (status: ${input.status}).`,
      409
    );
  }
  return fulfillOrder({
    orderId: input.orderId,
    sessionId: input.sessionId,
    paymentMethod: input.paymentMethod,
    referenceNumber: input.referenceNumber,
    amount: input.amount,
    currency: input.currency,
  });
}
