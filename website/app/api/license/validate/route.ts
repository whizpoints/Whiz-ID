import { NextResponse } from "next/server";
import { LicenseError, validateLicense } from "@/lib/license";
import { licenseValidateSchema, zodError } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const limit = rateLimit(
    `license:validate:${clientIp(request)}`,
    60,
    10 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many validation attempts. Try again later.", code: "RATE_LIMITED" },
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

  const parsed = licenseValidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: zodError(parsed.error), code: "INVALID_REQUEST" },
      { status: 400, headers: NO_STORE }
    );
  }

  try {
    const grant = await validateLicense({
      licenseKey: parsed.data.license_key,
      machineId: parsed.data.machine_id,
      machineName: parsed.data.machine_name || null,
      appVersion: parsed.data.app_version || null,
    });

    return NextResponse.json(
      { ok: true, ...grant },
      { status: 200, headers: NO_STORE }
    );
  } catch (error) {
    if (error instanceof LicenseError) {
      return NextResponse.json(
        { error: error.message, code: error.code, ...(error.details || {}) },
        { status: error.status, headers: NO_STORE }
      );
    }
    console.error("[license/validate]", error);
    return NextResponse.json(
      {
        error: "Could not validate the license. Try again shortly.",
        code: "LICENSE_SERVER_ERROR",
      },
      { status: 500, headers: NO_STORE }
    );
  }
}
