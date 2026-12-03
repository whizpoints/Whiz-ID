import { z } from "zod";

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Normalize Kenyan mobile numbers to +2547XXXXXXXX / +2541XXXXXXXX.
 * Accepts 07..., 01..., 254..., +254..., and numbers with spaces/dashes.
 */
export function normalizeKenyaPhone(value: string): string | null {
  const raw = value.trim().replace(/[\s().-]/g, "");
  if (!raw) return null;

  let digits = raw.replace(/^\+/, "");
  if (digits.startsWith("254")) {
    digits = digits.slice(3);
  } else if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (!/^[17]\d{8}$/.test(digits)) return null;
  return `+254${digits}`;
}

export function displayPhone(value: string | null | undefined): string {
  if (!value) return "—";
  const normalized = normalizeKenyaPhone(value);
  if (!normalized) return value;
  const digits = normalized.slice(4);
  return `+254 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Password is too long.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/\d/, "Include at least one number.");

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name.").max(120),
    email: z.string().trim().email("Enter a valid email address.").max(254),
    phone: z.string().trim().max(30).optional().or(z.literal("")),
    organization_name: z
      .string()
      .trim()
      .max(160, "Organization name is too long.")
      .optional()
      .or(z.literal("")),
    password,
    confirm_password: z.string(),
    accept_terms: z.union([z.literal("on"), z.literal("true"), z.boolean()]).optional(),
  })
  .refine((data) => data.password === data.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  })
  .refine(
    (data) => !data.phone || normalizeKenyaPhone(data.phone) !== null,
    { path: ["phone"], message: "Use a valid Kenyan mobile number." }
  );

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(32, "Reset token is invalid."),
    password,
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });

export const checkoutSchema = z.object({
  plan_id: z.string().min(1, "Choose a license plan."),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  category: z.enum([
    "Pre-Sales / License Purchase",
    "Payment & Unique Download Link",
    "Epson Printer Calibration",
    "Bug Report",
    "Other",
  ]),
  message: z.string().trim().min(20, "Add at least 20 characters.").max(5000),
  website: z.string().max(0).optional().or(z.literal("")),
});

export const adminReleaseSchema = z.object({
  id: z.string().optional(),
  version: z.string().trim().min(1).max(40),
  filename: z.string().trim().min(1).max(220),
  download_source_url: z.string().trim().url("Enter a valid private upstream URL."),
  sha256_checksum: z
    .string()
    .trim()
    .regex(/^[A-Fa-f0-9]{64}$/, "SHA-256 must be 64 hexadecimal characters."),
  file_size_bytes: z.coerce.number().int().positive(),
  file_size_label: z.string().trim().min(1).max(30),
  release_notes: z.string().max(20000).optional().or(z.literal("")),
  is_active: z.coerce.boolean().optional(),
  is_latest: z.coerce.boolean().optional(),
  max_downloads_default: z.coerce.number().int().min(1).max(50),
  token_ttl_hours: z.coerce.number().int().min(1).max(720),
});

export const adminPlanSchema = z.object({
  id: z.string().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and hyphens."),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(600).optional().or(z.literal("")),
  price_kes: z.coerce.number().int().min(1).max(10_000_000),
  max_seats: z.coerce.number().int().min(1).max(100000),
  features: z.string().max(8000).optional().or(z.literal("")),
  is_active: z.coerce.boolean().optional(),
  sort_order: z.coerce.number().int().min(0).max(10000),
});

export const adminUserActionSchema = z.object({
  user_id: z.string().min(1),
  action: z.enum([
    "verify",
    "unverify",
    "suspend",
    "unsuspend",
    "grant_license",
    "revoke_license",
    "restore_license",
  ]),
  plan_id: z.string().optional(),
});

export const adminOrderActionSchema = z.object({
  order_id: z.string().min(1),
  token_id: z.string().optional(),
  action: z.enum([
    "revoke",
    "reset",
    "reissue",
    "revoke_license",
    "restore_license",
  ]),
});

const machineId = z
  .string()
  .trim()
  .min(8, "Machine ID is invalid.")
  .max(200)
  .regex(/^[A-Za-z0-9._:-]+$/, "Machine ID is invalid.");

export const licenseActivateSchema = z.object({
  license_key: z.string().trim().min(8).max(64),
  machine_id: machineId,
  machine_name: z.string().trim().max(200).optional().or(z.literal("")),
  app_version: z.string().trim().max(40).optional().or(z.literal("")),
});

export const licenseValidateSchema = z.object({
  license_key: z.string().trim().min(8).max(64),
  machine_id: machineId,
  machine_name: z.string().trim().max(200).optional().or(z.literal("")),
  app_version: z.string().trim().max(40).optional().or(z.literal("")),
});

export const licenseDeactivateSchema = z.object({
  license_key: z.string().trim().min(8).max(64),
  machine_id: machineId,
});

export const adminSettingsSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("simulate-webhook"),
    payload: z.string().min(2).max(20000),
  }),
  z.object({
    action: z.literal("test-email"),
    to: z.string().trim().email().optional(),
  }),
  z.object({
    action: z.literal("db-check"),
  }),
  z.object({
    action: z.literal("download-policy"),
    require_session: z.coerce.boolean(),
  }),
  z.object({
    action: z.literal("checkout-config"),
    base_url: z.string().trim().url("Enter a valid WhizPoint Checkout base URL."),
    api_key: z.string().trim().max(500).optional(),
    webhook_secret: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("test-checkout"),
  }),
]);

export function zodError(error: z.ZodError): string {
  return error.issues[0]?.message || "Please check the submitted values.";
}

export function formatKes(amount: number): string {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace("Ksh", "KES")
    .replace("KES\u00a0", "KES ");
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Africa/Nairobi",
  }).format(date);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function maskEmail(value: string | null | undefined): string {
  if (!value) return "not configured";
  const [name, domain] = value.split("@");
  if (!domain) return "configured";
  return `${name.slice(0, 2)}${"•".repeat(Math.max(2, name.length - 2))}@${domain}`;
}

export function maskSecret(value: string | null | undefined): string {
  if (!value) return "not configured";
  if (value.length <= 8) return "configured";
  return `${value.slice(0, 4)}${"•".repeat(12)}${value.slice(-4)}`;
}

export function safeJsonParse<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
