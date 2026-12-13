import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  authorizeAdminToken,
  createSessionToken,
  isSessionConfigured,
  SESSION_MAX_AGE,
  verifySessionToken,
} from '../lib/server/session';

const SECRET = 'a'.repeat(64);
let originalSecret: string | undefined;

before(() => {
  originalSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = SECRET;
});

after(() => {
  if (originalSecret === undefined) {
    delete process.env.SESSION_SECRET;
  } else {
    process.env.SESSION_SECRET = originalSecret;
  }
});

test('会话：签发后验签通过', async () => {
  const token = await createSessionToken();
  const payload = await verifySessionToken(token);

  assert.ok(payload);
  assert.equal(payload.sub, 'admin');
  assert.equal(payload.exp - payload.iat, SESSION_MAX_AGE * 1000);

  const authorized = await authorizeAdminToken(token);
  assert.equal(authorized.ok, true);
});

test('会话：篡改 payload 后验签失败', async () => {
  const token = await createSessionToken();
  const [encodedPayload, encodedSignature] = token.split('.');
  assert.ok(encodedPayload);
  assert.ok(encodedSignature);

  const tamperedPayload = Buffer.from(
    JSON.stringify({ sub: 'admin', iat: Date.now(), exp: Date.now() + 10 ** 12 }),
  ).toString('base64url');

  assert.equal(await verifySessionToken(`${tamperedPayload}.${encodedSignature}`), null);
  assert.equal(await verifySessionToken(`${encodedPayload}.${encodedSignature}x`), null);
  assert.equal(await verifySessionToken('not-a-token'), null);
  assert.equal(await verifySessionToken(undefined), null);
});

test('会话：过期令牌验签失败', async () => {
  const expired = await createSessionToken(Date.now() - SESSION_MAX_AGE * 1000 - 1000);
  assert.equal(await verifySessionToken(expired), null);

  const authorized = await authorizeAdminToken(expired);
  assert.equal(authorized.ok, false);
  if (!authorized.ok) {
    assert.equal(authorized.status, 401);
  }
});

test('会话：未配置 secret 时视为未配置', async () => {
  const saved = process.env.SESSION_SECRET;
  delete process.env.SESSION_SECRET;
  try {
    assert.equal(isSessionConfigured(), false);
    assert.equal(await verifySessionToken('whatever.whatever'), null);
    await assert.rejects(() => createSessionToken());
  } finally {
    process.env.SESSION_SECRET = saved;
  }

  assert.equal(isSessionConfigured(), true);
});

test('会话：secret 短于 32 字符视为未配置', () => {
  const saved = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = 'a'.repeat(31);
  try {
    assert.equal(isSessionConfigured(), false);
  } finally {
    process.env.SESSION_SECRET = saved;
  }
});
