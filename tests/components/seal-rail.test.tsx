// 守的契约：SealRail 移动端分母必须是「卷总数」（12），不是 folios.length - 1 的 11
// ——同一屏会出现两个分母口径（DossierCover 的 02 / 12 与这里的 02 / 11），必须一致；
// 桌面 hover 标签必须 pointer-events-none，否则它的盒子在 opacity-0 时会盖住右侧边注卡片。

import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { SealRail, type SealRailFolio } from '@/components/dossier/SealRail';
import { renderWithI18n } from './helpers';

// 12 卷：00 总目 + 01–11。当前路径固定为 /02-part，用于断言 aria-current。
const FOLIOS: SealRailFolio[] = Array.from({ length: 12 }, (_, index) => {
  const no = String(index).padStart(2, '0');

  return {
    no,
    href: index === 0 ? '/' : `/${no}-part`,
    title: `标题 ${no}`,
    question: `问题 ${no}`,
  };
});

vi.mock('next/navigation', () => ({
  usePathname: () => '/02-part',
}));

// 不渲染真 next/link：它依赖 App Router 上下文，单测里没有。
// 这里只保留组件真正依赖的属性（href / aria-label / aria-current / className）。
vi.mock('next/link', () => ({
  default: function MockLink(props: {
    href: string;
    children?: ReactNode;
    className?: string;
    'aria-label'?: string;
    'aria-current'?: 'page';
  }): ReactNode {
    return (
      <a
        href={props.href}
        className={props.className}
        aria-label={props['aria-label']}
        aria-current={props['aria-current']}
      >
        {props.children}
      </a>
    );
  },
}));

function renderRail(): HTMLElement[] {
  renderWithI18n(<SealRail folios={FOLIOS} />);

  return screen.getAllByRole('navigation', { name: '骑缝章导航' });
}

describe('SealRail', () => {
  it('移动端分母是卷总数 12，不是 11', () => {
    const navs = renderRail();
    expect(navs).toHaveLength(2);

    const mobile = navs[1];
    if (mobile === undefined) {
      throw new Error('SealRail 应同时渲染桌面与移动两条 nav');
    }

    // 当前卷 02，分母必须是 12 卷全量。
    expect(within(mobile).getByText('02 / 12')).toBeTruthy();
    expect(mobile.textContent).not.toContain('/ 11');

    // 当前卷标题也要跟着走。
    expect(within(mobile).getByText('标题 02')).toBeTruthy();
  });

  it('桌面 hover 标签全部 pointer-events-none，且只有当前卷 aria-current="page"', () => {
    const navs = renderRail();
    const desktop = navs[0];
    if (desktop === undefined) {
      throw new Error('SealRail 应渲染桌面 nav');
    }

    const hoverLabels = desktop.querySelectorAll('span.pointer-events-none');
    // 12 卷各一条 hover 标签，且标签盒不接事件。
    expect(hoverLabels).toHaveLength(FOLIOS.length);
    for (const label of hoverLabels) {
      expect(label.className).toContain('pointer-events-none');
    }

    const links = within(desktop).getAllByRole('link');
    expect(links).toHaveLength(FOLIOS.length);
    const current = links.filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
    expect(current[0]?.getAttribute('aria-label')).toContain('02');
  });
});
