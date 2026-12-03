import { NextResponse } from "next/server";
import { deactivateLicense, LicenseError } from "@/lib/license";
import { licenseDeactivateSchema, zodError } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const limit = rateLimit(
    `license:deactivate:${clientIp(request)}`,
    20,
    10 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Try again later.", code: "RATE_LIMITED" },
      {
        status: 429,
        headers: {
          ...NO_STORE,
          "Retry-After": String(limit.retryAfterSeconds),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body.", code: "INVALID_REQUEST" },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = licenseDeactivateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: zodError(parsed.error), code: "INVALID_REQUEST" },
      { status: 400, headers: NO_STORE }
    );
  }

  try {
    await deactivateLicense({
      licenseKey: parsed.data.license_key,
      machineId: parsed.data.machine_id,
    });
    return NextResponse.json(
      { ok: true },
      { status: 200, headers: NO_STORE }
    );
  } catch (error) {
    if (error instanceof LicenseError) {
      return NextResponse.json(
        { error: error.message, code: error.code, ...(error.details || {}) },
        { status: error.status, headers: NO_STORE }
      );
    }
    console.error("[license/deactivate]", error);
    return NextResponse.json(
      {
        error: "Could not deactivate this PC. Try again shortly.",
        code: "LICENSE_SERVER_ERROR",
      },
      { status: 500, headers: NO_STORE }
    );
  }
}
