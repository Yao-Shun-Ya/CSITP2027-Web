// 守的契约：SealRail 移动端分母必须是「卷总数」（12），不是 folios.length - 1 的 11
// ——同一屏会出现两个分母口径（DossierCover 的 02 / 12 与这里的 02 / 11），必须一致；
// 桌面 hover 标签必须 pointer-events-none，否则它的盒子在 opacity-0 时会盖住右侧边注卡片。

import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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

  it('移动底栏 12 格在粗指针下抬到 44px 热区：min-h-11，横杠仍占满整格', () => {
    const navs = renderRail();
    const mobile = navs[1];
    if (mobile === undefined) {
      throw new Error('SealRail 应渲染移动 nav');
    }

    const links = within(mobile).getAllByRole('link');
    // 12 格单行：仍是 12 个链接、仍按 flex-1 等分，不新增换行/横滚容器。
    expect(links).toHaveLength(FOLIOS.length);
    for (const link of links) {
      expect(link.className).toContain('[@media(pointer:coarse)]:min-h-11');
      // block→flex 后横杠若不带 w-full 会塌成 0 宽，这条回归守卫盯住它。
      const bar = link.querySelector('span');
      expect(bar?.className).toContain('w-full');
      expect(bar?.className).toContain('h-1.5');
    }
    const list = within(mobile).getByRole('list');
    expect(list.className).toContain('flex');
    expect(list.className).not.toContain('flex-wrap');
  });

  it('全站地图共用一个 dialog：任一断点触发都只挂载 1 个，Esc 关闭后焦点还给被点的按钮', async () => {
    const navs = renderRail();
    const desktop = navs[0];
    const mobile = navs[1];
    if (desktop === undefined || mobile === undefined) {
      throw new Error('SealRail 应同时渲染桌面与移动两条 nav');
    }

    // ① 桌面按钮：打开后 DOM 里只有一个 role=dialog（旧实现会同时挂两个）。
    const desktopTrigger = within(desktop).getByRole('button', { name: '打开全站地图' });
    desktopTrigger.focus();
    fireEvent.click(desktopTrigger);

    const dialogs = await screen.findAllByRole('dialog');
    expect(dialogs).toHaveLength(1);
    const dialog = dialogs[0];
    if (dialog === undefined) {
      throw new Error('全站地图 dialog 未挂载');
    }
    // Radix Dialog 1.3.2 自己不给 aria-modal；地图对话框显式声明，模态语义不丢。
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    expect(within(dialog).getByRole('heading', { name: '全站地图' })).toBeTruthy();
    expect(desktopTrigger.getAttribute('aria-expanded')).toBe('true');

    // Esc 关闭：对话框卸载，焦点回到实际被点的桌面按钮（不是另一个断点的按钮，也不是 body）。
    fireEvent.keyDown(document.activeElement ?? dialog, { key: 'Escape', code: 'Escape' });
    await waitFor(() => {
      expect(screen.queryAllByRole('dialog')).toHaveLength(0);
    });
    expect(document.activeElement).toBe(desktopTrigger);

    // ② 移动按钮：同样只挂一个 dialog，关闭后回焦到移动按钮。
    const mobileTrigger = within(mobile).getByRole('button', { name: '打开全站地图' });
    mobileTrigger.focus();
    fireEvent.click(mobileTrigger);

    const mobileDialogs = await screen.findAllByRole('dialog');
    expect(mobileDialogs).toHaveLength(1);
    expect(screen.queryAllByRole('dialog')).toHaveLength(1);

    fireEvent.keyDown(document.activeElement ?? mobileDialogs[0] ?? document.body, {
      key: 'Escape',
      code: 'Escape',
    });
    await waitFor(() => {
      expect(screen.queryAllByRole('dialog')).toHaveLength(0);
    });
    expect(document.activeElement).toBe(mobileTrigger);
  });

  it('打开后跨断点（原触发按钮被隐藏）关闭时，焦点回退到另一断点的按钮', async () => {
    const navs = renderRail();
    const desktop = navs[0];
    const mobile = navs[1];
    if (desktop === undefined || mobile === undefined) {
      throw new Error('SealRail 应同时渲染桌面与移动两条 nav');
    }

    const desktopTrigger = within(desktop).getByRole('button', { name: '打开全站地图' });
    const mobileTrigger = within(mobile).getByRole('button', { name: '打开全站地图' });

    desktopTrigger.focus();
    fireEvent.click(desktopTrigger);
    const dialogs = await screen.findAllByRole('dialog');
    expect(dialogs).toHaveLength(1);

    // 模拟窗口跨过 lg 断点：原按钮被隐藏，focus() 不再生效，回焦应落到可见断点的按钮。
    desktopTrigger.hidden = true;
    fireEvent.keyDown(document.activeElement ?? dialogs[0] ?? document.body, {
      key: 'Escape',
      code: 'Escape',
    });
    await waitFor(() => {
      expect(screen.queryAllByRole('dialog')).toHaveLength(0);
    });
    expect(document.activeElement).toBe(mobileTrigger);
  });
});
