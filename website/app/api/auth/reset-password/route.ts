import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  consumeEmailToken,
  updatePassword,
} from "@/lib/auth";
import { resetPasswordSchema, zodError } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limit = rateLimit(`reset:${clientIp(request)}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  try {
    const userId = await consumeEmailToken(
      parsed.data.token,
      "RESET_PASSWORD"
    );
    if (!userId) {
      return NextResponse.json(
        { error: "This reset link is invalid, expired or already used." },
        { status: 400 }
      );
    }

    await updatePassword(userId, parsed.data.password);
    clearSessionCookie();

    return NextResponse.json({
      ok: true,
      message: "Password updated. Sign in with the new password.",
    });
  } catch (error) {
    console.error("[reset-password]", error);
    return NextResponse.json(
      { error: "Could not reset the password." },
      { status: 500 }
    );
  }
}
