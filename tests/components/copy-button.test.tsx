// 守的契约：CopyButton 必须走 async clipboard API（navigator.clipboard.writeText），
// 成功后把按钮切到可感知的 copied 状态；API 缺失/被拒时降级到 execCommand 退路，
// 失败也必须显式暴露 failed，而不是静默假成功。测试全程 mock 剪贴板，不碰真实系统剪贴板。

import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { CopyButton } from '@/components/ui/copy-button';
import { renderWithI18n } from './helpers';

const VALUE = 'CSITP-2027-AUDIT-0001';
const LABEL = '复制审计编号';

function stubClipboard(writeText: (text: string) => Promise<void>): void {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
  vi.restoreAllMocks();
});

describe('CopyButton', () => {
  it('点击调用 clipboard.writeText(原文)，成功后切到 copied 状态', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
    stubClipboard(writeText);

    renderWithI18n(<CopyButton value={VALUE} label={LABEL} />);
    const button = screen.getByRole('button', { name: LABEL });
    expect(button.getAttribute('data-status')).toBe('idle');

    fireEvent.click(button);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText).toHaveBeenCalledWith(VALUE);

    // 成功状态必须落在 DOM 上（data-status 驱动图标与描边），而不是只发一个无人听的 toast。
    await waitFor(() => {
      expect(button.getAttribute('data-status')).toBe('copied');
    });
    // 按钮的可访问名保持稳定，读屏用户仍知道这是「复制」按钮。
    expect(button.getAttribute('aria-label')).toBe(LABEL);
  });

  it('clipboard 被拒时降级执行；退路也失败则暴露 failed，不假装成功', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {
      throw new Error('NotAllowedError');
    });
    stubClipboard(writeText);

    // jsdom 没有实现 document.execCommand：这里显式让它返回 false，模拟「退路也不可用」。
    const execCommand = vi.fn<() => boolean>(() => false);
    Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand });

    renderWithI18n(<CopyButton value={VALUE} label={LABEL} />);
    const button = screen.getByRole('button', { name: LABEL });
    fireEvent.click(button);

    await waitFor(() => {
      expect(button.getAttribute('data-status')).toBe('failed');
    });
    expect(writeText).toHaveBeenCalledWith(VALUE);
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(button.getAttribute('aria-label')).toBe(LABEL);

    Reflect.deleteProperty(document, 'execCommand');
  });
});
