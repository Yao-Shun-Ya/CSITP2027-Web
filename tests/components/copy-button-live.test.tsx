// 守的契约：CopyButton 的图标变化（勾/警告）对读屏不可见，成功与失败都必须进
// role="status" / aria-live="polite" 的 sr-only 播报；按钮的可访问名保持稳定，
// 方便调用方用「复制引用格式：BibTeX」这类上下文名区分同名按钮。
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { CopyButton } from '@/components/ui/copy-button';
import { renderWithI18n } from './helpers';

const VALUE = 'CSITP-2027-AUDIT-0001';
const LABEL = '复制引用格式：BibTeX';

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

describe('CopyButton live feedback', () => {
  it('成功后 role=status 播报「已复制」，aria-label 保持上下文名', async () => {
    stubClipboard(vi.fn<(text: string) => Promise<void>>(async () => {}));

    renderWithI18n(<CopyButton value={VALUE} label={LABEL} />);
    const button = screen.getByRole('button', { name: LABEL });
    const status = screen.getByRole('status');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toBe('');

    fireEvent.click(button);

    await waitFor(() => {
      expect(button.getAttribute('data-status')).toBe('copied');
    });
    await waitFor(() => {
      expect(status.textContent).toBe('已复制');
    });
    expect(button.getAttribute('aria-label')).toBe(LABEL);
  });

  it('失败后 role=status 播报失败文案，不静默假成功', async () => {
    stubClipboard(
      vi.fn<(text: string) => Promise<void>>(async () => {
        throw new Error('NotAllowedError');
      }),
    );
    Object.defineProperty(document, 'execCommand', { configurable: true, value: vi.fn(() => false) });

    renderWithI18n(<CopyButton value={VALUE} label={LABEL} />);
    const button = screen.getByRole('button', { name: LABEL });
    const status = screen.getByRole('status');

    fireEvent.click(button);

    await waitFor(() => {
      expect(button.getAttribute('data-status')).toBe('failed');
    });
    await waitFor(() => {
      expect(status.textContent).toBe('复制失败，请手动选中');
    });

    Reflect.deleteProperty(document, 'execCommand');
  });
});
