// /figures 自己新增的图注文案（中英双份）。
// 通用的「复制 / 已复制 / 失败」等仍走 messages/*.json；这里只放图注这一块新增的键。
// 交付说明里会列出建议迁移到 messages 的键名，这里先内联在页面范围内。
import type { Locale } from '@/lib/i18n/config';

export interface FiguresCopy {
  /** 「统计量」行标签。 */
  statistic: string;
  /** 图注里的 n 行标签：学术写法两边一样，保留拉丁字母。 */
  sampleSize: string;
  /** 没有登记样本量时的说明。 */
  sampleSizeMissing: string;
  /** 「对应派生表」链接。 */
  dataLink: string;
  /** 复制图注按钮与播报。 */
  copyCaption: string;
  /** 排序提示：放在数据表图注第二行。 */
  sortHint: string;
  /** 「{rows} 行 × {cols} 列」。 */
  rowsCols: string;
  /** 数据视图的结果计数：「共 {total} 张派生表」。 */
  datasetCount: string;
  /** 列头排序的三个人读名称。 */
  sortAsc: string;
  sortDesc: string;
  sortToggle: string;
  /** 数据视图为空时的提示。 */
  emptyDatasets: string;
}

export const FIGURES_COPY: Record<Locale, FiguresCopy> = {
  zh: {
    statistic: '统计量',
    sampleSize: 'n',
    sampleSizeMissing: '未在图注中单列',
    dataLink: '对应派生表',
    copyCaption: '复制图注',
    sortHint: '点列头排序：第一次升序，再点降序；空值始终排在最后。',
    rowsCols: '{rows} 行 × {cols} 列',
    datasetCount: '共 {total} 张派生表',
    sortAsc: '升序',
    sortDesc: '降序',
    sortToggle: '切换排序',
    emptyDatasets: '没有匹配的派生数据表。',
  },
  en: {
    statistic: 'Statistic',
    sampleSize: 'n',
    sampleSizeMissing: 'not registered for this figure',
    dataLink: 'Linked data table',
    copyCaption: 'Copy caption',
    sortHint: 'Select a column header to sort: first ascending, then descending; empty cells always stay last.',
    rowsCols: '{rows} rows × {cols} columns',
    datasetCount: '{total} derived tables',
    sortAsc: 'ascending',
    sortDesc: 'descending',
    sortToggle: 'toggle sort',
    emptyDatasets: 'No derived data table matches the query.',
  },
};
