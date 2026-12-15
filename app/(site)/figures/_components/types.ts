// /figures 的数据形状：页面（server）把 content 与 claims 推导好，客户端只负责呈现与筛选。
import type { DataTableColumn } from '@/components/viz/DataTable';
import type { FigureMeta } from './figureMeta';

export type FigureGroup = 'main' | 'bench' | 'stage2' | 'mgd';

export interface GalleryFigure {
  id: string;
  group: FigureGroup;
  title: string;
  caption: string;
  alt: string;
  src: string;
  pdf?: string;
  source: string;
  /** n / 统计量 / 口径 三行元数据。 */
  meta: FigureMeta;
  /** 这张图对应的派生数据表（source 里点了名的 CSV）。 */
  dataset?: { id: string; title: string; rowCount: number };
}

export interface GalleryDataset {
  id: string;
  title: string;
  description: string;
  file: string;
  source: string;
  columns: DataTableColumn[];
  rowCount: number;
}
