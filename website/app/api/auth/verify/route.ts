import { NextResponse } from "next/server";
import { consumeEmailToken, markEmailVerified } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { token?: string };
  try {
    body = (await request.json()) as { token?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body.token || typeof body.token !== "string") {
    return NextResponse.json({ error: "Verification token is missing." }, { status: 400 });
  }

  try {
    const userId = await consumeEmailToken(body.token, "VERIFY_EMAIL");
    if (!userId) {
      return NextResponse.json(
        { error: "This verification link is invalid, expired or already used." },
        { status: 400 }
      );
    }
    await markEmailVerified(userId);
    return NextResponse.json({ ok: true, verified: true });
  } catch (error) {
    console.error("[verify]", error);
    return NextResponse.json(
      { error: "Could not verify the email address." },
      { status: 500 }
    );
  }
}
