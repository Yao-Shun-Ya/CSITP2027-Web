// 守的契约：Waterfall 的可读描述模板 {n}/{label}/{value} 必须被真实替换
// （aria-label 是 <ol> 的唯一可访问名，模板泄漏占位符 = 读屏听到「{value}」）；
// 每一级自己的 unit 必须覆盖组件级 unit，否则「326,830 个 cell」会被念成「326,830 次」。

import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { Waterfall, type WaterfallStep } from '@/components/viz/Waterfall';
import { renderWithI18n } from './helpers';

const STEPS: WaterfallStep[] = [
  { label: '唯一 cell', value: 326830, unit: 'cell', note: '去除完全重复的切片' },
  { label: '图像级调用', value: 1200, delta: 1200, unit: '次请求' },
  { label: '重试后有效', value: 900, delta: 300 },
];

describe('Waterfall', () => {
  it('descriptionTemplate 的 {ariaLabel}/{n}/{label}/{value} 全部被替换', () => {
    renderWithI18n(
      <Waterfall
        steps={STEPS}
        unit="次"
        ariaLabel="调用台账"
        descriptionTemplate={'{ariaLabel}：共 {n} 级；最高一级 {label} {value}'}
      />,
    );

    // 最高一级是 326,830 cell（不是 1,200 次请求），value 必须带这一级自己的单位。
    const list = screen.getByRole('list', {
      name: '调用台账：共 3 级；最高一级 唯一 cell 326,830 cell',
    });
    expect(list.getAttribute('aria-label')).not.toContain('{');
  });

  it('逐级 unit 覆盖组件级 unit：值、增量、描述都按本级单位输出', () => {
    renderWithI18n(<Waterfall steps={STEPS} unit="次" ariaLabel="调用台账" />);

    const list = screen.getByRole('list', { name: /调用台账/ });

    expect(within(list).getByText('326,830 cell')).toBeTruthy();
    expect(within(list).getByText('1,200 次请求')).toBeTruthy();
    expect(within(list).getByText('+1,200 次请求')).toBeTruthy();

    // 没写 unit 的层级才回落到组件级 unit。
    expect(within(list).getByText('900 次')).toBeTruthy();
    expect(within(list).getByText('+300 次')).toBeTruthy();

    // 回归守卫：全局 unit 不能把 cell 这一级污染成「次」。
    expect(list.textContent).not.toContain('326,830 次');
  });
});
