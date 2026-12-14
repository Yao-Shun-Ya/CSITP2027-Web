interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const buckets = new Map<string, Bucket>();

export const MAX_BUCKETS = 50_000;

function pruneExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

/**
 * 单机内存限流。适用于当前 pm2 单实例部署；
 * 若未来改为多实例，需要替换为 Redis 等共享存储。
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  if (buckets.size > MAX_BUCKETS) {
    pruneExpired(now);
  }

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000),
    };
  }

  current.count += 1;
  return { allowed: true, remaining: limit - current.count, retryAfterSeconds: 0 };
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

interface TokenBucket {
  /** 当前可用令牌数（可以是小数：回填是连续的）。 */
  tokens: number;
  /** 上次回填的时间点。 */
  updatedAt: number;
}

export interface TokenBucketResult {
  allowed: boolean;
  remaining: number;
  /** 需要等多少秒才能拿到下一个令牌（仅 allowed=false 时有意义）。 */
  retryAfterSeconds: number;
}

const tokenBuckets = new Map<string, TokenBucket>();

/** 令牌桶不像固定窗口那样每轮清空：按当前回填速率算，已经回满的桶可以整体丢掉。 */
function pruneFullTokenBuckets(now: number, capacity: number, refillPerSecond: number): void {
  for (const [key, bucket] of tokenBuckets) {
    const refilled = bucket.tokens + ((now - bucket.updatedAt) / 1000) * refillPerSecond;
    if (refilled >= capacity) {
      tokenBuckets.delete(key);
    }
  }
}

/**
 * 令牌桶限流：桶容量 `capacity`，每秒回填 `refillPerSecond` 个令牌，
 * 每个请求消耗 1 个；桶空时拒绝并给出「多久后才有下一个令牌」。
 *
 * 为什么心跳用令牌桶而不是 checkRateLimit 的固定窗口：
 * 心跳在正常情况下是稀疏的（每人 30 秒一次），但页面刚打开、或同一出口 IP 下多个标签页
 * 会在几秒内连发几次。固定窗口要么把这种正常突发当成刷量，要么为了容忍突发把窗口上限
 * 抬得足够高、于是又给刷量留了口子。令牌桶把「平均速率」和「瞬时突发」分开控制：
 * 突发上限 = 容量，长期速率 = refillPerSecond，正好对应「心跳可以偶尔扎堆，但不能持续刷」。
 *
 * 与 `checkRateLimit` 一样是单机内存实现：pm2 单实例下成立，多实例需换 Redis。
 */
export function consumeToken(
  key: string,
  capacity: number,
  refillPerSecond: number,
  now = Date.now(),
): TokenBucketResult {
  const safeCapacity = Math.max(1, Math.trunc(capacity));
  const safeRefill = Math.max(0.0001, refillPerSecond);

  if (tokenBuckets.size > MAX_BUCKETS) {
    pruneFullTokenBuckets(now, safeCapacity, safeRefill);
  }

  const existing = tokenBuckets.get(key);

  if (!existing) {
    // 第一个请求把桶建满再立刻扣掉一个：容量 10 表示「最多允许 10 次突发」。
    tokenBuckets.set(key, { tokens: safeCapacity - 1, updatedAt: now });
    return { allowed: true, remaining: safeCapacity - 1, retryAfterSeconds: 0 };
  }

  const elapsedMs = now - existing.updatedAt;
  if (elapsedMs > 0) {
    existing.tokens = Math.min(safeCapacity, existing.tokens + (elapsedMs / 1000) * safeRefill);
    existing.updatedAt = now;
  }

  if (existing.tokens >= 1) {
    existing.tokens -= 1;
    return { allowed: true, remaining: Math.floor(existing.tokens), retryAfterSeconds: 0 };
  }

  return {
    allowed: false,
    remaining: 0,
    // 至少 1 秒：Retry-After 是整数秒，向上取整；回填速率很慢时不要给出 0 秒。
    retryAfterSeconds: Math.max(1, Math.ceil((1 - existing.tokens) / safeRefill)),
  };
}
