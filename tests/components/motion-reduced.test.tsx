// 守的契约：reduced-motion 的兜底由 globals.css 按 data-motion-* 标记命中，
// 所以这些标记必须真的渲染在 DOM 上（SSR 的 motion 初始样式被强制归零全靠它们）。
// 同时 Waterfall 的进度条必须带 --wf-ratio，降级时才能直接呈现最终比例而不是 0 宽。
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Reveal } from '@/components/motion/Reveal';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { Waterfall } from '@/components/viz/Waterfall';

const STEPS = [
  { label: '唯一 cell', value: 326830, unit: 'cell' },
  { label: '图像级调用', value: 1200, delta: 1200, unit: '次请求' },
];

describe('reduced-motion markers', () => {
  it('Reveal 根节点带 data-motion-reveal', () => {
    const { container } = render(
      <Reveal>
        <p>显影内容</p>
      </Reveal>,
    );
    const root = container.firstElementChild;
    expect(root?.hasAttribute('data-motion-reveal')).toBe(true);
    expect(root?.textContent).toBe('显影内容');
  });

  it('Stagger 根节点带 data-motion-stagger（CSS 作用于其直接子项）', () => {
    const { container } = render(
      <Stagger>
        <StaggerItem>
          <p>子项一</p>
        </StaggerItem>
        <StaggerItem>
          <p>子项二</p>
        </StaggerItem>
      </Stagger>,
    );
    const root = container.firstElementChild;
    expect(root?.hasAttribute('data-motion-stagger')).toBe(true);
    expect(root?.children).toHaveLength(2);
  });

  it('Waterfall 的 ol 带 data-motion-waterfall，进度条带 --wf-ratio 与 data-motion-bar', () => {
    const { container } = render(<Waterfall steps={STEPS} unit="次" ariaLabel="调用台账" />);
    const list = screen.getByRole('list', { name: /调用台账/ });
    expect(list.hasAttribute('data-motion-waterfall')).toBe(true);

    const bars = container.querySelectorAll('[data-motion-bar]');
    expect(bars).toHaveLength(STEPS.length);
    // 第一级是峰值：ratio = 1；第二级 = 1200 / 326830 ≈ 0.00367。
    expect(bars[0]?.getAttribute('style')).toContain('--wf-ratio: 1');
    expect(bars[1]?.getAttribute('style')).toContain('--wf-ratio: 0.00367');
  });
});
