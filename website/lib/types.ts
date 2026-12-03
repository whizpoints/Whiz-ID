export type UserRole = "USER" | "ADMIN";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  organization_name: string | null;
  password_hash: string;
  role: UserRole;
  email_verified: number;
  is_suspended: number;
  created_at: string;
  updated_at: string;
  license_status?: string | null;
  license_key?: string | null;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  organization_name: string | null;
  role: UserRole;
  email_verified: boolean;
  is_suspended: boolean;
  created_at: string;
}

export interface PlanRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price_kes: number;
  currency: string;
  max_seats: number;
  features_json: string | null;
  is_active: number;
  sort_order: number;
  created_at: string;
}

export interface ReleaseRow {
  id: string;
  version: string;
  filename: string;
  download_source_url: string;
  sha256_checksum: string;
  file_size_bytes: number;
  file_size_label: string;
  release_notes: string | null;
  is_active: number;
  is_latest: number;
  max_downloads_default: number;
  token_ttl_hours: number;
  created_at: string;
  updated_at: string;
}

export type OrderStatus =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED";

export interface OrderRow {
  id: string;
  user_id: string;
  plan_id: string;
  checkout_session_id: string | null;
  amount: number;
  currency: string;
  status: OrderStatus;
  payment_method: string | null;
  reference_number: string | null;
  metadata_json: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface LicenseRow {
  id: string;
  user_id: string;
  order_id: string;
  plan_id: string;
  license_key: string;
  max_seats: number;
  status: "ACTIVE" | "REVOKED";
  created_at: string;
}

export interface DownloadTokenRow {
  id: string;
  token: string;
  user_id: string;
  order_id: string;
  release_id: string;
  download_count: number;
  max_downloads: number;
  expires_at: string;
  is_revoked: number;
  last_downloaded_at: string | null;
  created_at: string;
}

export interface DownloadLogRow {
  id: string;
  download_token_id: string;
  user_id: string;
  release_id: string;
  ip_address: string | null;
  user_agent: string | null;
  downloaded_at: string;
}

export interface WebhookEventRow {
  id: string;
  session_id: string | null;
  event_type: string;
  signature_valid: number;
  payload_json: string;
  processed_at: string;
}

export interface ContactMessageRow {
  id: string;
  name: string;
  email: string;
  category: string;
  message: string;
  created_at: string;
}

export interface OrderWithMeta extends OrderRow {
  plan_name: string;
  user_name?: string;
  user_email?: string;
  user_phone?: string | null;
  organization_name?: string | null;
  license_key?: string | null;
  license_id?: string | null;
  license_status?: string | null;
  token_id?: string | null;
  token?: string | null;
  token_download_count?: number | null;
  token_max_downloads?: number | null;
  token_expires_at?: string | null;
  token_is_revoked?: number | null;
}

export function planFeatures(plan: PlanRow): string[] {
  if (!plan.features_json) return [];
  try {
    const parsed = JSON.parse(plan.features_json);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function toSafeUser(user: UserRow): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    organization_name: user.organization_name,
    role: user.role,
    email_verified: Boolean(user.email_verified),
    is_suspended: Boolean(user.is_suspended),
    created_at: user.created_at,
  };
}
