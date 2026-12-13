import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { err, ok, type Result } from '../shared/result';
import { authorizeAdminToken, SESSION_COOKIE, type SessionPayload } from './session';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

export interface CookieReader {
  get(name: string): { value: string } | undefined;
}

export interface SessionCookieStore extends CookieReader {
  delete(name: string): void;
}

function deriveKey(
  plain: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
  keyLength: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(plain, salt, keyLength, { N: n, r, p }, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await deriveKey(plain, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P, KEY_LENGTH);
  return [
    'scrypt',
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString('hex'),
    derived.toString('hex'),
  ].join('$');
}

export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }

  const nRaw = parts[1];
  const rRaw = parts[2];
  const pRaw = parts[3];
  const saltHex = parts[4];
  const hashHex = parts[5];
  if (!nRaw || !rRaw || !pRaw || !saltHex || !hashHex) {
    return false;
  }

  const n = Number.parseInt(nRaw, 10);
  const r = Number.parseInt(rRaw, 10);
  const p = Number.parseInt(pRaw, 10);
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return false;
  }

  const expected = Buffer.from(hashHex, 'hex');
  if (expected.length === 0) {
    return false;
  }

  try {
    const derived = await deriveKey(plain, Buffer.from(saltHex, 'hex'), n, r, p, expected.length);
    if (derived.length !== expected.length) {
      return false;
    }
    return timingSafeEqual(derived, expected);
  } catch {
    // 存档串被改坏（参数非法）时按验证失败处理，避免把异常抛到调用方。
    return false;
  }
}

let cachedPlain: string | null = null;
let cachedHash: string | null = null;

export async function getAdminPasswordHash(): Promise<string | null> {
  const configured = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (configured) {
    return configured;
  }

  const plain = process.env.ADMIN_PASSWORD?.trim();
  if (!plain) {
    return null;
  }

  // scrypt 单次约几十毫秒，派生结果按明文缓存，避免每次登录重复计算。
  if (cachedPlain === plain && cachedHash) {
    return cachedHash;
  }

  const hash = await hashPassword(plain);
  cachedPlain = plain;
  cachedHash = hash;
  return hash;
}

export async function requireAdmin(cookieStore: CookieReader): Promise<Result<SessionPayload>> {
  const result = await authorizeAdminToken(cookieStore.get(SESSION_COOKIE)?.value);
  if (!result.ok) {
    return err(result.status === 403 ? 'FORBIDDEN' : 'UNAUTHORIZED', result.error);
  }
  return ok(result.session);
}
