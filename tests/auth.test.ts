import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  getAdminPasswordHash,
  hashPassword,
  requireAdmin,
  verifyPassword,
  type CookieReader,
} from '../lib/server/auth';
import { createSessionToken, SESSION_COOKIE } from '../lib/server/session';
import { ERROR_STATUS } from '../lib/shared/result';

const SECRET = 'b'.repeat(64);
let originalSecret: string | undefined;
let originalPassword: string | undefined;
let originalHash: string | undefined;

before(() => {
  originalSecret = process.env.SESSION_SECRET;
  originalPassword = process.env.ADMIN_PASSWORD;
  originalHash = process.env.ADMIN_PASSWORD_HASH;
  process.env.SESSION_SECRET = SECRET;
  process.env.ADMIN_PASSWORD = 'correct-horse-battery-staple';
  delete process.env.ADMIN_PASSWORD_HASH;
});

after(() => {
  if (originalSecret === undefined) {
    delete process.env.SESSION_SECRET;
  } else {
    process.env.SESSION_SECRET = originalSecret;
  }
  if (originalPassword === undefined) {
    delete process.env.ADMIN_PASSWORD;
  } else {
    process.env.ADMIN_PASSWORD = originalPassword;
  }
  if (originalHash === undefined) {
    delete process.env.ADMIN_PASSWORD_HASH;
  } else {
    process.env.ADMIN_PASSWORD_HASH = originalHash;
  }
});

function cookieStore(value?: string): CookieReader {
  return {
    get(name: string) {
      return name === SESSION_COOKIE && value ? { value } : undefined;
    },
  };
}

test('口令：hash/verify 往返正确，错误口令失败', async () => {
  const hash = await hashPassword('s3cret-passphrase');
  assert.match(hash, /^scrypt\$\d+\$\d+\$\d+\$[0-9a-f]+\$[0-9a-f]+$/);

  assert.equal(await verifyPassword('s3cret-passphrase', hash), true);
  assert.equal(await verifyPassword('wrong-passphrase', hash), false);
  assert.equal(await verifyPassword('s3cret-passphrase', 'garbage'), false);
  assert.equal(await verifyPassword('s3cret-passphrase', 'scrypt$16384$8$1$00$00'), false);
});

test('口令：随机盐使两次哈希不同', async () => {
  const first = await hashPassword('same-input');
  const second = await hashPassword('same-input');

  assert.notEqual(first, second);
  assert.equal(await verifyPassword('same-input', first), true);
  assert.equal(await verifyPassword('same-input', second), true);
});

test('口令：ADMIN_PASSWORD 现场派生，ADMIN_PASSWORD_HASH 优先', async () => {
  const derived = await getAdminPasswordHash();
  assert.ok(derived);
  assert.equal(await verifyPassword('correct-horse-battery-staple', derived), true);

  process.env.ADMIN_PASSWORD_HASH = 'scrypt$16384$8$1$aa$bb';
  try {
    assert.equal(await getAdminPasswordHash(), 'scrypt$16384$8$1$aa$bb');
  } finally {
    delete process.env.ADMIN_PASSWORD_HASH;
  }
});

test('鉴权：无 cookie 返回 401', async () => {
  const result = await requireAdmin(cookieStore());

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error.code, 'UNAUTHORIZED');
    assert.equal(ERROR_STATUS[result.error.code], 401);
  }
});

test('鉴权：无效令牌返回 401，有效令牌通过', async () => {
  const invalid = await requireAdmin(cookieStore('forged.token'));
  assert.equal(invalid.ok, false);

  const token = await createSessionToken();
  const valid = await requireAdmin(cookieStore(token));
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.sub, 'admin');
  }
});
