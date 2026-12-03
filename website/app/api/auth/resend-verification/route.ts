import { NextResponse } from "next/server";
import { createEmailToken, recentTokenExists } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { getUserByEmail } from "@/lib/queries";
import { normalizeEmail } from "@/lib/validation";
import { absoluteUrl } from "@/lib/appUrl";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { email?: string };
  try {
    body = (await request.json()) as { email?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = normalizeEmail(body.email || "");
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const limit = rateLimit(`resend:${clientIp(request)}:${email}`, 4, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const generic = {
    ok: true,
    message:
      "If the account exists and is unverified, a fresh verification link has been sent. Check your inbox and spam folder.",
  };

  try {
    const user = await getUserByEmail(email);
    if (!user) return NextResponse.json(generic);
    if (user.email_verified) {
      return NextResponse.json({
        ok: true,
        message: "This email address is already verified. You can sign in.",
      });
    }

    const recent = await recentTokenExists(user.id, "VERIFY_EMAIL", 60);
    if (recent) {
      return NextResponse.json(
        { error: "A verification email was sent moments ago. Wait 60 seconds." },
        { status: 429 }
      );
    }

    const raw = await createEmailToken(user.id, "VERIFY_EMAIL", 24);
    const verifyUrl = absoluteUrl(
      `/verify-email?token=${encodeURIComponent(raw)}`
    );
    const mail = await sendVerificationEmail({
      to: user.email,
      name: user.name,
      verifyUrl,
    });

    if (!mail.ok && !mail.skipped) {
      return NextResponse.json(
        { error: "Could not send the verification email. Try again shortly." },
        { status: 502 }
      );
    }

    return NextResponse.json(generic);
  } catch (error) {
    console.error("[resend-verification]", error);
    return NextResponse.json(
      { error: "Could not process the request." },
      { status: 500 }
    );
  }
}
