import { NextResponse } from "next/server";
import { requireUserApi } from "@/lib/auth";
import { getActivationForUser, releaseActivation } from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUserApi();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: { activation_id?: string };
  try {
    body = (await request.json()) as { activation_id?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const activationId = String(body.activation_id || "").trim();
  if (!activationId) {
    return NextResponse.json(
      { error: "Choose the PC you want to deactivate." },
      { status: 400 }
    );
  }

  const activation = await getActivationForUser(activationId, user.id);
  if (!activation) {
    return NextResponse.json({ error: "Activation not found." }, { status: 404 });
  }

  if (activation.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "That PC is already deactivated." },
      { status: 409 }
    );
  }

  const released = await releaseActivation(activation.id);
  if (!released) {
    return NextResponse.json(
      { error: "That PC is already deactivated." },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true });
}
