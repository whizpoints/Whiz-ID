import {
  getCheckoutSessionStatus,
  CheckoutApiError,
} from "./checkout";
import { verifyAndFulfillFromCheckout } from "./fulfillment";
import { getOrderById, getOrderForUser } from "./queries";
import type { OrderWithMeta } from "./types";

export interface ReconcileResult {
  order: OrderWithMeta | null;
  gatewayStatus: string | null;
  fulfilled: boolean;
  error: string | null;
}

/**
 * Server-side fallback when a webhook is late or missing. The checkout status
 * endpoint is authoritative for the amount, currency and payment reference.
 */
export async function reconcileOrder(
  orderId: string,
  userId?: string
): Promise<ReconcileResult> {
  const order = userId
    ? await getOrderForUser(orderId, userId)
    : await getOrderById(orderId);

  if (!order) {
    return {
      order: null,
      gatewayStatus: null,
      fulfilled: false,
      error: "Order not found.",
    };
  }

  if (order.status === "COMPLETED") {
    return {
      order,
      gatewayStatus: "COMPLETED",
      fulfilled: true,
      error: null,
    };
  }

  if (!order.checkout_session_id) {
    return {
      order,
      gatewayStatus: null,
      fulfilled: false,
      error: "Order has no checkout session.",
    };
  }

  let status;
  try {
    status = await getCheckoutSessionStatus(order.checkout_session_id);
  } catch (error) {
    return {
      order,
      gatewayStatus: null,
      fulfilled: false,
      error:
        error instanceof CheckoutApiError
          ? error.message
          : "Could not reach WhizPoint Checkout.",
    };
  }

  if (!status) {
    return {
      order,
      gatewayStatus: null,
      fulfilled: false,
      error: "Checkout session was not found upstream.",
    };
  }

  if (status.status.toUpperCase() !== "COMPLETED") {
    return {
      order,
      gatewayStatus: status.status,
      fulfilled: false,
      error: null,
    };
  }

  try {
    const fulfilled = await verifyAndFulfillFromCheckout({
      orderId: order.id,
      sessionId: order.checkout_session_id,
      status: status.status,
      amount: status.amount,
      currency: status.currency,
      paymentMethod: status.paymentMethod,
      referenceNumber: status.referenceNumber,
    });

    return {
      order: fulfilled.order as unknown as OrderWithMeta,
      gatewayStatus: status.status,
      fulfilled: true,
      error: null,
    };
  } catch (error) {
    return {
      order,
      gatewayStatus: status.status,
      fulfilled: false,
      error: error instanceof Error ? error.message : "Fulfilment failed.",
    };
  }
}
