import { NextResponse } from "next/server";
import {
  createEmailToken,
  generateId,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { ensureMigrations, getDb } from "@/lib/db";
import { sendVerificationEmail } from "@/lib/email";
import { getUserByEmail } from "@/lib/queries";
import {
  normalizeEmail,
  normalizeKenyaPhone,
  signupSchema,
  zodError,
} from "@/lib/validation";
import { absoluteUrl } from "@/lib/appUrl";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limit = rateLimit(`signup:${clientIp(request)}`, 6, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many signup attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  const payload = parsed.data;
  if (!payload.accept_terms) {
    return NextResponse.json(
      { error: "Accept the Terms & EULA and Privacy Policy to continue." },
      { status: 400 }
    );
  }

  const email = normalizeEmail(payload.email);
  const phone = payload.phone ? normalizeKenyaPhone(payload.phone) : null;

  try {
    await ensureMigrations();
    const existing = await getUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists. Sign in or reset your password.",
        },
        { status: 409 }
      );
    }

    const db = getDb();
    const userId = generateId("usr");
    const passwordHash = await hashPassword(payload.password);
    const now = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO users
        (id, name, email, phone, organization_name, password_hash, role, email_verified, is_suspended, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'USER', 0, 0, ?, ?)`,
      args: [
        userId,
        payload.name,
        email,
        phone,
        payload.organization_name || null,
        passwordHash,
        now,
        now,
      ],
    });

    const rawToken = await createEmailToken(userId, "VERIFY_EMAIL", 24);
    const verifyUrl = absoluteUrl(
      `/verify-email?token=${encodeURIComponent(rawToken)}`
    );
    const mail = await sendVerificationEmail({
      to: email,
      name: payload.name,
      verifyUrl,
    });

    const user = {
      id: userId,
      name: payload.name,
      email,
      phone,
      organization_name: payload.organization_name || null,
      role: "USER" as const,
      email_verified: false,
      is_suspended: false,
      created_at: now,
    };
    await setSessionCookie({
      ...user,
      password_hash: "",
      email_verified: 0,
      is_suspended: 0,
      updated_at: now,
    });

    return NextResponse.json(
      {
        user,
        email,
        email_sent: mail.ok && !mail.skipped,
        message:
          "Account created. Check your inbox for the verification link before purchasing.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[signup]", error);
    return NextResponse.json(
      { error: "Could not create the account. Please try again." },
      { status: 500 }
    );
  }
}
