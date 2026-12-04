import { NextResponse } from "next/server";
import {
  downloadFailureCopy,
  findDownloadToken,
  isDownloadTokenFormat,
  tokenState,
} from "@/lib/downloadTokens";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { getUserById } from "@/lib/queries";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(
  body: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      ...extraHeaders,
    },
  });
}

/**
 * Unlock a signed download link by proving ownership of the purchasing
 * account. The account is derived from the token — the client never sends an
 * email — so a leaked token alone cannot be used to probe other accounts.
 */
export async function POST(
  request: Request,
  { params }: { params: { token: string } }
) {
  const tokenValue = params.token;
  if (!tokenValue || !isDownloadTokenFormat(tokenValue)) {
    return json({ error: "This download link is not valid." }, 404);
  }

  const token = await findDownloadToken(tokenValue);
  if (!token) {
    return json({ error: "This download link is not valid." }, 404);
  }

  const state = tokenState(token);
  if (state.reason !== "ok") {
    const copy = downloadFailureCopy(state.reason);
    return json({ error: copy.message, code: state.reason, title: copy.title }, 410);
  }

  const ip = clientIp(request);
  const perLink = rateLimit(`unlock:${token.id}:${ip}`, 10, 15 * 60 * 1000);
  const perIp = rateLimit(`unlock-ip:${ip}`, 30, 15 * 60 * 1000);
  if (!perLink.allowed || !perIp.allowed) {
    return json(
      {
        error:
          "Too many attempts. Wait a few minutes before trying this link again.",
      },
      429,
      {
        "Retry-After": String(
          Math.max(perLink.retryAfterSeconds, perIp.retryAfterSeconds)
        ),
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Enter the account password to continue." }, 400);
  }

  const password =
    body && typeof body === "object" && typeof (body as { password?: unknown }).password === "string"
      ? String((body as { password: string }).password)
      : "";

  if (!password || password.length > 200) {
    return json({ error: "Enter the account password to continue." }, 400);
  }

  const owner = await getUserById(token.user_id);
  if (!owner) {
    return json({ error: "This download link is not valid." }, 404);
  }

  if (owner.is_suspended) {
    return json(
      { error: "This account is suspended. Contact id@whizpoint.app." },
      403
    );
  }

  const valid = await verifyPassword(password, owner.password_hash);
  if (!valid) {
    return json({ error: "That password is incorrect. Try again." }, 401);
  }

  await setSessionCookie(owner);

  return json(
    {
      ok: true,
      downloadUrl: `/api/download/${encodeURIComponent(tokenValue)}`,
    },
    200
  );
}
