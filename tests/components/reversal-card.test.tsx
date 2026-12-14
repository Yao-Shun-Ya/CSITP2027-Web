// 守的契约：ReversalCard 的展开/收起必须由 aria-expanded 表达，aria-controls 必须指向
// 真实存在的展开面板（且只在展开时存在）；卡面固定文案来自 labels prop，
// 不传时回落中文——调用方（英文页）传 EN 就必须整卡变英文，不能中英混排。

import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import {
  ReversalCard,
  REVERSAL_CARD_LABELS_EN,
  REVERSAL_CARD_LABELS_ZH,
  type ReversalEvidence,
} from '@/components/sections/ReversalCard';
import { renderWithI18n } from './helpers';

const EVIDENCE: ReversalEvidence[] = [
  { label: 'AUC', value: '0.248', unit: 'vs 0.5' },
  { label: '样本', value: 'n=326830', unit: 'cell' },
];

function renderCard(props: Partial<Parameters<typeof ReversalCard>[0]> = {}) {
  return renderWithI18n(
    <ReversalCard
      code="R-01"
      title="阴性结果不是无效"
      naive="读者会以为模型已经可用"
      audited="检查前置条件后，结论反转为不可用"
      scope="2021–2025 三中心回顾性数据"
      evidence={EVIDENCE}
      index={0}
      {...props}
    />,
  );
}

describe('ReversalCard', () => {
  it('点击翻转 aria-expanded；aria-controls 指向真实存在、且只随展开出现/消失的元素', () => {
    renderCard();

    const button = screen.getByRole('button', { name: REVERSAL_CARD_LABELS_ZH.expand });
    expect(button.getAttribute('aria-expanded')).toBe('false');

    const controls = button.getAttribute('aria-controls');
    expect(controls).toBeTruthy();
    if (controls === null) {
      throw new Error('展开按钮必须有 aria-controls');
    }

    // 收起态：控件指向的 id 不应存在于文档里（不能指向一个空壳/幽灵元素）。
    expect(document.getElementById(controls)).toBeNull();

    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.textContent).toContain(REVERSAL_CARD_LABELS_ZH.collapse);
    expect(button.textContent).not.toContain(REVERSAL_CARD_LABELS_ZH.expand);

    const panel = document.getElementById(controls);
    expect(panel).not.toBeNull();
    if (panel === null) {
      throw new Error('展开后 aria-controls 必须指向存在的面板');
    }
    // 面板内容：audited 标题、反转结论、验证范围、证据值 + 单位。
    expect(within(panel).getByText(REVERSAL_CARD_LABELS_ZH.audited)).toBeTruthy();
    expect(within(panel).getByText('检查前置条件后，结论反转为不可用')).toBeTruthy();
    expect(within(panel).getByText(/验证范围：/)).toBeTruthy();
    expect(within(panel).getByText('0.248')).toBeTruthy();
    expect(within(panel).getByText('vs 0.5')).toBeTruthy();

    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.textContent).toContain(REVERSAL_CARD_LABELS_ZH.expand);
  });

  it('labels prop 生效：传 EN 后整卡固定文案换成英文，不残留中文默认值', () => {
    renderCard({ labels: REVERSAL_CARD_LABELS_EN });

    expect(screen.getByText(REVERSAL_CARD_LABELS_EN.naive)).toBeTruthy();
    const button = screen.getByRole('button', { name: REVERSAL_CARD_LABELS_EN.expand });
    expect(button.getAttribute('aria-expanded')).toBe('false');

    // 未展开时不该出现中文默认文案。
    expect(screen.queryByText(REVERSAL_CARD_LABELS_ZH.naive)).toBeNull();
    expect(screen.queryByText(REVERSAL_CARD_LABELS_ZH.expand)).toBeNull();

    fireEvent.click(button);
    expect(button.textContent).toContain(REVERSAL_CARD_LABELS_EN.collapse);
    expect(screen.getByText(REVERSAL_CARD_LABELS_EN.audited)).toBeTruthy();
    expect(screen.getByText(/Validated scope:/)).toBeTruthy();
    expect(screen.queryByText(REVERSAL_CARD_LABELS_ZH.audited)).toBeNull();
  });
});
