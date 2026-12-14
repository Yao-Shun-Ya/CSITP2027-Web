/* eslint-disable no-restricted-syntax */
/**
 * OG 图在 next/og 里是「用 satori 画一张图」而不是浏览器排版：
 * 它跑在独立渲染管线里，CSS 变量不会被解析，样式对象必须是字面色值。
 * 因此本文件是 app/ 下第二个（也是最后一个）允许字面色值的地方。
 * 色值取 app/globals.css 的暗色主题，OG 图固定用暗底，避免社交平台二次压缩时浅底发灰。
 *
 * 审查 C-8：
 * - 页脚品牌、默认标题与摘要按 `locale` 查询参数切换（默认中文）；
 *   图片路由是独立请求，读不到页面的语言 cookie，所以由各页的 generateMetadata 显式传入；
 * - 旧实现用 clamp(title, 40) / clamp(subtitle, 90) 硬截断，英文标题与摘要被切成
 *   「…」。长文案不是错误，截断才是：这里放宽安全上限（160 / 320 字符），
 *   按实际文本宽度估算换行数，再自动选一组放得下的字号，让 satori 完整换行。
 */
import { ImageResponse } from 'next/og';
import { getSite } from '@/lib/content';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { OG_SITE_NAME } from '@/lib/seo/site-url';
import { consumeToken } from '@/lib/server/rate-limit';
import { getRequestMeta } from '@/lib/server/request';

const WIDTH = 1200;
const HEIGHT = 630;

/**
 * E-11：OG 图按查询参数（title/subtitle/kicker/locale）确定性生成，同一 URL 可以缓存。
 * - 浏览器/CDN 1 小时（max-age=3600）：OG 样式/字号调整后最多 1 小时自然过期；
 * - 共享缓存（CDN，若将来接入）24 小时（s-maxage=86400），过期后允许先回旧图再后台刷新；
 * - 不设 ETag：ETag 若只由查询参数派生，渲染代码/字体升级后旧 ETag 仍会命中 304，
 *   反而让旧图长期不更新；交给 max-age 自然过期更安全。
 */
const OG_CACHE_CONTROL = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';

/**
 * 简单限流（按 IP 令牌桶）：突发 60 次、持续 1 次/秒。
 * 社交爬虫抓一张卡片只请求一次；正常流量远低于此，仅用于挡住循环刷图拖垮单进程 CPU。
 */
const OG_BUCKET_CAPACITY = 60;
const OG_TOKENS_PER_SECOND = 1;

const ORCID = '0009-0006-1226-8145';

const COLOR_BG = '#050a14';
const COLOR_GRID = '#16233a';
const COLOR_BRAND = '#22d3ee';
const COLOR_FG = '#e6edf7';
const COLOR_MUTED = '#8fa1b8';
const COLOR_SUBTLE = '#64758c';

const GRID_BACKGROUND = `linear-gradient(to right, ${COLOR_GRID} 1px, transparent 1px), linear-gradient(to bottom, ${COLOR_GRID} 1px, transparent 1px)`;

const DEFAULT_KICKER = 'CSITP2027';
const DEFAULT_SUBTITLE: Record<Locale, string> = {
  zh: '用可证伪的检验替代不可证伪的自报',
  en: 'Falsifiable checks instead of unfalsifiable self-reports',
};

/**
 * 安全上限，不是排版截断线：站内最长的英文首页标题 77 字符、摘要 249 字符，
 * 都远低于上限；只有异常输入才会触发省略号。中文标题按字符数同样适用。
 */
const TITLE_MAX_CHARS = 160;
const SUBTITLE_MAX_CHARS = 320;
const KICKER_MAX_CHARS = 48;

function clamp(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** 画布内容区：宽 1040（1200 − 80×2），高 486（630 − 72×2）。 */
const TITLE_MAX_WIDTH = 1040;
const SUBTITLE_MAX_WIDTH = 980;
const TITLE_LINE_HEIGHT = 1.18;
const SUBTITLE_LINE_HEIGHT = 1.5;
const KICKER_ROW_HEIGHT = 24;
const BLOCK_GAP = 28;
/** 顶部文案块预算：总内容高 486 − 页脚约 60（2px 线 + 28 上内边距 + 24 行高）− 余量。 */
const TOP_BLOCK_BUDGET = 400;
const TEXT_BUDGET = TOP_BLOCK_BUDGET - KICKER_ROW_HEIGHT - BLOCK_GAP * 2;

/**
 * 字号档位：从大到小试，第一组放得下的就用。
 * 英文长标题用 48–56px、长摘要用 26–28px；中文短标题仍是 72px。
 * 序号越小越优先；保证标题先大、副标题不会被压到不可读。
 */
const TYPE_SCALES = [
  { title: 72, subtitle: 30 },
  { title: 64, subtitle: 30 },
  { title: 56, subtitle: 28 },
  { title: 56, subtitle: 26 },
  { title: 56, subtitle: 24 },
  { title: 48, subtitle: 26 },
  { title: 48, subtitle: 24 },
  { title: 48, subtitle: 22 },
  { title: 42, subtitle: 24 },
  { title: 42, subtitle: 22 },
  { title: 38, subtitle: 20 },
  { title: 34, subtitle: 18 },
] as const;

/**
 * 单字符宽度估算（单位 em）：CJK 全角按 1em，拉丁按字形粗分。
 * 只用于选字号与估算行数，不参与排版；宽度打 0.94 折留出字体度量误差。
 * 实测校准：英文标题 "When an evaluation number goes" 在 60px 下约 15.1em，
 * 与 1040px 宽度下的换行位置一致。
 */
function charWidthEm(char: string): number {
  if (/\s/.test(char)) {
    return 0.28;
  }
  if (/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/u.test(char)) {
    return 1;
  }
  if (/[iljtfrI.,:;'!|]/u.test(char)) {
    return 0.3;
  }
  if (/[mwMW]/u.test(char)) {
    return 0.85;
  }
  if (/[A-Z]/u.test(char)) {
    return 0.68;
  }
  if (/[0-9]/u.test(char)) {
    return 0.58;
  }
  return 0.54;
}

function textWidthEm(text: string): number {
  let total = 0;
  for (const char of text) {
    total += charWidthEm(char);
  }
  return total;
}

/** 估算换行后的行数；显式换行按段累加。 */
function estimateLines(text: string, fontSize: number, maxWidth: number): number {
  const usable = maxWidth * 0.94;

  return text.split('\n').reduce((lines, paragraph) => {
    const width = textWidthEm(paragraph) * fontSize;

    return lines + Math.max(1, Math.ceil(width / usable));
  }, 0);
}

interface Typography {
  title: number;
  subtitle: number;
}

function fitTypography(title: string, subtitle: string): Typography {
  const titleEm = textWidthEm(title);
  /**
   * 72px 下标题总宽落在「刚超一行」的窄带（1040/72 ≈ 14.4em，最多到 17em）时，
   * 第二行只会剩一两个字符（如「B 线 · 睑板腺分割的决策对齐评」的「测」、某条新闻的
   * 「完成」）。降到 64px 通常能整行收下，避免孤字；更长的标题（如首页 23em）仍是
   * 两行，保持 72px 更有分量，不受这条影响。
   */
  const avoidOrphanAt72 = titleEm > 14.4 && titleEm <= 17;

  for (const scale of TYPE_SCALES) {
    if (scale.title === 72 && avoidOrphanAt72) {
      continue;
    }

    const titleHeight = estimateLines(title, scale.title, TITLE_MAX_WIDTH) * scale.title * TITLE_LINE_HEIGHT;
    const subtitleHeight =
      estimateLines(subtitle, scale.subtitle, SUBTITLE_MAX_WIDTH) * scale.subtitle * SUBTITLE_LINE_HEIGHT;

    if (titleHeight + subtitleHeight <= TEXT_BUDGET) {
      return scale;
    }
  }

  // 兜底：即使是最小档也放不下，仍用最小档让 satori 继续换行（不截断、不加省略号）。
  return TYPE_SCALES[TYPE_SCALES.length - 1] ?? { title: 34, subtitle: 18 };
}

export async function GET(request: Request): Promise<Response> {
  // 先限流再渲染：超限请求不进入 satori 排版（E-11）。
  const limit = consumeToken(
    `og:${getRequestMeta(request.headers).ipHash}`,
    OG_BUCKET_CAPACITY,
    OG_TOKENS_PER_SECOND,
  );
  if (!limit.allowed) {
    return new Response('too many requests', {
      status: 429,
      headers: {
        'Cache-Control': 'no-store',
        'Retry-After': String(limit.retryAfterSeconds),
      },
    });
  }

  const { searchParams } = new URL(request.url);
  const site = await getSite();

  // 未知或缺失的 locale 一律回退中文，与站点默认语言一致。
  const rawLocale = searchParams.get('locale');
  const locale: Locale = isLocale(rawLocale) ? rawLocale : 'zh';
  const brand = OG_SITE_NAME[locale];

  const rawTitle = searchParams.get('title')?.trim() || site.title[locale] || site.title.zh;
  const rawSubtitle = searchParams.get('subtitle')?.trim() || DEFAULT_SUBTITLE[locale];
  const rawKicker = searchParams.get('kicker')?.trim() || DEFAULT_KICKER;

  const title = clamp(rawTitle, TITLE_MAX_CHARS);
  const subtitle = clamp(rawSubtitle, SUBTITLE_MAX_CHARS);
  const kicker = clamp(rawKicker, KICKER_MAX_CHARS);
  const type = fitTypography(title, subtitle);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          backgroundColor: COLOR_BG,
          backgroundImage: GRID_BACKGROUND,
          backgroundSize: '48px 48px',
          color: COLOR_FG,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: `${BLOCK_GAP}px` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', height: `${KICKER_ROW_HEIGHT}px` }}>
            <div style={{ width: '12px', height: '12px', borderRadius: '9999px', backgroundColor: COLOR_BRAND }} />
            <div
              style={{
                display: 'flex',
                maxWidth: `${TITLE_MAX_WIDTH - 28}px`,
                fontSize: '24px',
                lineHeight: 1,
                letterSpacing: '0.24em',
                color: COLOR_BRAND,
                textTransform: 'uppercase',
              }}
            >
              {kicker}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: `${type.title}px`,
              fontWeight: 700,
              lineHeight: TITLE_LINE_HEIGHT,
              color: COLOR_FG,
              maxWidth: `${TITLE_MAX_WIDTH}px`,
            }}
          >
            {title}
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: `${type.subtitle}px`,
              lineHeight: SUBTITLE_LINE_HEIGHT,
              color: COLOR_MUTED,
              maxWidth: `${SUBTITLE_MAX_WIDTH}px`,
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '24px',
            borderTop: `2px solid ${COLOR_GRID}`,
            paddingTop: '28px',
            fontSize: '24px',
            color: COLOR_SUBTLE,
          }}
        >
          <div style={{ display: 'flex', color: COLOR_FG }}>{brand}</div>
          <div style={{ display: 'flex', flexShrink: 0 }}>ORCID {ORCID}</div>
        </div>
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      headers: { 'Cache-Control': OG_CACHE_CONTROL },
    },
  );
}
