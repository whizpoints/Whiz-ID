import { NextResponse } from "next/server";
import { dbHealth } from "@/lib/db";
import { emailStatus } from "@/lib/email";
import { checkoutConfiguration } from "@/lib/checkout";
import { PRODUCT } from "@/lib/product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [db, email, checkout] = await Promise.all([
    dbHealth(),
    Promise.resolve(emailStatus()),
    checkoutConfiguration(),
  ]);

  const ok = db.ok;

  return NextResponse.json(
    {
      ok,
      service: "whizpoint-id-website",
      version: PRODUCT.version,
      time: new Date().toISOString(),
      checks: {
        database: {
          ok: db.ok,
          latency_ms: db.latencyMs,
          error: db.error || null,
        },
        email: {
          configured: email.configured,
          host: email.configured ? email.host : null,
        },
        checkout: {
          configured: checkout.configured,
          base_url: checkout.baseUrl,
        },
      },
    },
    {
      status: ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
