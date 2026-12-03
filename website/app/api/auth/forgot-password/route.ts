import { NextResponse } from "next/server";
import { createEmailToken, recentTokenExists } from "@/lib/auth";
import { sendPasswordResetEmail } from "@/lib/email";
import { getUserByEmail } from "@/lib/queries";
import { forgotPasswordSchema, normalizeEmail, zodError } from "@/lib/validation";
import { absoluteUrl } from "@/lib/appUrl";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  const email = normalizeEmail(parsed.data.email);
  const limit = rateLimit(`forgot:${clientIp(request)}:${email}`, 4, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many reset requests. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const generic = {
    ok: true,
    message:
      "If that email belongs to an account, a password reset link valid for 60 minutes has been sent.",
  };

  try {
    const user = await getUserByEmail(email);
    if (!user) return NextResponse.json(generic);

    const recent = await recentTokenExists(user.id, "RESET_PASSWORD", 60);
    if (recent) {
      return NextResponse.json(
        { error: "A reset email was sent moments ago. Wait 60 seconds." },
        { status: 429 }
      );
    }

    const raw = await createEmailToken(user.id, "RESET_PASSWORD", 1);
    const resetUrl = absoluteUrl(
      `/reset-password?token=${encodeURIComponent(raw)}`
    );
    const mail = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
    });

    if (!mail.ok && !mail.skipped) {
      return NextResponse.json(
        { error: "Could not send the reset email. Try again shortly." },
        { status: 502 }
      );
    }

    return NextResponse.json(generic);
  } catch (error) {
    console.error("[forgot-password]", error);
    return NextResponse.json(
      { error: "Could not process the request." },
      { status: 500 }
    );
  }
}
