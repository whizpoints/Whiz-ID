import { NextResponse } from "next/server";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import {
  consumeDownload,
  findDownloadToken,
  isDownloadTokenFormat,
  requestIp,
  rollbackDownloadCount,
  strictAccountLockEnabled,
  tokenState,
} from "@/lib/downloadTokens";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function plain(message: string, status: number): NextResponse {
  return new NextResponse(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

/**
 * Browsers get the styled unlock screen; download managers, curl and the
 * verification scripts keep the explicit status codes and plain-text reasons.
 */
function wantsHtml(request: Request): boolean {
  return (
    request.method === "GET" &&
    (request.headers.get("accept") || "").toLowerCase().includes("text/html")
  );
}

function redirectToUnlock(tokenValue: string): NextResponse {
  return new NextResponse(null, {
    status: 307,
    headers: {
      Location: `/unlock?token=${encodeURIComponent(tokenValue)}`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

/**
 * Releases may live behind a private object-store URL or, when self-hosting, on
 * local disk. A local path never reaches the browser either — it only tells the
 * server where to stream bytes from.
 */
function localFilePath(source: string): string | null {
  if (source.startsWith("file://")) return fileURLToPath(source);
  if (/^[a-zA-Z]:[\\/]/.test(source)) return source;
  if (source.startsWith("\\\\")) return source;
  if (source.startsWith("/") && !source.startsWith("//")) return source;
  return null;
}

function parseRange(
  header: string,
  size: number
): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;

  let start: number;
  let end: number;
  if (!rawStart) {
    // Suffix range: bytes=-500 means the final 500 bytes.
    const suffix = Number(rawEnd);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd ? Number(rawEnd) : size - 1;
  }

  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (start > end || start >= size) return null;
  return { start, end: Math.min(end, size - 1) };
}

async function serveLocalFile(
  request: Request,
  absolutePath: string,
  filename: string,
  range: string | null
): Promise<NextResponse> {
  let info: Awaited<ReturnType<typeof stat>>;
  try {
    info = await stat(absolutePath);
  } catch {
    return plain(
      "The release file is missing on this server. No download slot was consumed.",
      502
    );
  }

  if (!info.isFile()) {
    return plain(
      "The release source is not a file. No download slot was consumed.",
      502
    );
  }

  const size = info.size;
  const headers = new Headers();
  headers.set("Content-Type", "application/octet-stream");
  headers.set(
    "Content-Disposition",
    `attachment; filename="${filename.replace(/"/g, "")}"`
  );
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Robots-Tag", "noindex, nofollow");

  let start = 0;
  let end = size - 1;
  let status = 200;

  if (range) {
    const parsed = parseRange(range, size);
    if (!parsed) {
      return new NextResponse("Requested range not satisfiable.", {
        status: 416,
        headers: {
          "Content-Range": `bytes */${size}`,
          "Accept-Ranges": "bytes",
          "Cache-Control": "no-store",
        },
      });
    }
    start = parsed.start;
    end = parsed.end;
    status = 206;
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  }

  headers.set("Content-Length", String(end - start + 1));

  if (request.method === "HEAD") {
    return new NextResponse(null, { status, headers });
  }

  const stream = createReadStream(absolutePath, { start, end });
  return new NextResponse(
    Readable.toWeb(stream) as unknown as ReadableStream,
    { status, headers }
  );
}

export async function GET(
  request: Request,
  { params }: { params: { token: string } }
) {
  const tokenValue = params.token;

  if (!tokenValue || !isDownloadTokenFormat(tokenValue)) {
    if (wantsHtml(request)) return redirectToUnlock(tokenValue || "");
    return plain("This download link is not valid.", 404);
  }

  const token = await findDownloadToken(tokenValue);
  if (!token) {
    if (wantsHtml(request)) return redirectToUnlock(tokenValue);
    return plain("This download link is not valid or has been removed.", 404);
  }

  if (await strictAccountLockEnabled()) {
    const user = await getSessionUser();
    if (!user || user.id !== token.user_id) {
      if (wantsHtml(request)) return redirectToUnlock(tokenValue);
      return plain(
        "This link is locked to its account. Sign in with the purchasing account and open Licenses & downloads.",
        403
      );
    }
  }

  const state = tokenState(token);
  if (!state.valid) {
    if (wantsHtml(request)) return redirectToUnlock(tokenValue);
    if (state.reason === "revoked") {
      return plain(
        "This download link has been revoked. Open your account to issue a new link.",
        410
      );
    }
    if (state.reason === "license_revoked") {
      return plain(
        "The license linked to this order has been revoked. Contact support if you believe this is a mistake.",
        403
      );
    }
    if (state.reason === "order_not_paid") {
      return plain(
        "This order is not paid, so the installer is not available.",
        403
      );
    }
    if (state.reason === "expired") {
      return plain(
        "This download link has expired. Open your account to issue a new link.",
        410
      );
    }
    if (state.reason === "exhausted") {
      return plain(
        "This download link has reached its download cap. Open your account to issue a new link.",
        410
      );
    }
    return plain("This download link is not available.", 410);
  }

  const range = request.headers.get("range");
  const isContinuation = Boolean(range && !/^bytes=0-/i.test(range));

  if (!isContinuation) {
    const consumed = await consumeDownload({
      token,
      ipAddress: requestIp(request),
      userAgent: request.headers.get("user-agent"),
    });
    if (!consumed) {
      if (wantsHtml(request)) return redirectToUnlock(tokenValue);
      return plain(
        "The download cap or expiry for this link was just reached. Open your account to issue a new link.",
        410
      );
    }
  }

  const localPath = localFilePath(token.release_source_url);
  if (localPath) {
    const local = await serveLocalFile(
      request,
      localPath,
      token.release_filename,
      range
    );
    if (local.status === 502 && !isContinuation) {
      await rollbackDownloadCount(token.id);
    }
    return local;
  }

  const upstreamHeaders: Record<string, string> = {
    Accept: "application/octet-stream",
    "User-Agent": "WhizPoint-ID-Download/1.0",
  };
  if (range) upstreamHeaders.Range = range;

  let upstream: Response;
  try {
    upstream = await fetch(token.release_source_url, {
      method: "GET",
      headers: upstreamHeaders,
      cache: "no-store",
      redirect: "follow",
    });
  } catch {
    if (!isContinuation) await rollbackDownloadCount(token.id);
    return plain("The release origin is temporarily unreachable. Try again shortly.", 502);
  }

  if (!upstream.ok || !upstream.body) {
    if (!isContinuation) await rollbackDownloadCount(token.id);
    return plain(
      `The release origin returned HTTP ${upstream.status}. No download slot was consumed.`,
      502
    );
  }

  const headers = new Headers();
  headers.set("Content-Type", "application/octet-stream");
  headers.set(
    "Content-Disposition",
    `attachment; filename="${token.release_filename.replace(/"/g, "")}"`
  );
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Robots-Tag", "noindex, nofollow");

  const contentLength = upstream.headers.get("content-length");
  if (contentLength) headers.set("Content-Length", contentLength);
  const contentRange = upstream.headers.get("content-range");
  if (contentRange) headers.set("Content-Range", contentRange);

  return new NextResponse(upstream.body, {
    status: upstream.status === 206 ? 206 : 200,
    headers,
  });
}
