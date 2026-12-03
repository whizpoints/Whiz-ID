import { headers } from "next/headers";

/**
 * Origins that only make sense on the developer's machine. When one of these
 * is configured we prefer the origin of the live request instead, so a tunnel
 * (for example https://api.whizpoint.app -> localhost:3000) produces links
 * that point back at the public host rather than at localhost.
 */
function isLocalOrigin(origin: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/i.test(
    origin
  );
}

function sanitizeHost(raw: string | null): string | null {
  if (!raw) return null;
  const host = raw.split(",")[0].trim();
  // Only a bare hostname/IPv4 with an optional port. This rejects attempts to
  // smuggle a path or credentials into generated links via the Host header.
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host)) return null;
  return host;
}

function originFromRequestHeaders(): string | null {
  let requestHeaders;
  try {
    requestHeaders = headers();
  } catch (error) {
    // Let Next.js turn this into a dynamic-rendering bailout when needed.
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      (error as { digest?: unknown }).digest === "DYNAMIC_SERVER_USAGE"
    ) {
      throw error;
    }
    return null;
  }

  const host = sanitizeHost(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host")
  );
  if (!host) return null;

  const forwardedProto = (requestHeaders.get("x-forwarded-proto") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const proto =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : isLocalOrigin(`http://${host}`)
        ? "http"
        : "https";

  return `${proto}://${host}`;
}

/**
 * The public base URL for links that leave the app (checkout redirects,
 * verification/reset emails, download links).
 *
 * Precedence:
 *   1. A real (non-localhost) NEXT_PUBLIC_APP_URL, which is authoritative and
 *      cannot be influenced by a spoofed Host header.
 *   2. The origin of the current request, which makes tunnels and custom
 *      domains work without rebuilding.
 *   3. The configured value (even localhost) or the production fallback.
 */
export function appBaseUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "")
    .trim()
    .replace(/\/+$/, "");

  if (configured && !isLocalOrigin(configured)) {
    return configured;
  }

  const fromRequest = originFromRequestHeaders();
  if (fromRequest) return fromRequest;

  if (configured) return configured;
  return "https://id.whizpoint.app";
}

export function absoluteUrl(path: string): string {
  const base = appBaseUrl();
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
