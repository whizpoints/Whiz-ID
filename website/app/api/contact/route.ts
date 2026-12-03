import { NextResponse } from "next/server";
import { generateId } from "@/lib/auth";
import { ensureMigrations, getDb } from "@/lib/db";
import { sendContactAcknowledgement, sendContactNotification } from "@/lib/email";
import { contactSchema, zodError } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limit = rateLimit(`contact:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many messages. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
  }

  // Honeypot: silently accept bot submissions without storing or sending.
  if (parsed.data.website) {
    return NextResponse.json({ ok: true });
  }

  try {
    await ensureMigrations();
    const db = getDb();
    const now = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO contact_messages (id, name, email, category, message, created_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        generateId("msg"),
        parsed.data.name,
        parsed.data.email,
        parsed.data.category,
        parsed.data.message,
        now,
      ],
    });

    const [notification, acknowledgement] = await Promise.all([
      sendContactNotification({
        name: parsed.data.name,
        email: parsed.data.email,
        category: parsed.data.category,
        message: parsed.data.message,
      }),
      sendContactAcknowledgement({
        name: parsed.data.name,
        email: parsed.data.email,
        category: parsed.data.category,
      }),
    ]);

    return NextResponse.json(
      {
        ok: true,
        delivered: notification.ok || notification.skipped,
        acknowledged: acknowledgement.ok || acknowledgement.skipped,
        message:
          "Message received. For a tracked ticket, use the official support portal.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[contact]", error);
    return NextResponse.json(
      { error: "Could not record the message. Please try again." },
      { status: 500 }
    );
  }
}
