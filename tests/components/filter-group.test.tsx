// 守的契约：FilterGroup 是「一组开关」——role="group" + 每个按钮 aria-pressed，
// 绝不能退化成 role="tab"（上一轮 axe critical 回归点），且回调拿到正确 value。
// 另有静态守卫：筛选器场景（FigureGallery）源码必须 import FilterGroup 而不是 Tabs。

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { fireEvent } from '@testing-library/dom';
import { FilterGroup, type FilterGroupItem } from '@/components/ui/filter-group';
import { renderWithI18n } from './helpers';

const ITEMS: FilterGroupItem<'all' | 'peer' | 'preprint'>[] = [
  { value: 'all', label: '全部', count: 12 },
  { value: 'peer', label: '同行评议', count: 0 },
  { value: 'preprint', label: '预印本', count: 0 },
];

describe('FilterGroup', () => {
  it('渲染成有可访问名称的 group，且组内没有任何 role="tab"', () => {
    renderWithI18n(
      <FilterGroup items={ITEMS} value="all" onChange={() => {}} label="按发表状态筛选" />,
    );

    const group = screen.getByRole('group', { name: '按发表状态筛选' });
    expect(group.tagName).toBe('DIV');
    expect(group.getAttribute('aria-label')).toBe('按发表状态筛选');

    // 回归守卫：过滤组不是 Tabs，任何 tab/tablist 出现都说明语义退回去了。
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryAllByRole('tablist')).toHaveLength(0);
    expect(group.querySelector('[role="tab"], [role="tablist"]')).toBeNull();
  });

  it('每个按钮都有 aria-pressed，当前项为 true 且不随点击重建', () => {
    renderWithI18n(<FilterGroup items={ITEMS} value="peer" onChange={() => {}} label="筛选" />);

    const group = screen.getByRole('group', { name: '筛选' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons).toHaveLength(ITEMS.length);

    const pressed = buttons.map((button) => button.getAttribute('aria-pressed'));
    expect(pressed).toEqual(['false', 'true', 'false']);
    // aria-pressed 必须是合法三态字符串，不能写成布尔属性省略。
    for (const button of buttons) {
      expect(['true', 'false']).toContain(button.getAttribute('aria-pressed'));
    }
  });

  it('点击把对应 value 交给 onChange（含当前项），计数照常渲染；不传 label 时兜底「筛选」', () => {
    const onChange = vi.fn();
    // 故意不传 label：同时验证「无名 group」不会出现。
    renderWithI18n(<FilterGroup items={ITEMS} value="all" onChange={onChange} />);

    const group = screen.getByRole('group', { name: '筛选' });
    const [, peerButton, preprintButton] = within(group).getAllByRole('button');
    if (peerButton === undefined || preprintButton === undefined) {
      throw new Error('筛选按钮数量不足');
    }

    fireEvent.click(peerButton);
    expect(onChange).toHaveBeenLastCalledWith('peer');

    fireEvent.click(preprintButton);
    expect(onChange).toHaveBeenLastCalledWith('preprint');

    // 选中项再点一次也回调同一个 value（受控组件：由调用方决定是否处理重复值）。
    fireEvent.click(peerButton);
    expect(onChange).toHaveBeenCalledTimes(3);

    expect(within(group).getByText('12')).toBeTruthy();
  });

  it('静态守卫：FigureGallery 的筛选器 import 的是 FilterGroup，不是 @/components/ui/tabs', () => {
    const root = resolve(process.cwd());
    const gallerySource = readFileSync(
      resolve(root, 'app/(site)/figures/_components/FigureGallery.tsx'),
      'utf8',
    );
    const filterGroupSource = readFileSync(resolve(root, 'components/ui/filter-group.tsx'), 'utf8');

    // 筛选场景用的是 group + aria-pressed 语义。
    expect(gallerySource).toContain("from '@/components/ui/filter-group'");
    expect(gallerySource).toContain('<FilterGroup');

    // 回归守卫：上一轮就是这里用 Tabs/TabsTrigger 做过滤，5 个 role="tab" 指向不存在的 tabpanel，
    // 被 axe 判 critical（aria-valid-attr-value）。源码层面就不许再 import tabs 原语。
    expect(gallerySource).not.toMatch(/@\/components\/ui\/tabs/);
    expect(gallerySource).not.toMatch(/<Tabs(List|Trigger|Content)?[\s>]/);
    expect(filterGroupSource).not.toMatch(/@\/components\/ui\/tabs/);
  });
});
