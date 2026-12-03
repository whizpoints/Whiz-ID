import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { reconcileOrder } from "@/lib/reconcile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const url = new URL(request.url);
  const orderId = url.searchParams.get("order_id") || "";
  if (!orderId) {
    return NextResponse.json({ error: "order_id is required." }, { status: 400 });
  }

  try {
    const result = await reconcileOrder(orderId, user.id);
    if (!result.order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json(
      {
        ok: true,
        order: {
          id: result.order.id,
          status: result.order.status,
          amount: result.order.amount,
          currency: result.order.currency,
          payment_method: result.order.payment_method,
          reference_number: result.order.reference_number,
          paid_at: result.order.paid_at,
        },
        gateway_status: result.gatewayStatus,
        fulfilled: result.fulfilled,
        error: result.error,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[checkout/status]", error);
    return NextResponse.json(
      { error: "Could not check the checkout status." },
      { status: 500 }
    );
  }
}
