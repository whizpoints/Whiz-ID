import { NextResponse } from "next/server";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { getUserByEmail } from "@/lib/queries";
import { loginSchema, normalizeEmail, zodError } from "@/lib/validation";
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

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  const email = normalizeEmail(parsed.data.email);
  const limit = rateLimit(
    `login:${clientIp(request)}:${email}`,
    10,
    5 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const user = await getUserByEmail(email);
    if (!user) {
      return NextResponse.json(
        { error: "Email or password is incorrect." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Email or password is incorrect." },
        { status: 401 }
      );
    }

    if (user.is_suspended) {
      return NextResponse.json(
        { error: "This account is suspended. Contact id@whizpoint.app." },
        { status: 403 }
      );
    }

    await setSessionCookie(user);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        email_verified: Boolean(user.email_verified),
      },
      email: user.email,
      email_verified: Boolean(user.email_verified),
    });
  } catch (error) {
    console.error("[login]", error);
    return NextResponse.json(
      { error: "Could not sign in. Please try again." },
      { status: 500 }
    );
  }
}
