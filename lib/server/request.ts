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
 * 取限流用的客户端标识。
 *
 * 安全口径：取 x-forwarded-for 的**最后一个**条目（最右侧 = 最近的可信代理写入的
 * 直连地址）。取第一段会被请求方伪造（XFF 可注入），登录/留言限流可被完全绕过，
 * 甚至可以定向灌满他人的限流桶。直连（无代理）时 XFF 本身不可信，此时回落到
 * x-real-ip / 'unknown'——与取第一段的脆弱性相同，但不会再被"每个请求换一个
 * 伪造 IP"放大。
 */
export function getClientIp(headers: HeaderReader): string {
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

  return headers.get('x-real-ip')?.trim() || 'unknown';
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
