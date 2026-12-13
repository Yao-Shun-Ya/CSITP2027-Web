/* eslint-disable no-restricted-syntax */
/**
 * OG 图在 next/og 里是「用 satori 画一张图」而不是浏览器排版：
 * 它跑在独立渲染管线里，CSS 变量不会被解析，样式对象必须是字面色值。
 * 因此本文件是 app/ 下第二个（也是最后一个）允许字面色值的地方。
 * 色值取自 app/globals.css 的暗色主题，OG 图固定用暗底，避免社交平台二次压缩时浅底发灰。
 */
import { ImageResponse } from 'next/og';
import { getSite } from '@/lib/content';

const WIDTH = 1200;
const HEIGHT = 630;

const ORCID = '0009-0006-1226-8145';
const SHORT_NAME = '契约化审计与决策对齐';

const COLOR_BG = '#050a14';
const COLOR_GRID = '#16233a';
const COLOR_BRAND = '#22d3ee';
const COLOR_FG = '#e6edf7';
const COLOR_MUTED = '#8fa1b8';
const COLOR_SUBTLE = '#64758c';

const GRID_BACKGROUND = `linear-gradient(to right, ${COLOR_GRID} 1px, transparent 1px), linear-gradient(to bottom, ${COLOR_GRID} 1px, transparent 1px)`;

const DEFAULT_TITLE = '契约化审计与决策对齐';
const DEFAULT_SUBTITLE = '用可证伪的检验替代不可证伪的自报';
const DEFAULT_KICKER = 'CSITP2027';

function clamp(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export async function GET(request: Request): Promise<ImageResponse> {
  const { searchParams } = new URL(request.url);
  const site = await getSite();

  const title = clamp(searchParams.get('title')?.trim() || site.title.zh || DEFAULT_TITLE, 40);
  const subtitle = clamp(searchParams.get('subtitle')?.trim() || DEFAULT_SUBTITLE, 90);
  const kicker = clamp(searchParams.get('kicker')?.trim() || DEFAULT_KICKER, 24);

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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ width: '12px', height: '12px', borderRadius: '9999px', backgroundColor: COLOR_BRAND }} />
            <div
              style={{
                fontSize: '24px',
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
              fontSize: title.length > 24 ? '60px' : '72px',
              fontWeight: 700,
              lineHeight: 1.18,
              color: COLOR_FG,
              maxWidth: '1040px',
            }}
          >
            {title}
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: '30px',
              lineHeight: 1.5,
              color: COLOR_MUTED,
              maxWidth: '980px',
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
            borderTop: `2px solid ${COLOR_GRID}`,
            paddingTop: '28px',
            fontSize: '24px',
            color: COLOR_SUBTLE,
          }}
        >
          <div style={{ display: 'flex', color: COLOR_FG }}>{SHORT_NAME}</div>
          <div style={{ display: 'flex' }}>ORCID {ORCID}</div>
        </div>
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
    },
  );
}
