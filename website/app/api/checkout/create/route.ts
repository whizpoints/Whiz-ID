import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureMigrations, getDb } from "@/lib/db";
import { createCheckoutSession, CheckoutApiError } from "@/lib/checkout";
import { getPlanById, newId } from "@/lib/queries";
import { checkoutSchema, zodError } from "@/lib/validation";
import { absoluteUrl } from "@/lib/appUrl";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in before purchasing a license." },
      { status: 401 }
    );
  }

  if (!user.email_verified) {
    return NextResponse.json(
      {
        error:
          "Verify your email address before checkout. Open the verification link sent to your inbox.",
      },
      { status: 403 }
    );
  }

  const limit = rateLimit(`checkout:${user.id}`, 8, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many checkout attempts. Wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  try {
    await ensureMigrations();
    const plan = await getPlanById(parsed.data.plan_id);
    if (!plan || !plan.is_active) {
      return NextResponse.json(
        { error: "That license plan is not available." },
        { status: 404 }
      );
    }

    const db = getDb();
    const orderId = newId("ord");
    const now = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO orders
        (id, user_id, plan_id, amount, currency, status, created_at)
        VALUES (?, ?, ?, ?, 'KES', 'PENDING', ?)`,
      args: [orderId, user.id, plan.id, plan.price_kes, now],
    });

    const session = await createCheckoutSession({
      amount: plan.price_kes,
      currency: "KES",
      description: `WhizPoint ID ${plan.name} â€” v1.4.7 desktop license`,
      customerName: user.name,
      customerEmail: user.email,
      customerPhone: user.phone || undefined,
      orderId,
      items: [
        {
          name: `WhizPoint ID v1.4.7 â€” ${plan.name}`,
          quantity: 1,
          unitPrice: plan.price_kes,
        },
      ],
      successUrl: absoluteUrl(`/checkout/success?order_id=${orderId}`),
      cancelUrl: absoluteUrl(`/checkout/cancel?order_id=${orderId}`),
      metadata: {
        order_id: orderId,
        user_id: user.id,
        plan_id: plan.id,
        plan_slug: plan.slug,
        app: "whizpoint-id",
      },
    });

    await db.execute({
      sql: `UPDATE orders SET checkout_session_id = ?, metadata_json = ? WHERE id = ?`,
      args: [
        session.sessionId,
        JSON.stringify({
          checkoutUrl: session.checkoutUrl,
          expiresAt: session.expiresAt || null,
          plan: plan.slug,
        }),
        orderId,
      ],
    });

    return NextResponse.json({
      ok: true,
      order_id: orderId,
      session_id: session.sessionId,
      checkout_url: session.checkoutUrl,
      amount: session.amount,
      currency: session.currency,
    });
  } catch (error) {
    if (error instanceof CheckoutApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status === 401 ? 502 : error.status }
      );
    }
    console.error("[checkout/create]", error);
    return NextResponse.json(
      { error: "Could not start checkout. Please try again." },
      { status: 500 }
    );
  }
}
