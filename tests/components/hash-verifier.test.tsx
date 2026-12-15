// 守的契约（A11Y-8）：校验中不用原生 disabled（焦点会掉到 body），改用 aria-disabled + aria-busy
// 保留可聚焦语义，并在点击/回车路径上守一道；校验完成后焦点落到结果摘要（tabIndex=-1），
// 「清空」卸载前把焦点交给始终存在的示例按钮，任何时刻都不掉到 body。

import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { HashVerifier, type HashVerifierLabels, type ManifestEntry } from '@/app/(site)/verify/_components/HashVerifier';
import { renderWithI18n } from './helpers';

const HASH = '00'.repeat(32);

const ENTRIES: ManifestEntry[] = [{ path: '/demo.txt', sha256: HASH, origin: 'source' }];

const LABELS: HashVerifierLabels = {
  drop: '把文件拖到这里',
  dropHint: '或使用下面的「选择文件」；计算全部在本机完成',
  chooseFile: '选择文件',
  checking: '校验中',
  pass: '一致',
  fail: '不一致',
  mismatch: '不在站内素材清单里',
  sample: '用示例清单试跑',
  reset: '清空',
  manifest: '站内素材清单',
  done: '校验完成',
  expected: '清单值',
  actual: '实测值',
  noFile: '还没有选择文件',
  privacy: '文件不会离开你的浏览器',
  tooLarge: '文件过大，未读取',
  allPass: '全部一致',
  originSource: '源文件哈希',
  originLanded: '落地文件哈希',
  sampleFailed: '示例清单取不到，站点素材可能尚未部署。',
  fetchFailed: '取不到这个文件',
  statusLabel: '状态',
  summaryTemplate: '共 {total} 个文件，{pass} 个一致，{fail} 个不一致',
  summaryUnknown: '，{count} 个清单里没有',
  summaryTooLarge: '，{count} 个文件过大',
  summaryUnreadable: '，{count} 个文件取不到',
};

/**
 * jsdom 没有 Worker，也没有可用的文件读取；这里让 Worker 构造抛错走主线程兜底，
 * 并用一个可手动完成的 fetch 把「校验中」状态定住，验证 pending 期间的语义与焦点。
 */
function stubPendingSample(): { resolve: () => void; fetchMock: ReturnType<typeof vi.fn> } {
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        throw new Error('worker unavailable in jsdom');
      }
    },
  );
  vi.stubGlobal('crypto', {
    subtle: {
      digest: vi.fn(async () => new ArrayBuffer(32)),
    },
  });

  let release: (() => void) | undefined;
  const fetchMock = vi.fn(
    () =>
      new Promise<Response>((resolveFetch) => {
        release = () => {
          resolveFetch({
            ok: true,
            arrayBuffer: async () => new ArrayBuffer(8),
          } as Response);
        };
      }),
  );
  vi.stubGlobal('fetch', fetchMock);

  return {
    resolve: () => {
      release?.();
    },
    fetchMock,
  };
}

function summaryRegion(): HTMLElement {
  const region = document.querySelector<HTMLElement>('[role="status"][aria-live="polite"][aria-atomic="true"]');
  if (region === null) {
    throw new Error('结果摘要 live region 未挂载');
  }

  return region;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('HashVerifier（A11Y-8）', () => {
  it('校验中：aria-disabled + aria-busy 而非 disabled，焦点留在按钮，完成后落到结果摘要', async () => {
    const { resolve } = stubPendingSample();
    renderWithI18n(<HashVerifier entries={ENTRIES} labels={LABELS} />);

    const sample = screen.getByRole('button', { name: '用示例清单试跑' }) as HTMLButtonElement;
    const input = document.getElementById('verify-file-input') as HTMLInputElement;
    const label = screen.getByText('选择文件').closest('label');

    sample.focus();
    fireEvent.click(sample);

    // pending：控件不再带原生 disabled，而是 aria-disabled + aria-busy，所以焦点不会掉到 body。
    expect(sample.getAttribute('aria-disabled')).toBe('true');
    expect(sample.getAttribute('aria-busy')).toBe('true');
    expect(sample.hasAttribute('disabled')).toBe(false);
    expect(input.getAttribute('aria-disabled')).toBe('true');
    expect(input.getAttribute('aria-busy')).toBe('true');
    expect(input.hasAttribute('disabled')).toBe(false);
    // 视觉上的禁用态由状态类给出（原先是 has-[:disabled] 选择器）；用 classList 精确判断，
    // 避免被 buttonVariants 自带的 aria-disabled:* 前缀类误判。
    expect(label?.classList.contains('pointer-events-none')).toBe(true);
    expect(label?.classList.contains('opacity-50')).toBe(true);
    expect(document.activeElement).toBe(sample);
    expect(summaryRegion().textContent).toContain('校验中');

    // 完成：按钮恢复可操作，焦点从触发按钮送到结果摘要（tabIndex=-1 的 live region）。
    resolve();
    await waitFor(() => {
      expect(sample.getAttribute('aria-disabled')).toBeNull();
    });
    expect(sample.getAttribute('aria-busy')).toBeNull();
    expect(label?.classList.contains('pointer-events-none')).toBe(false);
    expect(label?.classList.contains('opacity-50')).toBe(false);

    const summary = summaryRegion();
    await waitFor(() => {
      expect(document.activeElement).toBe(summary);
    });
    expect(summary.getAttribute('tabindex')).toBe('-1');
    expect(summary.textContent).toContain('共 1 个文件，1 个一致，0 个不一致');
  });

  it('校验中拒绝重复试跑、文件选择与清空；清空后焦点回示例按钮而不是 body', async () => {
    const { resolve, fetchMock } = stubPendingSample();
    renderWithI18n(<HashVerifier entries={ENTRIES} labels={LABELS} />);

    const sample = screen.getByRole('button', { name: '用示例清单试跑' }) as HTMLButtonElement;
    const input = document.getElementById('verify-file-input') as HTMLInputElement;

    sample.focus();
    fireEvent.click(sample);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // 连点 / 回车：点击守卫拦住，不再发起第二批校验。
    fireEvent.click(sample);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // 文件输入：onClick 被 preventDefault，选择器不会打开；change 也走 handleFiles 的 hashing 守卫。
    expect(fireEvent.click(input)).toBe(false);
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'demo.txt', { type: 'text/plain' })] },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // 清空：校验中 aria-disabled + 守卫，既不会清掉正在跑的结果，也不会丢焦点。
    const resetDuring = screen.getByRole('button', { name: '清空' }) as HTMLButtonElement;
    expect(resetDuring.getAttribute('aria-disabled')).toBe('true');
    resetDuring.focus();
    fireEvent.click(resetDuring);
    expect(document.activeElement).toBe(resetDuring);
    expect(screen.queryByText('还没有选择文件')).toBeNull();

    resolve();
    await waitFor(() => {
      expect(summaryRegion().textContent).toContain('共 1 个文件，1 个一致，0 个不一致');
    });
    // 用户已主动把焦点移到「清空」：完成时不抢焦点，更不掉到 body；该按钮随后恢复可用。
    expect(document.activeElement).toBe(resetDuring);
    expect(resetDuring.getAttribute('aria-disabled')).toBeNull();

    // 清空：按钮自己会卸载；焦点先交给始终存在的示例按钮，不掉到 body。
    const reset = screen.getByRole('button', { name: '清空' }) as HTMLButtonElement;
    reset.focus();
    fireEvent.click(reset);

    expect(document.activeElement).toBe(sample);
    expect(screen.getByText('还没有选择文件')).toBeTruthy();
    expect(document.activeElement).not.toBe(document.body);
  });
});
