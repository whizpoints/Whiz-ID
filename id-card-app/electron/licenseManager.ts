import * as crypto from 'crypto';
import * as os from 'os';
import * as fs from 'fs';
import { execFileSync } from 'child_process';
import { app } from 'electron';
import { LICENSE_PUBLIC_KEY_PEM } from './licensePublicKey.js';
import { readStoreJson, writeStoreJson, removeStoreJson } from './storageManager.js';

/**
 * Licensing for the desktop suite.
 *
 * Flow:
 *  - A purchased key is activated online against the ID website. The server
 *    records this PC (machine ID) as a seat and returns a short-lived,
 *    Ed25519-signed lease.
 *  - The app verifies the lease locally on every launch, so it keeps working
 *    offline until the lease expires (default 7 days).
 *  - Online validation refreshes the lease, enforces seat limits and picks up
 *    revocations. A revocation is persisted locally so going offline does not
 *    resurrect a revoked key.
 */

export type LicenseStatusKind =
  | 'active'
  | 'unactivated'
  | 'expired'
  | 'blocked';

export interface LicenseStatus {
  status: LicenseStatusKind;
  reason?: string;
  message?: string;
  licenseKey?: string;
  plan?: string;
  planName?: string;
  seats?: number;
  seatsUsed?: number;
  machineId: string;
  machineName: string;
  activatedAt?: string;
  expiresAt?: string;
  offlineDaysRemaining?: number;
  online: boolean;
  canRetry: boolean;
}

interface LeasePayload {
  v: number;
  key: string;
  mid: string;
  plan: string;
  seats: number;
  status: string;
  iat: number;
  exp: number;
  jti: string;
}

interface StoredLicenseState {
  version: 1;
  key: string;
  machineId: string;
  lease: string;
  leaseExpiresAt: string;
  plan?: string;
  planName?: string;
  seats?: number;
  seatsUsed?: number;
  activatedAt: string;
  lastSeenAt: string;
  blockedReason?: string | null;
  blockedAt?: string | null;
}

interface ServerGrant {
  ok: true;
  license: {
    key: string;
    plan: string;
    planName: string;
    seats: number;
    status: string;
  };
  activation: {
    id: string;
    machineId: string;
    seatsUsed: number;
    seatsTotal: number;
  };
  lease: string;
  issuedAt: string;
  expiresAt: string;
}

const STORE_NAME = 'license';
const STATE_VERSION = 1;
const CLOCK_TOLERANCE_MS = 6 * 60 * 60 * 1000;
const LAST_SEEN_WRITE_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Base URL of the licensing site. Override with WHIZPOINT_LICENSE_API for
 * staging or local development (for example http://localhost:3000).
 */
export const LICENSE_API_BASE = (
  process.env.WHIZPOINT_LICENSE_API || 'https://api.whizpoint.app'
).replace(/\/+$/, '');

export const LICENSE_DEV_BYPASS =
  process.env.WHIZPOINT_LICENSE_DEV_BYPASS === '1';

let cachedMachineId: string | null = null;

function readWindowsMachineGuid(): string | null {
  if (process.platform !== 'win32') return null;
  try {
    const output = execFileSync(
      'reg',
      ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'],
      { encoding: 'utf8', windowsHide: true, timeout: 5000 }
    );
    const match = /MachineGuid\s+REG_SZ\s+([0-9a-fA-F-]+)/.exec(output);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function readUnixMachineId(): string | null {
  for (const candidate of ['/etc/machine-id', '/var/lib/dbus/machine-id']) {
    try {
      const value = fs.readFileSync(candidate, 'utf8').trim();
      if (value) return value;
    } catch {
      // try the next source
    }
  }
  return null;
}

export function getMachineId(): string {
  if (cachedMachineId) return cachedMachineId;

  const hardware =
    readWindowsMachineGuid() ||
    readUnixMachineId() ||
    `${os.hostname()}|${os.platform()}|${os.arch()}|${os.cpus()[0]?.model || ''}`;

  cachedMachineId = `mid_${crypto
    .createHash('sha256')
    .update(`whizpoint-id:${hardware}`)
    .digest('hex')
    .slice(0, 32)}`;
  return cachedMachineId;
}

export function getMachineName(): string {
  return os.hostname() || 'Windows PC';
}

async function readState(): Promise<StoredLicenseState | null> {
  try {
    const raw = await readStoreJson(STORE_NAME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredLicenseState;
    if (!parsed || parsed.version !== STATE_VERSION || !parsed.lease || !parsed.key) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function writeState(state: StoredLicenseState): Promise<void> {
  await writeStoreJson(STORE_NAME, JSON.stringify(state, null, 2));
}

async function clearState(): Promise<void> {
  await removeStoreJson(STORE_NAME);
}

function decodeLease(lease: string): LeasePayload | null {
  const parts = String(lease || '').split('.');
  if (parts.length !== 2) return null;

  try {
    const body = Buffer.from(parts[0], 'base64url');
    const signature = Buffer.from(parts[1], 'base64url');
    const publicKey = crypto.createPublicKey(LICENSE_PUBLIC_KEY_PEM);
    const valid = crypto.verify(null, body, publicKey, signature);
    if (!valid) return null;

    const payload = JSON.parse(body.toString('utf8')) as LeasePayload;
    if (!payload || payload.v !== 1 || payload.status !== 'ACTIVE') return null;
    if (!payload.key || !payload.mid || !Number.isFinite(payload.exp)) return null;
    return payload;
  } catch {
    return null;
  }
}

function baseStatus(overrides: Partial<LicenseStatus> = {}): LicenseStatus {
  return {
    status: 'unactivated',
    machineId: getMachineId(),
    machineName: getMachineName(),
    online: false,
    canRetry: true,
    ...overrides,
  };
}

function stateToActiveStatus(
  state: StoredLicenseState,
  payload: LeasePayload,
  online: boolean
): LicenseStatus {
  const remainingMs = payload.exp * 1000 - Date.now();
  return baseStatus({
    status: 'active',
    licenseKey: state.key,
    plan: state.plan || payload.plan,
    planName: state.planName,
    seats: state.seats || payload.seats,
    seatsUsed: state.seatsUsed,
    activatedAt: state.activatedAt,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
    offlineDaysRemaining: Math.max(0, Math.ceil(remainingMs / 86_400_000)),
    online,
  });
}

async function evaluateLocalState(): Promise<LicenseStatus> {
  if (LICENSE_DEV_BYPASS) {
    return baseStatus({
      status: 'active',
      message: 'Development bypass is enabled.',
      online: false,
      canRetry: false,
      plan: 'dev',
      planName: 'Development build',
      seats: 999,
      seatsUsed: 1,
      offlineDaysRemaining: 999,
    });
  }

  const state = await readState();
  if (!state) return baseStatus();

  if (state.machineId !== getMachineId()) {
    return baseStatus({
      status: 'blocked',
      reason: 'MACHINE_MISMATCH',
      message:
        'This license file belongs to a different PC. Activate the key on this machine.',
      canRetry: false,
    });
  }

  const now = Date.now();
  const lastSeen = Date.parse(state.lastSeenAt || '');
  if (Number.isFinite(lastSeen) && now + CLOCK_TOLERANCE_MS < lastSeen) {
    return baseStatus({
      status: 'blocked',
      reason: 'CLOCK_ROLLBACK',
      message:
        'The system clock has moved backwards. Connect to the internet and restart the app to revalidate the license.',
      licenseKey: state.key,
      canRetry: true,
    });
  }

  const payload = decodeLease(state.lease);
  if (!payload || payload.mid !== state.machineId || payload.key !== state.key) {
    return baseStatus({
      status: 'blocked',
      reason: 'INVALID_LEASE',
      message:
        'The local license file is damaged. Connect to the internet and revalidate, or re-enter your key.',
      licenseKey: state.key,
      canRetry: true,
    });
  }

  if (state.blockedReason) {
    return baseStatus({
      status: 'blocked',
      reason: state.blockedReason,
      message:
        state.blockedReason === 'LICENSE_REVOKED'
          ? 'This license has been revoked. Contact id@whizpoint.app if you believe this is a mistake.'
          : state.blockedReason === 'ACCOUNT_SUSPENDED'
            ? 'The account that owns this license is suspended.'
            : state.blockedReason === 'NOT_ACTIVATED'
              ? 'This PC is no longer activated for the license. Re-enter your key to activate it again.'
              : 'This license is no longer valid for this PC. Connect to the internet to revalidate.',
      licenseKey: state.key,
      plan: state.plan,
      planName: state.planName,
      seats: state.seats,
      canRetry: true,
    });
  }

  if (payload.exp * 1000 <= now) {
    return baseStatus({
      status: 'expired',
      reason: 'LEASE_EXPIRED',
      message:
        'The offline license window has expired. Connect to the internet and reopen the app to renew it.',
      licenseKey: state.key,
      plan: state.plan,
      planName: state.planName,
      seats: state.seats,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      canRetry: true,
    });
  }

  if (now > lastSeen + LAST_SEEN_WRITE_MS) {
    state.lastSeenAt = new Date(now).toISOString();
    await writeState(state).catch(() => {});
  }

  return stateToActiveStatus(state, payload, false);
}

async function postJson(
  pathName: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: any }> {
  const response = await fetch(`${LICENSE_API_BASE}${pathName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

function isHardRejection(status: number, code: string | undefined): boolean {
  if (status === 401 || status === 403 || status === 404 || status === 409) return true;
  if (!code) return status >= 400 && status < 500;
  return [
    'LICENSE_REVOKED',
    'ACCOUNT_SUSPENDED',
    'ORDER_NOT_PAID',
    'LICENSE_NOT_FOUND',
    'NOT_ACTIVATED',
    'SEAT_LIMIT',
    'INVALID_LICENSE_KEY',
  ].includes(code);
}

async function applyGrant(grant: ServerGrant): Promise<LicenseStatus> {
  const payload = decodeLease(grant.lease);
  if (!payload) {
    throw new Error(
      'The licensing server returned a lease this build cannot verify. Update the app and try again.'
    );
  }

  const machineId = getMachineId();
  if (payload.mid !== machineId) {
    throw new Error('The licensing server returned a lease for a different PC.');
  }

  const now = new Date().toISOString();
  const previous = await readState();
  const state: StoredLicenseState = {
    version: STATE_VERSION,
    key: grant.license.key,
    machineId,
    lease: grant.lease,
    leaseExpiresAt: grant.expiresAt,
    plan: grant.license.plan,
    planName: grant.license.planName,
    seats: grant.license.seats,
    seatsUsed: grant.activation.seatsUsed,
    activatedAt:
      previous && previous.key === grant.license.key
        ? previous.activatedAt
        : now,
    lastSeenAt: now,
    blockedReason: null,
    blockedAt: null,
  };

  await writeState(state);
  return stateToActiveStatus(state, payload, true);
}

function rejectionStatus(
  data: any,
  fallback: string
): LicenseStatus {
  const code = typeof data?.code === 'string' ? data.code : undefined;
  return baseStatus({
    status: code === 'LICENSE_REVOKED' || code === 'ACCOUNT_SUSPENDED' ? 'blocked' : 'unactivated',
    reason: code,
    message:
      (typeof data?.error === 'string' && data.error) ||
      fallback,
    licenseKey: typeof data?.license_key === 'string' ? data.license_key : undefined,
    canRetry: true,
  });
}

async function markBlocked(reason: string): Promise<void> {
  const state = await readState();
  if (!state) return;
  state.blockedReason = reason;
  state.blockedAt = new Date().toISOString();
  await writeState(state).catch(() => {});
}

export async function activateWithKey(rawKey: string): Promise<LicenseStatus> {
  const key = String(rawKey || '').trim().toUpperCase();
  if (!/^WID-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(key)) {
    return baseStatus({
      status: 'unactivated',
      reason: 'INVALID_LICENSE_KEY',
      message: 'Enter a valid key in the form WID-XXXX-XXXX-XXXX-XXXX.',
    });
  }

  let result;
  try {
    result = await postJson('/api/license/activate', {
      license_key: key,
      machine_id: getMachineId(),
      machine_name: getMachineName(),
      app_version: app.getVersion(),
    });
  } catch {
    return baseStatus({
      status: 'unactivated',
      reason: 'NETWORK',
      message:
        'Could not reach the licensing server. Check your internet connection and try again.',
    });
  }

  if (!result.ok) {
    return rejectionStatus(result.data, 'Could not activate this license.');
  }

  try {
    return await applyGrant(result.data as ServerGrant);
  } catch (error) {
    return baseStatus({
      status: 'unactivated',
      reason: 'BAD_LEASE',
      message:
        error instanceof Error
          ? error.message
          : 'Could not verify the license lease.',
    });
  }
}

/**
 * Revalidate against the server. Hard rejections (revoked, suspended, seat
 * limit) lock the app immediately; network or server errors fall back to the
 * signed offline lease.
 */
export async function refreshLicense(): Promise<LicenseStatus> {
  if (LICENSE_DEV_BYPASS) return evaluateLocalState();

  const state = await readState();
  if (!state) return baseStatus();

  let result;
  try {
    result = await postJson('/api/license/validate', {
      license_key: state.key,
      machine_id: getMachineId(),
      machine_name: getMachineName(),
      app_version: app.getVersion(),
    });
  } catch {
    return evaluateLocalState();
  }

  if (!result.ok) {
    const code = typeof result.data?.code === 'string' ? result.data.code : undefined;
    if (isHardRejection(result.status, code)) {
      if (
        code === 'LICENSE_REVOKED' ||
        code === 'ACCOUNT_SUSPENDED' ||
        code === 'ORDER_NOT_PAID' ||
        code === 'NOT_ACTIVATED'
      ) {
        await markBlocked(code);
      }
      return rejectionStatus(result.data, 'The license is no longer valid.');
    }
    return evaluateLocalState();
  }

  try {
    return await applyGrant(result.data as ServerGrant);
  } catch {
    return evaluateLocalState();
  }
}

export async function getLicenseStatus(): Promise<LicenseStatus> {
  return evaluateLocalState();
}

export async function deactivateCurrentPc(): Promise<LicenseStatus> {
  const state = await readState();
  if (!state) return baseStatus();

  let result;
  try {
    result = await postJson('/api/license/deactivate', {
      license_key: state.key,
      machine_id: getMachineId(),
    });
  } catch {
    return baseStatus({
      status: 'active',
      reason: 'NETWORK',
      message:
        'Could not reach the licensing server. Connect to the internet to release this seat.',
      licenseKey: state.key,
      plan: state.plan,
      planName: state.planName,
      seats: state.seats,
      canRetry: true,
    });
  }

  if (!result.ok && result.data?.code !== 'NOT_ACTIVATED') {
    return baseStatus({
      status: 'active',
      reason: typeof result.data?.code === 'string' ? result.data.code : 'DEACTIVATE_FAILED',
      message:
        (typeof result.data?.error === 'string' && result.data.error) ||
        'Could not release this seat. Try again shortly.',
      licenseKey: state.key,
      plan: state.plan,
      planName: state.planName,
      seats: state.seats,
      canRetry: true,
    });
  }

  await clearState();
  return baseStatus();
}

export async function getLicenseMachineInfo(): Promise<{
  machineId: string;
  machineName: string;
  apiBase: string;
  appVersion: string;
}> {
  return {
    machineId: getMachineId(),
    machineName: getMachineName(),
    apiBase: LICENSE_API_BASE,
    appVersion: app.getVersion(),
  };
}
