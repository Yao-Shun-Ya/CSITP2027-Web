// 守的契约：渲染给读者的日期必须是机器可读的 <time dateTime="YYYY-MM-DD">，
// 而不是只有外观的 <span>。PulseTimeline 的左栏既可能是具体日期，也可能是「前期工作 / 近期」
// 分组名——只有日期进 <time>，分组名不能被伪装成日期。
//
// 客户端组件（FilmStrip / PulseTimeline）走真实渲染；服务端组件无法在 jsdom 里直接跑
// （它们依赖 next/headers 的请求上下文），用静态守卫盯住日期位点，防止回退成裸 <span>。

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { FilmStrip, type FilmFrame } from '@/components/dossier/FilmStrip';
import { PulseTimeline, type PulseEvent } from '@/app/(site)/pulse/_components/PulseTimeline';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { renderWithI18n } from './helpers';

vi.mock('@/lib/i18n/server', () => ({
  getServerDictionary: async (): Promise<Record<string, string>> => ({
    'footer.nav': '卷宗目录',
    'footer.license.code': '代码许可',
    'footer.license.fonts': '字体许可',
    'footer.updatedAt': '更新于',
  }),
}));

vi.mock('next/link', () => ({
  default: function MockLink(props: {
    href: string;
    children?: ReactNode;
    className?: string;
  }): ReactNode {
    return (
      <a href={props.href} className={props.className}>
        {props.children}
      </a>
    );
  },
}));

const FRAMES: FilmFrame[] = [
  {
    id: 'kickoff',
    date: '2026-11-13',
    title: '开题',
    description: '立项与数据契约冻结',
    status: 'done',
    category: '申报',
    highlight: true,
  },
  {
    id: 'release',
    date: '2026-11-24',
    title: '发布',
    description: 'v9 归档',
    status: 'planned',
    category: '论文',
  },
];

const EVENTS: PulseEvent[] = [
  { id: 'release', at: '2026-11-24', title: 'cxr-selective-trust v9 归档', tone: 'ok' },
  { id: 'negative', at: '前期工作', title: '阴性结果：框架未通过验证', tone: 'danger' },
];

describe('日期 <time dateTime>', () => {
  it('FilmStrip 的每个节点日期都渲染为 <time dateTime="YYYY-MM-DD">', () => {
    const { container } = renderWithI18n(
      <FilmStrip
        items={FRAMES}
        labels={{ done: '已完成', active: '进行中', planned: '计划', prev: '上一格', next: '下一格' }}
      />,
    );

    const times = Array.from(container.querySelectorAll('time'));
    expect(times).toHaveLength(FRAMES.length);
    expect(times.map((time) => time.getAttribute('datetime'))).toEqual(['2026-11-13', '2026-11-24']);
    expect(times.map((time) => time.textContent)).toEqual(['2026-11-13', '2026-11-24']);
  });

  it('PulseTimeline 只给具体日期套 <time>，分组名仍是普通文本', () => {
    const { container } = renderWithI18n(
      <PulseTimeline
        events={EVENTS}
        ariaLabel="实验脉冲"
        expandLabel="展开"
        collapseLabel="收起"
        eventLabel="事件"
        toneLabels={{ brand: '关键节点', accent: '方法', ok: '已完成', warn: '核查', danger: '阴性结果' }}
      />,
    );

    const times = Array.from(container.querySelectorAll('time'));
    expect(times).toHaveLength(1);
    expect(times[0]?.getAttribute('datetime')).toBe('2026-11-24');
    expect(times[0]?.textContent).toBe('2026-11-24');

    // 「前期工作」是分组名，不能有 dateTime；保持普通 span，避免读屏把它当日期念。
    const groupLabel = screen.getByText('前期工作');
    expect(groupLabel.tagName).toBe('SPAN');
    expect(groupLabel.hasAttribute('datetime')).toBe(false);
  });

  it('SiteFooter 的「更新于」日期渲染为 <time dateTime>', async () => {
    renderWithI18n(
      <>
        {await SiteFooter({
          site: {
            version: '9',
            projectName: '项目名',
            licenseCode: 'MIT',
            licenseFonts: 'OFL',
            updatedAt: '2026-12-07',
          },
          folios: [{ no: '00', href: '/', title: '总目' }],
        })}
      </>,
    );

    const time = screen.getByText('2026-12-07');
    expect(time.tagName).toBe('TIME');
    expect(time.getAttribute('datetime')).toBe('2026-12-07');
  });

  it('静态守卫：服务端渲染的日期位点保留 <time dateTime>（pulse 两处、新闻/里程碑/页脚）', () => {
    const root = resolve(process.cwd());
    const expectations: readonly (readonly [file: string, snippets: readonly string[]])[] = [
      ['components/layout/SiteFooter.tsx', ['<time dateTime={site.updatedAt}>']],
      ['app/(site)/pulse/page.tsx', ['<time dateTime={item.date}']],
      ['app/(site)/news/page.tsx', ['<time dateTime={doc.frontmatter.date}']],
      ['app/(site)/news/[slug]/page.tsx', ['<time dateTime={doc.frontmatter.date}']],
      [
        'app/(site)/milestones/page.tsx',
        ['<time dateTime={doc.frontmatter.date}', '<time dateTime={doc.frontmatter.targetDate}'],
      ],
      ['app/(site)/milestones/_components/MilestoneTrack.tsx', ['<time dateTime={item.date}']],
    ];

    for (const [file, snippets] of expectations) {
      const source = readFileSync(resolve(root, file), 'utf8');
      for (const snippet of snippets) {
        expect(source, `${file} 应包含 ${snippet}`).toContain(snippet);
      }
    }

    // pulse 页有两处日期列表（下一步节点 + 时间线卡片），两处都必须包 <time>。
    const pulseSource = readFileSync(resolve(root, 'app/(site)/pulse/page.tsx'), 'utf8');
    expect(pulseSource.match(/<time dateTime=\{item\.date\}/g) ?? []).toHaveLength(2);
  });
});
