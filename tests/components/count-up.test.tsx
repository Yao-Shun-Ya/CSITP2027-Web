// 守的契约：CountUp 只把**终值**交给读屏——滚动中的动画数字 aria-hidden，
// 另有一个 sr-only 节点承载最终文案；绝不能用裸 span + aria-label 冒充可访问名
// （generic role 禁止 aria-label，axe: aria-prohibited-attr）。
// 非纯数字文案（带单位/区间）不参与滚动，原样输出。

import { describe, expect, it } from 'vitest';
import { CountUp } from '@/components/motion/CountUp';
import { renderWithI18n } from './helpers';

describe('CountUp', () => {
  it('根元素不挂 aria-label（aria-prohibited-attr 回归守卫）；滚动数字 aria-hidden、终值走 sr-only', () => {
    const { container } = renderWithI18n(
      <CountUp value={123456.7} decimals={1} prefix="¥" suffix=" 万" />,
    );

    const root = container.firstElementChild;
    expect(root).not.toBeNull();
    if (!(root instanceof HTMLSpanElement)) {
      throw new Error('CountUp 根节点应为 span');
    }

    // 滚动中的数字对读屏无意义：必须整段 aria-hidden。
    const visual = root.querySelector('[aria-hidden="true"]');
    expect(visual).not.toBeNull();
    expect(visual?.textContent ?? '').not.toContain('123,456.7');

    // 终值必须有独立的 sr-only 文本节点（前缀/后缀/千分位/小数位都要在）。
    const finalText = root.querySelector('.sr-only');
    expect(finalText).not.toBeNull();
    expect(finalText?.getAttribute('aria-hidden')).toBeNull();
    expect(finalText?.textContent).toBe('¥123,456.7 万');

    // 回归守卫：不能出现裸 <span aria-label="…"> 这种「不可被念到的可访问名」。
    expect(container.querySelector('[aria-label]')).toBeNull();
    expect(root.getAttribute('aria-label')).toBeNull();
  });

  it('非纯数字文案（区间/占位符）原样输出，不拆成动画节点', () => {
    const { container } = renderWithI18n(<CountUp value="12–18" suffix=" 卷" />);

    const root = container.firstElementChild;
    expect(root).not.toBeNull();
    if (!(root instanceof HTMLSpanElement)) {
      throw new Error('CountUp 根节点应为 span');
    }

    expect(root.textContent).toBe('12–18 卷');
    expect(root.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(root.querySelector('.sr-only')).toBeNull();
  });
});
