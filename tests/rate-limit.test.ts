import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkRateLimit, resetRateLimit } from '../lib/server/rate-limit';

function uniqueKey(name: string): string {
  return `${name}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
}

test('限流：窗口内逐次计数直到上限', () => {
  const key = uniqueKey('count');

  assert.deepEqual(checkRateLimit(key, 3, 1000, 0), {
    allowed: true,
    remaining: 2,
    retryAfterSeconds: 0,
  });
  assert.deepEqual(checkRateLimit(key, 3, 1000, 100), {
    allowed: true,
    remaining: 1,
    retryAfterSeconds: 0,
  });
  assert.deepEqual(checkRateLimit(key, 3, 1000, 200), {
    allowed: true,
    remaining: 0,
    retryAfterSeconds: 0,
  });
});

test('限流：超限拒绝并给出重试秒数', () => {
  const key = uniqueKey('reject');
  checkRateLimit(key, 2, 10_000, 0);
  checkRateLimit(key, 2, 10_000, 0);

  const blocked = checkRateLimit(key, 2, 10_000, 1000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 9);
});

test('限流：窗口过期后恢复计数', () => {
  const key = uniqueKey('expire');
  checkRateLimit(key, 1, 1000, 0);
  assert.equal(checkRateLimit(key, 1, 1000, 500).allowed, false);

  const afterWindow = checkRateLimit(key, 1, 1000, 1000);
  assert.equal(afterWindow.allowed, true);
  assert.equal(afterWindow.remaining, 0);
});

test('限流：resetRateLimit 清空桶', () => {
  const key = uniqueKey('reset');
  checkRateLimit(key, 1, 10_000, 0);
  assert.equal(checkRateLimit(key, 1, 10_000, 0).allowed, false);

  resetRateLimit(key);
  assert.equal(checkRateLimit(key, 1, 10_000, 0).allowed, true);
});

test('限流：不同 key 互相独立', () => {
  const first = uniqueKey('independent-a');
  const second = uniqueKey('independent-b');

  checkRateLimit(first, 1, 10_000, 0);
  assert.equal(checkRateLimit(first, 1, 10_000, 0).allowed, false);
  assert.equal(checkRateLimit(second, 1, 10_000, 0).allowed, true);
});
