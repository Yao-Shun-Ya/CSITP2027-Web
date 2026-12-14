// 守的契约：Skip Link 不能只改 hash / :target；激活后焦点必须真正落到 <main>。
// 目标没有 tabindex 时由 SkipLink 自己补 -1（不进入 Tab 序），并在点击后保持焦点。
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SkipLink } from '@/components/layout/SkipLink';

const originalScrollIntoView = Element.prototype.scrollIntoView;

afterEach(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView;
  window.history.replaceState(null, '', '/');
});

describe('SkipLink', () => {
  it('点击后把焦点移到 #main-content，并给无 tabindex 的目标补 -1', () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <>
        <SkipLink />
        <main id="main-content">
          <button type="button">进入研究总览</button>
        </main>
      </>,
    );

    const link = screen.getByRole('link', { name: '跳到主要内容' });
    const main = document.getElementById('main-content');
    if (main === null) {
      throw new Error('测试夹具缺少 <main id="main-content">');
    }
    expect(main.getAttribute('tabindex')).toBeNull();

    fireEvent.click(link);

    expect(document.activeElement).toBe(main);
    expect(main.getAttribute('tabindex')).toBe('-1');
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(window.location.hash).toBe('#main-content');
  });

  it('目标已有 tabindex 时不覆盖它', () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <>
        <SkipLink />
        <main id="main-content" tabIndex={-1}>
          <button type="button">进入研究总览</button>
        </main>
      </>,
    );

    fireEvent.click(screen.getByRole('link', { name: '跳到主要内容' }));

    const main = document.getElementById('main-content');
    expect(main?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(main);
  });
});
