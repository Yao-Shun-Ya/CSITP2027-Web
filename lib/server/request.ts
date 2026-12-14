import { createHash, randomBytes } from 'node:crypto';
import type { DeviceKind, RequestMeta } from '../shared/types';

export interface HeaderReader {
  get(name: string): string | null;
}

let fallbackSalt: string | null = null;
let warnedAboutSalt = false;

function getIpSalt(): string {
  const configured = process.env.IP_SALT?.trim();
  if (configured) {
    return configured;
  }

  // 缺盐时退化为进程内随机盐：重启后哈希不可比，但至少不会把裸 IP 写进库。
  if (!fallbackSalt) {
    fallbackSalt = randomBytes(32).toString('hex');
  }
  if (!warnedAboutSalt) {
    warnedAboutSalt = true;
    console.warn('[request] IP_SALT 未配置，已使用进程内随机盐，IP 哈希在重启后不可比对。');
  }
  return fallbackSalt;
}

/**
 * 是否信任反代写入的 `X-Forwarded-For` / `X-Real-IP`。
 *
 * 默认**不信任**：`X-Forwarded-For` 是客户端可任意设置的请求头，只有请求确实经过
 * 一个会覆盖/追加它的可信反代（生产即 Caddy → 127.0.0.1:3000）时才有意义。
 * 生产必须在 `shared/.env.local` 里显式设置 `TRUST_PROXY=1`；本地/直连不设。
 *
 * 每次调用时读取环境变量（而不是模块加载时固化），便于测试与运行时排查。
 */
function trustProxyEnabled(): boolean {
  const raw = process.env.TRUST_PROXY?.trim().toLowerCase();
  return raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on';
}

/**
 * 取限流用的客户端标识。
 *
 * 安全口径（E-6）：
 * - `TRUST_PROXY=1`（生产：Caddy 反代，且 3000 只绑 127.0.0.1）时，取
 *   `x-forwarded-for` 的**最后一个**条目：Caddy 会把实际对端地址追加到列表末尾，
 *   前面的条目都可能是客户端伪造的；没有 XFF 时退回 `x-real-ip`。
 * - 未启用 `TRUST_PROXY` 时，**完全忽略** `x-forwarded-for` 与 `x-real-ip`。
 *   Next 的 route handler / proxy 拿不到对端 socket 地址（无法可靠判断“是否来自回环”），
 *   而 `Host` 同样是客户端可控的，不能作为信任依据。因此所有未信任来源统一归入
 *   `untrusted` 桶：直连伪造/轮换 XFF 只能撞同一个限流桶，不能再绕过限流与退避。
 *
 * 代价：未配置 `TRUST_PROXY=1` 时，所有访客共享一个桶（presence 10 次/分钟突发、
 * track 60 次/分钟、登录 5 次/15 分钟）。生产必须设置 `TRUST_PROXY=1`，见 docs/DEPLOY.md。
 */
export function getClientIp(headers: HeaderReader): string {
  if (trustProxyEnabled()) {
    const forwarded = headers.get('x-forwarded-for');
    if (forwarded) {
      const entries = forwarded
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean);
      const lastEntry = entries[entries.length - 1];
      if (lastEntry) {
        return lastEntry;
      }
    }

    const realIp = headers.get('x-real-ip')?.trim();
    if (realIp) {
      return realIp;
    }
  }

  return 'untrusted';
}

export function hashIp(ip: string): string {
  return createHash('sha256').update(`${ip}${getIpSalt()}`).digest('hex');
}

function detectDevice(userAgent: string | null): DeviceKind | null {
  if (!userAgent) {
    return null;
  }

  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/.test(ua)) {
    return 'tablet';
  }
  if (/mobi|iphone|ipod|android|windows phone/.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

function readHeader(headers: HeaderReader, name: string): string | null {
  const value = headers.get(name)?.trim();
  return value ? value : null;
}

export function getRequestMeta(headers: HeaderReader): RequestMeta {
  const ip = getClientIp(headers);
  return {
    ip,
    ipHash: hashIp(ip),
    country: readHeader(headers, 'cf-ipcountry') ?? readHeader(headers, 'x-vercel-ip-country'),
    region: readHeader(headers, 'x-vercel-ip-region'),
    device: detectDevice(headers.get('user-agent')),
    referrer: readHeader(headers, 'referer'),
  };
}

export type JsonBodyResult =
  | { ok: true; body: unknown }
  | { ok: false; reason: 'too_large' | 'invalid' };

/**
 * 带字节上限地读取并解析 JSON 请求体（E-9）。
 *
 * 先用 `Content-Length` 做 O(1) 预检（超限直接 413，不读 body），再对实际字节流
 * 边读边计数；缺少/伪造 `Content-Length`（chunked、长度写小）时由流式上限兜底，
 * 最多在内存里保留 `maxBytes + 1` 字节。超限返回 `too_large`，由调用方映射成 413。
 *
 * 注意：`content-length` 写大而实际 body 更小的情况也会被 413 拒绝——宁可误拒一个
 * 畸形请求，也不为它读入不确定大小的数据。
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<JsonBodyResult> {
  const declared = request.headers.get('content-length');
  if (declared !== null) {
    const trimmed = declared.trim();
    if (!/^\d+$/.test(trimmed)) {
      return { ok: false, reason: 'invalid' };
    }
    if (Number(trimmed) > maxBytes) {
      return { ok: false, reason: 'too_large' };
    }
  }

  const stream = request.body;
  if (stream === null) {
    return { ok: false, reason: 'invalid' };
  }

  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value === undefined || value.byteLength === 0) {
        continue;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // 取消失败不影响返回 413。
        }
        return { ok: false, reason: 'too_large' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: 'invalid' };
  }

  try {
    const text = new TextDecoder('utf-8').decode(Buffer.concat(chunks));
    if (text.trim().length === 0) {
      return { ok: false, reason: 'invalid' };
    }
    return { ok: true, body: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, reason: 'invalid' };
  }
}
