import type { ComponentType } from 'react';
import { BootstrapGlyph } from './BootstrapGlyph';
import { CensusGlyph } from './CensusGlyph';
import { ConformalGlyph } from './ConformalGlyph';
import { ContractGlyph } from './ContractGlyph';
import { DenominatorGlyph } from './DenominatorGlyph';
import { LedgerGlyph } from './LedgerGlyph';
import { NullModelGlyph } from './NullModelGlyph';
import { OperatingPointGlyph } from './OperatingPointGlyph';
import { QwkGlyph } from './QwkGlyph';
import { ReversalGlyph } from './ReversalGlyph';
import { SegmentGlyph } from './SegmentGlyph';
import { SilentFailureGlyph } from './SilentFailureGlyph';
import type { GlyphProps } from './DenominatorGlyph';

export {
  BootstrapGlyph,
  CensusGlyph,
  ConformalGlyph,
  ContractGlyph,
  DenominatorGlyph,
  LedgerGlyph,
  NullModelGlyph,
  OperatingPointGlyph,
  QwkGlyph,
  ReversalGlyph,
  SegmentGlyph,
  SilentFailureGlyph,
};
export type { GlyphProps } from './DenominatorGlyph';

export type GlyphName =
  | 'denominator'
  | 'nullModel'
  | 'operatingPoint'
  | 'contract'
  | 'segment'
  | 'qwk'
  | 'bootstrap'
  | 'reversal'
  | 'census'
  | 'silentFailure'
  | 'conformal'
  | 'ledger';

/** 按名字取图形：数据里存名字，渲染时再查表，避免把组件塞进 JSON。 */
export const Glyph: Record<GlyphName, ComponentType<GlyphProps>> = {
  denominator: DenominatorGlyph,
  nullModel: NullModelGlyph,
  operatingPoint: OperatingPointGlyph,
  contract: ContractGlyph,
  segment: SegmentGlyph,
  qwk: QwkGlyph,
  bootstrap: BootstrapGlyph,
  reversal: ReversalGlyph,
  census: CensusGlyph,
  silentFailure: SilentFailureGlyph,
  conformal: ConformalGlyph,
  ledger: LedgerGlyph,
};
