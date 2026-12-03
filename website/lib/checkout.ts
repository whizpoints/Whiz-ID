import crypto from "crypto";
import { ensureMigrations, getSetting } from "./db";
import { maskSecret } from "./validation";

export interface CreateSessionInput {
  amount: number;
  currency?: string;
  description?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  orderId: string;
  items?: Array<{ name: string; quantity: number; unitPrice: number }>;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string | number>;
}

export interface CheckoutSessionResult {
  sessionId: string;
  checkoutUrl: string;
  amount: number;
  currency: string;
  status: string;
  expiresAt?: string;
}

export interface CheckoutSessionStatus {
  id: string;
  status: string;
  amount: number;
  currency: string;
  paymentMethod: string | null;
  referenceNumber: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  metadata: Record<string, unknown> | null;
}

export class CheckoutApiError extends Error {
  status: number;
  detail: string;

  constructor(message: string, status = 502, detail = "") {
    super(message);
    this.name = "CheckoutApiError";
    this.status = status;
    this.detail = detail;
  }
}

export interface CheckoutCredentials {
  baseUrl: string;
  apiKey: string;
  webhookSecret: string;
}

export async function getCheckoutCredentials(): Promise<CheckoutCredentials> {
  await ensureMigrations();
  const [storedBaseUrl, storedApiKey, storedWebhookSecret] = await Promise.all([
    getSetting("whizpoint_checkout_base_url", ""),
    getSetting("whizpoint_api_key", ""),
    getSetting("whizpoint_webhook_secret", ""),
  ]);

  const rawBaseUrl =
    storedBaseUrl.trim() ||
    process.env.WHIZPOINT_CHECKOUT_BASE_URL ||
    "https://checkout.whizpoint.app";

  return {
    baseUrl: rawBaseUrl.replace(/\/+$/, ""),
    apiKey: (storedApiKey.trim() || process.env.WHIZPOINT_API_KEY || "").trim(),
    webhookSecret: (
      storedWebhookSecret.trim() ||
      process.env.WHIZPOINT_WEBHOOK_SECRET ||
      ""
    ).trim(),
  };
}

async function requireApiCredentials(): Promise<{ baseUrl: string; apiKey: string }> {
  const creds = await getCheckoutCredentials();
  if (!creds.apiKey) {
    throw new CheckoutApiError(
      "WhizPoint Checkout is not configured. Add your API key in Admin â†’ Settings or set WHIZPOINT_API_KEY on the server.",
      503
    );
  }
  return { baseUrl: creds.baseUrl, apiKey: creds.apiKey };
}

export async function createCheckoutSession(
  input: CreateSessionInput
): Promise<CheckoutSessionResult> {
  const payload = {
    amount: input.amount,
    currency: input.currency || "KES",
    description: input.description,
    customer_name: input.customerName,
    customer_email: input.customerEmail,
    customer_phone: input.customerPhone,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    order_id: input.orderId,
    items: input.items,
    metadata: {
      ...(input.metadata || {}),
      order_id: input.orderId,
      product: "whizpoint-id",
      app_version: "1.4.7",
    },
  };

  const { baseUrl, apiKey } = await requireApiCredentials();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/v1/checkout/sessions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "User-Agent": "WhizPoint-ID-Website/1.0",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch (error) {
    throw new CheckoutApiError(
      error instanceof Error
        ? `Could not reach WhizPoint Checkout: ${error.message}`
        : "Could not reach WhizPoint Checkout.",
      502
    );
  }

  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // Non-JSON response from the gateway.
  }

  if (!response.ok) {
    throw new CheckoutApiError(
      (data.error as string) ||
        `WhizPoint Checkout returned HTTP ${response.status}.`,
      response.status,
      text.slice(0, 500)
    );
  }

  const sessionId = String(data.session_id || "");
  const checkoutUrl = String(data.checkout_url || "");
  if (!sessionId || !checkoutUrl) {
    throw new CheckoutApiError(
      "WhizPoint Checkout returned an incomplete session payload.",
      502,
      text.slice(0, 500)
    );
  }

  return {
    sessionId,
    checkoutUrl,
    amount: Number(data.amount ?? input.amount),
    currency: String(data.currency || input.currency || "KES"),
    status: String(data.status || "PENDING"),
    expiresAt: data.expires_at ? String(data.expires_at) : undefined,
  };
}

export async function getCheckoutSessionStatus(
  sessionId: string
): Promise<CheckoutSessionStatus | null> {
  const { baseUrl, apiKey } = await requireApiCredentials();

  let response: Response;
  try {
    response = await fetch(
      `${baseUrl}/api/v1/checkout/sessions/${encodeURIComponent(
        sessionId
      )}/status`,
      {
        // POST is used deliberately: CDN edges in front of the checkout
        // gateway cache GET status responses for hours, so a completed
        // payment can look PENDING. POST always reaches the origin.
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "User-Agent": "WhizPoint-ID-Website/1.0",
        },
        cache: "no-store",
      }
    );
  } catch (error) {
    throw new CheckoutApiError(
      error instanceof Error
        ? `Could not reach WhizPoint Checkout: ${error.message}`
        : "Could not reach WhizPoint Checkout.",
      502
    );
  }

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new CheckoutApiError(
      `WhizPoint Checkout status check returned HTTP ${response.status}.`,
      response.status
    );
  }

  const data = (await response.json().catch(() => ({}))) as {
    session?: Record<string, unknown>;
  };
  const session = data.session;
  if (!session) return null;

  const metadata =
    session.metadata && typeof session.metadata === "object"
      ? (session.metadata as Record<string, unknown>)
      : null;

  return {
    id: String(session.id || sessionId),
    status: String(session.status || "PENDING"),
    amount: Number(session.amount || 0),
    currency: String(session.currency || "KES"),
    paymentMethod: session.paymentMethod ? String(session.paymentMethod) : null,
    referenceNumber:
      (session.mpesaReceiptNumber as string) ||
      (session.paypalOrderId as string) ||
      null,
    customerEmail: session.customerEmail ? String(session.customerEmail) : null,
    customerPhone: session.customerPhone ? String(session.customerPhone) : null,
    metadata,
  };
}

export async function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): Promise<boolean> {
  const { webhookSecret: secret } = await getCheckoutCredentials();
  if (!secret || !signatureHeader) return false;

  let provided = signatureHeader.trim();
  if (provided.startsWith("sha256=")) provided = provided.slice(7);

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  try {
    const expectedBuffer = Buffer.from(expected, "hex");
    let providedBuffer: Buffer;

    if (/^[a-fA-F0-9]{64}$/.test(provided)) {
      providedBuffer = Buffer.from(provided, "hex");
    } else {
      providedBuffer = Buffer.from(provided, "base64");
    }

    if (providedBuffer.length !== expectedBuffer.length) return false;
    return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

export async function signWebhookPayloadForAdmin(
  rawBody: string
): Promise<string | null> {
  const { webhookSecret: secret } = await getCheckoutCredentials();
  if (!secret) return null;
  return crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export async function checkoutConfiguration(): Promise<{
  configured: boolean;
  baseUrl: string;
  apiKey: string;
  webhookSecret: string;
}> {
  const creds = await getCheckoutCredentials();
  return {
    configured: Boolean(creds.apiKey),
    baseUrl: creds.baseUrl,
    apiKey: maskSecret(creds.apiKey || undefined),
    webhookSecret: maskSecret(creds.webhookSecret || undefined),
  };
}

export async function testCheckoutConnection(): Promise<{
  ok: boolean;
  status?: number;
  message: string;
}> {
  const creds = await getCheckoutCredentials();
  if (!creds.apiKey) {
    return {
      ok: false,
      status: 400,
      message: "WhizPoint API key is missing. Enter and save your API key first.",
    };
  }

  let response: Response;
  try {
    response = await fetch(
      `${creds.baseUrl}/api/v1/checkout/sessions/chk_connectivity_test/status`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.apiKey}`,
          "User-Agent": "WhizPoint-ID-Website/1.0",
        },
        cache: "no-store",
      }
    );
  } catch (error) {
    return {
      ok: false,
      status: 502,
      message:
        error instanceof Error
          ? `Could not reach ${creds.baseUrl}: ${error.message}`
          : `Could not reach ${creds.baseUrl}.`,
    };
  }

  if (response.status === 401 || response.status === 403) {
    return {
      ok: false,
      status: response.status,
      message: `Connected to ${creds.baseUrl}, but the API key was rejected (HTTP ${response.status}).`,
    };
  }

  if (response.status === 404 || response.ok) {
    return {
      ok: true,
      status: response.status,
      message: `Connected to ${creds.baseUrl} â€” API key accepted (HTTP ${response.status}).`,
    };
  }

  return {
    ok: false,
    status: response.status,
    message: `WhizPoint Checkout at ${creds.baseUrl} returned HTTP ${response.status}.`,
  };
}
