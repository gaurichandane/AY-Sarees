import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { adminConfig } from '../db/schema.ts';

const ADMIN_PIN_CONFIG_KEY = 'admin_pin_hash';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const MAX_FAILED_ATTEMPTS = 6;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

// Read signing secret from environment or generate an ephemeral CSPRNG key in memory
const SESSION_SECRET =
  process.env['ADMIN_SESSION_SECRET']?.trim() ||
  crypto.randomBytes(32).toString('hex');

interface AttemptRecord {
  count: number;
  resetAt: number;
}

const failedAttempts = new Map<string, AttemptRecord>();

export function isRateLimited(ip: string): boolean {
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failedAttempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

export function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS });
    return;
  }
  entry.count += 1;
}

export function clearFailedAttempts(ip: string): void {
  failedAttempts.delete(ip);
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPinAgainstHash(pin: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const derived = crypto.scryptSync(pin, salt, 64);
    const expected = Buffer.from(hexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function constantTimeStringMatch(input: string, target: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(target).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminPinConfigured(): Promise<boolean> {
  const envPin = process.env['ADMIN_PIN']?.trim();
  if (envPin && envPin.length > 0) return true;

  try {
    const rows = await db
      .select({ id: adminConfig.id })
      .from(adminConfig)
      .where(eq(adminConfig.key, ADMIN_PIN_CONFIG_KEY))
      .limit(1);
    return rows.length > 0;
  } catch (error) {
    console.error('Database admin config lookup failed:', error);
    throw new Error('Unable to verify admin setup status.', { cause: error });
  }
}

export async function verifyAdminPin(pin: string): Promise<boolean> {
  const candidate = pin.trim();
  if (!candidate) return false;

  const envPin = process.env['ADMIN_PIN']?.trim();
  if (envPin && envPin.length > 0) {
    return constantTimeStringMatch(candidate, envPin);
  }

  try {
    const rows = await db
      .select({ value: adminConfig.value })
      .from(adminConfig)
      .where(eq(adminConfig.key, ADMIN_PIN_CONFIG_KEY))
      .limit(1);

    const storedHash = rows[0]?.value;
    if (!storedHash) return false;
    return verifyPinAgainstHash(candidate, storedHash);
  } catch (error) {
    console.error('Database admin PIN verification failed:', error);
    throw new Error('Unable to verify admin passcode.', { cause: error });
  }
}

export async function claimInitialAdminPin(pin: string): Promise<boolean> {
  const envPin = process.env['ADMIN_PIN']?.trim();
  if (envPin && envPin.length > 0) {
    return false;
  }

  const hashed = hashPin(pin.trim());
  try {
    const inserted = await db
      .insert(adminConfig)
      .values({
        key: ADMIN_PIN_CONFIG_KEY,
        value: hashed,
      })
      .onConflictDoNothing({ target: adminConfig.key })
      .returning({ id: adminConfig.id });
    return inserted.length > 0;
  } catch (error) {
    console.error('Database initial admin PIN save failed:', error);
    throw new Error('Unable to configure admin passcode.', { cause: error });
  }
}

export function issueAdminSessionToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({
      scope: 'admin',
      exp: expiresAt,
      nonce: crypto.randomBytes(12).toString('hex'),
    }),
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${signature}`, expiresAt };
}

export function verifyAdminSessionToken(token: string): boolean {
  if (!token || !token.includes('.')) return false;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as { scope?: string; exp?: number };
    if (decoded.scope !== 'admin') return false;
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}
