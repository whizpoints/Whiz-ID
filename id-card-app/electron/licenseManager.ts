import * as crypto from 'crypto';
import * as os from 'os';
import * as fs from 'fs';
import { execFileSync } from 'child_process';
import { app, safeStorage } from 'electron';
import { LICENSE_PUBLIC_KEY_PEM } from './licensePublicKey.js';
import {
  readStoreBinary,
  writeStoreBinary,
  removeStoreBinary,
  readStoreJson,
  removeStoreJson,
} from './storageManager.js';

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
  /** Masked for display; the full key never leaves the main process. */
  licenseKeyMasked?: string;
  plan?: string;
  planName?: string;
  seats?: number;
  seatsUsed?: number;
  accountEmailMasked?: string;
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
  accountEmailMasked?: string;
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
  account?: {
    emailMasked?: string;
  };
  lease: string;
  issuedAt: string;
  expiresAt: string;
}

const STORE_NAME = 'license';
const STATE_VERSION = 1;
const STATE_MAGIC = Buffer.from('WPL2', 'ascii');
const LEGACY_STATE_MAGIC = Buffer.from('WPL1', 'ascii');
const STATE_FORMAT_VERSION = 1;
const METHOD_MACHINE = 0;
const METHOD_SAFE_STORAGE = 1;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const SEALED_HEADER_BYTES = STATE_MAGIC.length + 2;
const MACHINE_BODY_HEADER = SALT_BYTES + IV_BYTES + TAG_BYTES;
const CLOCK_TOLERANCE_MS = 6 * 60 * 60 * 1000;
const LAST_SEEN_WRITE_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;

const DEFAULT_LICENSE_API = 'https://api.whizpoint.app';

/**
 * A packaged installer always talks to the production licensing host. The
 * environment override exists for local development only, so a distributed
 * build cannot be redirected to a different server or a dev bypass.
 */
export const LICENSE_API_BASE = (
  !app.isPackaged && process.env.WHIZPOINT_LICENSE_API
    ? process.env.WHIZPOINT_LICENSE_API
    : DEFAULT_LICENSE_API
).replace(/\/+$/, '');

export const LICENSE_DEV_BYPASS =
  !app.isPackaged && process.env.WHIZPOINT_LICENSE_DEV_BYPASS === '1';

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

function stateKey(salt: Buffer): Buffer {
  return crypto.scryptSync(
    `whizpoint-id|${getMachineId()}|${os.platform()}|${os.arch()}|license-v1`,
    salt,
    32
  );
}

function isValidStoredState(value: unknown): value is StoredLicenseState {
  const candidate = value as StoredLicenseState | null;
  return Boolean(
    candidate &&
      candidate.version === STATE_VERSION &&
      typeof candidate.key === 'string' &&
      typeof candidate.machineId === 'string' &&
      typeof candidate.lease === 'string'
  );
}

function safeStorageReady(): boolean {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

function sealForMachine(plaintext: Buffer): Buffer {
  const salt = crypto.randomBytes(SALT_BYTES);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', stateKey(salt), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([salt, iv, cipher.getAuthTag(), ciphertext]);
}

function openForMachine(body: Buffer): Buffer {
  if (body.length <= MACHINE_BODY_HEADER) {
    throw new Error('License body is truncated.');
  }
  const saltStart = 0;
  const ivStart = saltStart + SALT_BYTES;
  const tagStart = ivStart + IV_BYTES;
  const cipherStart = tagStart + TAG_BYTES;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    stateKey(body.subarray(saltStart, ivStart)),
    body.subarray(ivStart, tagStart)
  );
  decipher.setAuthTag(body.subarray(tagStart, cipherStart));
  return Buffer.concat([
    decipher.update(body.subarray(cipherStart)),
    decipher.final(),
  ]);
}

/** Older WPL1 blobs used a header with a single format byte. */
function openLegacyV1(blob: Buffer): Buffer {
  const saltStart = LEGACY_STATE_MAGIC.length + 1;
  const ivStart = saltStart + SALT_BYTES;
  const tagStart = ivStart + IV_BYTES;
  const cipherStart = tagStart + TAG_BYTES;
  if (blob.length <= cipherStart) throw new Error('Legacy body is truncated.');
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    stateKey(blob.subarray(saltStart, ivStart)),
    blob.subarray(ivStart, tagStart)
  );
  decipher.setAuthTag(blob.subarray(tagStart, cipherStart));
  return Buffer.concat([
    decipher.update(blob.subarray(cipherStart)),
    decipher.final(),
  ]);
}

function parseState(plaintext: Buffer): StoredLicenseState | null {
  try {
    const parsed = JSON.parse(plaintext.toString('utf8'));
    return isValidStoredState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * The state is sealed in a binary container, never JSON on disk.
 *
 *  - Preferred: the OS keystore (DPAPI / Keychain / libsecret) binds the blob
 *    to this user and machine, so copying it elsewhere cannot be decrypted.
 *  - Fallback: AES-256-GCM with a key derived from this PC's machine ID. The
 *    container is authenticated, so editing the machine ID, lease, clock
 *    marker or revocation flag invalidates it and the app fails closed.
 */
async function writeState(state: StoredLicenseState): Promise<void> {
  const plaintext = Buffer.from(JSON.stringify(state), 'utf8');
  let method = METHOD_MACHINE;
  let body: Buffer;

  if (safeStorageReady()) {
    try {
      body = safeStorage.encryptString(plaintext.toString('utf8'));
      method = METHOD_SAFE_STORAGE;
    } catch {
      body = sealForMachine(plaintext);
    }
  } else {
    body = sealForMachine(plaintext);
  }

  const blob = Buffer.concat([
    STATE_MAGIC,
    Buffer.from([STATE_FORMAT_VERSION, method]),
    body,
  ]);
  await writeStoreBinary(STORE_NAME, blob);
}

async function loadState(): Promise<{
  state: StoredLicenseState | null;
  tampered: boolean;
}> {
  let blob: Buffer | null = null;
  try {
    blob = await readStoreBinary(STORE_NAME);
  } catch {
    blob = null;
  }

  if (!blob) {
    // One-time migration from the old plaintext JSON store.
    let legacy: string | null = null;
    try {
      legacy = await readStoreJson(STORE_NAME);
    } catch {
      legacy = null;
    }
    if (!legacy) return { state: null, tampered: false };

    try {
      const parsed = JSON.parse(legacy);
      if (isValidStoredState(parsed)) {
        await writeState(parsed);
        await removeStoreJson(STORE_NAME).catch(() => {});
        return { state: parsed, tampered: false };
      }
    } catch {
      // fall through to the tamper branch
    }
    await removeStoreJson(STORE_NAME).catch(() => {});
    return { state: null, tampered: true };
  }

  // Migrate the short-lived WPL1 container if it is still on disk.
  if (blob.subarray(0, LEGACY_STATE_MAGIC.length).equals(LEGACY_STATE_MAGIC)) {
    try {
      const state = parseState(openLegacyV1(blob));
      if (!state) return { state: null, tampered: true };
      await writeState(state).catch(() => {});
      return { state, tampered: false };
    } catch {
      return { state: null, tampered: true };
    }
  }

  if (
    blob.length <= SEALED_HEADER_BYTES ||
    !blob.subarray(0, STATE_MAGIC.length).equals(STATE_MAGIC) ||
    blob[STATE_MAGIC.length] !== STATE_FORMAT_VERSION
  ) {
    return { state: null, tampered: true };
  }

  const method = blob[STATE_MAGIC.length + 1];
  const body = blob.subarray(SEALED_HEADER_BYTES);

  try {
    let plaintext: Buffer;
    if (method === METHOD_SAFE_STORAGE) {
      if (!safeStorageReady()) return { state: null, tampered: true };
      plaintext = Buffer.from(safeStorage.decryptString(body), 'utf8');
    } else if (method === METHOD_MACHINE) {
      plaintext = openForMachine(body);
    } else {
      return { state: null, tampered: true };
    }

    const state = parseState(plaintext);
    if (!state) return { state: null, tampered: true };
    return { state, tampered: false };
  } catch {
    return { state: null, tampered: true };
  }
}

async function readState(): Promise<StoredLicenseState | null> {
  return (await loadState()).state;
}

async function clearState(): Promise<void> {
  await removeStoreBinary(STORE_NAME).catch(() => {});
  await removeStoreJson(STORE_NAME).catch(() => {});
}

/** Display helper: the full key stays inside the main process. */
export function maskLicenseKey(key: string): string {
  const match = /^WID-([A-F0-9]{4})-([A-F0-9]{4})-([A-F0-9]{4})-([A-F0-9]{4})$/.exec(
    String(key || '').trim().toUpperCase()
  );
  return match ? `WID-••••-••••-••••-${match[4]}` : 'WID-••••-••••-••••-••••';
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
    licenseKeyMasked: maskLicenseKey(state.key),
    plan: state.plan || payload.plan,
    planName: state.planName,
    seats: state.seats || payload.seats,
    seatsUsed: state.seatsUsed,
    accountEmailMasked: state.accountEmailMasked,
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

  const { state, tampered } = await loadState();
  if (tampered) {
    return baseStatus({
      status: 'blocked',
      reason: 'STORAGE_TAMPERED',
      message:
        'The local license store could not be verified. Connect to the internet and re-enter your license key to restore this PC.',
      canRetry: true,
    });
  }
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
      licenseKeyMasked: maskLicenseKey(state.key),
      accountEmailMasked: state.accountEmailMasked,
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
      licenseKeyMasked: maskLicenseKey(state.key),
      accountEmailMasked: state.accountEmailMasked,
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
      licenseKeyMasked: maskLicenseKey(state.key),
      accountEmailMasked: state.accountEmailMasked,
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
      licenseKeyMasked: maskLicenseKey(state.key),
      accountEmailMasked: state.accountEmailMasked,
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
    accountEmailMasked:
      grant.account?.emailMasked || previous?.accountEmailMasked,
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

  const { state, tampered } = await loadState();
  if (tampered) {
    return baseStatus({
      status: 'blocked',
      reason: 'STORAGE_TAMPERED',
      message:
        'The local license store could not be verified. Connect to the internet and re-enter your license key to restore this PC.',
      canRetry: true,
    });
  }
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
  const { state, tampered } = await loadState();
  if (tampered) {
    await clearState();
    return baseStatus();
  }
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
      licenseKeyMasked: maskLicenseKey(state.key),
      accountEmailMasked: state.accountEmailMasked,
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
      licenseKeyMasked: maskLicenseKey(state.key),
      accountEmailMasked: state.accountEmailMasked,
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
