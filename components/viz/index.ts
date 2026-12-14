export { BarCompare, type BarCompareDatum, type BarCompareProps } from './BarCompare';
export { Waterfall, type WaterfallProps, type WaterfallStep } from './Waterfall';
export {
  RiskCoverage,
  type RiskCoveragePoint,
  type RiskCoverageProps,
  type RiskCoverageSeries,
} from './RiskCoverage';
export {
  DenominatorCensus,
  type CensusGroup,
  type DenominatorCensusProps,
} from './DenominatorCensus';
export { FlipMatrix, type FlipMatrixItem, type FlipMatrixProps } from './FlipMatrix';
export { QwkCeiling, type QwkCeilingItem, type QwkCeilingProps } from './QwkCeiling';
export { Sparkline, type SparklineProps } from './Sparkline';
export {
  ScatterPlot,
  type MarkerShape,
  type ScatterPlotProps,
  type ScatterPoint,
  type ScatterReferenceLine,
  type ScatterSeries,
} from './ScatterPlot';
export {
  DataTable,
  type DataTableColumn,
  type DataTableProps,
  type DataTableSort,
  type DataTableSortLabels,
  type SortDirection,
} from './DataTable';
// ⚠️ CsvViewer 故意不从 barrel 导出：它是「展开派生表 / 点开数据视图」才需要的重组件
// （CSV 解析器 + 整表渲染）。只要它挂在 barrel 上，任何一处 `import { X } from '@/components/viz'`
// 都会把整个 viz 套件 + CsvViewer 拖进那个路由的首屏 chunk（实测 /figures 因此多下载 9.8 KB）。
// 需要的文件请深 import：`import { CsvViewer } from '@/components/viz/CsvViewer'`，
// 并用 next/dynamic 把它推成按需 chunk（见 app/(site)/figures/_components/FigureGallery.tsx）。
export { MetricTile, type MetricTileProps } from './MetricTile';
export { formatNumber, interpolateAt, TONE_VAR, type VizTone } from './shared';
