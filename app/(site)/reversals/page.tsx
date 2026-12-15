import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { CompareFilm } from '@/components/dossier/CompareFilm';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { FigureCard } from '@/components/sections/FigureCard';
import { Badge } from '@/components/ui/badge';
import { getFigures, getReversals } from '@/lib/content';
import { formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import { getFolioByHref } from '@/lib/folio';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { Locale } from '@/lib/i18n/config';
import { ReversalLab, type ReversalScope } from './_components/ReversalLab';
import { pickLocalized } from '@/lib/shared/localized';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const title = t['reversals.title'];
  const description = t['reversals.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/reversals' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/reversals',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'P1-P4', locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

/** 图表墙只挑与四个反转直接对应的三张，其余在 /figures。 */
const RELATED_FIGURE_FILES = ['fig01_four_reversals', 'fig02_responsiveness', 'fig05_blank_null'] as const;

const MATRIX_LABELS = {
  zh: {
    caption: '四项反转的验证强度不同，读之前先看这张表：两项全六模型验证，两项只覆盖部分检查点。',
    reversal: '反转',
    strength: '验证强度',
    coverage: '覆盖范围',
    labTitle: '先看反转实验台',
    labEyebrow: '实验台 · P1–P4',
    compareTitle: '两套结论并排看',
    compareDesc: '左栏是读者会得出的结论，右栏是检查前置条件之后的结论；中间那条竖线可以拖。',
    compareEyebrow: '对照',
    figuresTile: '对应的论文插图',
    figuresEyebrow: '插图',
    reset: '复位',
    tocLab: '实验台',
    tocCompare: '结论对照',
    tocFigures: '对应插图',
    asideTitle: '边注',
    asideEvidence: '证据',
    asideEvidenceBody: '每条反转都列证据条目与 claim 出处；数值改动会在构建期被 claims 校验拦下。',
    asideRead: '怎么读',
    asideReadBody: '先读强度对照表，再拖实验台，最后看并排对照；证据与出处写在每条反转下方。',
    asideCaliber: '口径',
  },
  en: {
    caption: 'The four reversals differ in how strongly they are validated. Two cover all six models; two cover only a subset of checkpoints.',
    reversal: 'Reversal',
    strength: 'Validation strength',
    coverage: 'Coverage',
    labTitle: 'Start with the reversal lab',
    labEyebrow: 'Lab · P1–P4',
    compareTitle: 'Two conclusions, side by side',
    compareDesc: 'The left column is the conclusion a reader would draw; the right one is the conclusion after checking preconditions. Drag the vertical divider between them.',
    compareEyebrow: 'Comparison',
    figuresTile: 'The paper figures behind these reversals',
    figuresEyebrow: 'Figures',
    reset: 'Reset',
    tocLab: 'Lab',
    tocCompare: 'Comparison',
    tocFigures: 'Figures',
    asideTitle: 'Marginalia',
    asideEvidence: 'Evidence',
    asideEvidenceBody: 'Every reversal lists its evidence entries and claim sources; any number change is caught at build time by the claims audit.',
    asideRead: 'How to read',
    asideReadBody: 'Read the strength table first, then drag the lab, then compare both conclusions side by side. Evidence and sources sit under each reversal.',
    asideCaliber: 'Scope',
  },
} as const;

/** 「全六模型验证：…」按冒号切成强度标签与覆盖范围；强度等级只从中文口径判定，和语言无关。 */
function splitScope(reversal: { scope: { zh: string; en: string } }, locale: 'zh' | 'en'): ReversalScope {
  const separator = locale === 'zh' ? '：' : ': ';
  const text = reversal.scope[locale];
  const index = text.indexOf(separator);
  const label = index === -1 ? text : text.slice(0, index);
  const note = index === -1 ? '' : text.slice(index + separator.length).trim();

  return {
    level: reversal.scope.zh.startsWith('全六模型') ? 'full' : 'partial',
    label,
    note,
  };
}

/**
 * 数据层的出处与证据值可能是纯字符串（当前：仓库里的中文出处 / 复合读数）或 {zh,en}。
 * 页面按两种形态取，缺 en 时回退中文；数据层补上 en 之后无需再改页面。
 */
type Localizable = string | { zh: string; en?: string };

function pick(value: Localizable, locale: Locale): string {
  if (typeof value === 'string') {
    return value;
  }

  return locale === 'zh' ? value.zh : (value.en ?? value.zh);
}

export default async function ReversalsPage(): Promise<React.ReactElement> {
  const [locale, t, reversals, figures] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getReversals(),
    getFigures('main'),
  ]);

  const folio = getFolioByHref('/reversals');
  const copy = MATRIX_LABELS[locale];

  const byId = new Map(reversals.map((reversal) => [reversal.id, reversal]));
  const r1 = byId.get('r1');
  const r2 = byId.get('r2');
  const r3 = byId.get('r3');
  const r4 = byId.get('r4');

  if (r1 === undefined || r2 === undefined || r3 === undefined || r4 === undefined) {
    throw new Error('reversals.json 缺少 r1-r4 之一，页面无法组装实验台。');
  }

  const num = (id: ClaimId): number => Number(getClaim(id, locale).value);

  // interactive 是 slider / toggle 的判别联合：按 kind 收窄后才有 unit 与 options。
  const sliderControl = (reversal: (typeof reversals)[number]): { label: string; hint: string; unit: string } => {
    const interactive = reversal.interactive;
    if (interactive === undefined || interactive.kind !== 'slider') {
      return { label: t['reversals.control'], hint: '', unit: '' };
    }

    return {
      label: interactive.control.label[locale],
      hint: interactive.control.hint[locale],
      unit: interactive.control.unit[locale],
    };
  };

  const toggleOptions = (reversal: (typeof reversals)[number]): { first: string; second: string } => {
    const interactive = reversal.interactive;
    if (interactive === undefined || interactive.kind !== 'toggle') {
      return { first: '4-bit', second: 'bf16' };
    }

    return {
      first: interactive.control.options[0]?.label[locale] ?? '4-bit',
      second: interactive.control.options[1]?.label[locale] ?? 'bf16',
    };
  };

  const readout = (
    reversal: (typeof reversals)[number],
    index: number,
  ): { label: string; unit: string; note: string } => {
    const item = reversal.interactive?.readouts[index];

    return {
      label: item?.label[locale] ?? '',
      unit: item?.unit[locale] ?? '',
      note: item?.note?.[locale] ?? '',
    };
  };

  const c1 = sliderControl(r1);
  const c2 = sliderControl(r2);
  const c3 = sliderControl(r3);
  const c4 = sliderControl(r4);
  const o4 = toggleOptions(r4);

  const r1Distinct = readout(r1, 0);
  const r1Identical = readout(r1, 1);
  const r2Blank = readout(r2, 0);
  const r2Real = readout(r2, 1);
  const r3Recall = readout(r3, 0);
  const r3Fp = readout(r3, 1);
  const r4Vrs = readout(r4, 0);
  const r4Reasoning = readout(r4, 1);

  const relatedFigures = figures.filter((figure) =>
    RELATED_FIGURE_FILES.some((file) => figure.src.endsWith(`/${file}.png`)),
  );

  const toc = [
    { id: 'lab', label: copy.tocLab },
    { id: 'compare', label: copy.tocCompare },
    { id: 'figures', label: copy.tocFigures },
  ];

  const aside = (
    <Marginalia title={copy.asideTitle}>
      {/* 「本卷自成一份」由封面骑缝章说一次即可；边注只讲这一页独有的证据与读法。 */}
      <MarginalNote term={copy.asideEvidence}>{copy.asideEvidenceBody}</MarginalNote>
      <MarginalNote term={copy.asideRead}>{copy.asideReadBody}</MarginalNote>
      <MarginalNote term={copy.asideCaliber}>
        {locale === 'zh' ? (
          <>
            关键数字经 <code className="label-num">lib/claims</code> 输出，带口径与禁止用法。
          </>
        ) : (
          <>
            Key numbers are emitted through <code className="label-num">lib/claims</code> with their basis.
          </>
        )}
      </MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['reversals.title'] }]} />
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      {/* 章节标题不再复用卷名：封面已经给过 h1，第一节改成「先看…」这类动作标题。
          说明文字也不重复封面那句问题——重复一次就成了模板噪音。 */}
      <Section id="lab" index="01" tier="lg" eyebrow={copy.labEyebrow} title={copy.labTitle}>
        <ReversalLab
          intro={t['reversals.interactive.hint']}
          matrixLabels={{
            caption: copy.caption,
            reversal: copy.reversal,
            strength: copy.strength,
            coverage: copy.coverage,
          }}
          r1={{
            locale,
            code: r1.code,
            title: r1.title[locale],
            controlLabel: c1.label,
            controlHint: c1.hint,
            controlUnit: c1.unit,
            totalImages: num('data.padchest_studies'),
            distinctMin: num('reversal.r1_distinct_answers_min'),
            distinctMax: num('reversal.r1_distinct_answers_max'),
            identicalMinPct: num('reversal.r1_identical_reply_min_pct'),
            identicalMaxPct: num('reversal.r1_identical_reply_max_pct'),
            modelsBlind: num('reversal.r1_models_blind'),
            modelsTotal: num('reversal.r1_models_total'),
            distinctLabel: r1Distinct.label,
            distinctUnit: r1Distinct.unit,
            distinctNote: r1Distinct.note,
            identicalLabel: r1Identical.label,
            identicalUnit: r1Identical.unit,
            identicalNote: r1Identical.note,
            scope: splitScope(r1, locale),
            resetLabel: copy.reset,
            scopeHeading: t['reversals.scope'],
          }}
          r2={{
            locale,
            code: r2.code,
            title: r2.title[locale],
            controlLabel: c2.label,
            controlHint: c2.hint,
            blankJaccard: num('reversal.r2_qwen3_blank_jaccard'),
            realRealJaccard: num('reversal.r2_qwen3_real_real_jaccard'),
            deltaNull: num('reversal.r2_qwen3_delta_null'),
            blankLabel: r2Blank.label,
            blankNote: r2Blank.note,
            realLabel: r2Real.label,
            realNote: r2Real.note,
            gapLabel: 'Δnull',
            gapUnit: '',
            scope: splitScope(r2, locale),
            resetLabel: copy.reset,
            scopeHeading: t['reversals.scope'],
          }}
          r3={{
            locale,
            code: r3.code,
            title: r3.title[locale],
            controlLabel: c3.label,
            controlHint: c3.hint,
            controlUnit: c3.unit,
            deltaRecallMaxPp: num('reversal.r3_delta_recall_pp'),
            deltaRecallCiLo: num('reversal.r3_delta_recall_ci_lo'),
            deltaRecallCiHi: num('reversal.r3_delta_recall_ci_hi'),
            deltaPosRateMaxPp: num('reversal.r3_delta_pos_rate_pp'),
            precisionDropMaxPp: num('reversal.r3_delta_precision_pp'),
            fpStart: num('reversal.r3_false_positives_before'),
            fpEnd: num('reversal.r3_false_positives_after'),
            recallLabel: r3Recall.label,
            recallUnit: r3Recall.unit,
            recallNote: r3Recall.note,
            posRateLabel: 'Δpos rate',
            posRateUnit: 'pp',
            precisionLabel: 'Δprecision',
            precisionUnit: 'pp',
            fpLabel: r3Fp.label,
            fpUnit: r3Fp.unit,
            fpNote: r3Fp.note,
            scope: splitScope(r3, locale),
            resetLabel: copy.reset,
            scopeHeading: t['reversals.scope'],
          }}
          r4={{
            locale,
            code: r4.code,
            title: r4.title[locale],
            controlLabel: c4.label,
            controlHint: c4.hint,
            option4bitLabel: o4.first,
            optionBf16Label: o4.second,
            vrsLabel: r4Vrs.label,
            vrsNote: r4Vrs.note,
            vrs4bit: num('reversal.r4_vrs_4bit'),
            vrsBf16: num('reversal.r4_vrs_bf16'),
            vrsRatio: num('reversal.r4_vrs_ratio'),
            reasoningLabel: r4Reasoning.label,
            reasoningUnit: r4Reasoning.unit,
            reasoningNote: r4Reasoning.note,
            reasoning4bitPct: num('reversal.r4_reasoning_4bit_pct'),
            reasoningBf16Pct: num('reversal.r4_reasoning_bf16_pct'),
            scope: splitScope(r4, locale),
            resetLabel: copy.reset,
            scopeHeading: t['reversals.scope'],
          }}
        />
      </Section>

      <Section
        id="compare"
        index="02"
        tier="lg"
        eyebrow={copy.compareEyebrow}
        title={copy.compareTitle}
        description={copy.compareDesc}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          {reversals.map((reversal) => (
            <div key={reversal.id} className="flex flex-col gap-3">
              <CompareFilm
                code={reversal.code}
                title={reversal.title[locale]}
                naive={reversal.naiveConclusion[locale]}
                audited={reversal.auditedConclusion[locale]}
                scope={reversal.scope[locale]}
                evidence={reversal.evidence.map((item) => ({
                  label: item.label[locale],
                  value: pick(item.value, locale),
                  unit: item.unit[locale].length > 0 ? item.unit[locale] : undefined,
                }))}
                labels={{
                  naive: t['reversals.naive'],
                  audited: t['reversals.audited'],
                  scope: t['reversals.scope'],
                  evidence: t['reversals.evidence'],
                  drag: t['reversals.drag'],
                }}
              />
              <div className="flex flex-col gap-2 px-1">
                {/* 出处行本身来自数据（多为中文仓库路径），分隔符必须随语言走，否则英文页会冒出全角冒号。 */}
                <p className="label-num text-fg-subtle">
                  {`${t['reversals.source']}${locale === 'zh' ? '：' : ': '}${pick(reversal.source, locale)}`}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {reversal.relatedClaims.map((claimId) => (
                    <Badge
                      key={claimId}
                      variant="mono"
                      title={getClaim(claimId as ClaimId, locale).context[locale]}
                    >
                      {formatClaim(claimId as ClaimId, locale)}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="figures" index="03" tier="md" eyebrow={copy.figuresEyebrow} title={copy.figuresTile} description={t['figures.subtitle']}>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {relatedFigures.map((figure) => (
            <FigureCard
              key={figure.id}
              src={figure.src}
              alt={figure.alt[locale]}
              title={figure.title[locale]}
              caption={figure.caption[locale]}
              source={pickLocalized(figure.source, locale)}
              pdfHref={figure.pdf}
            />
          ))}
        </div>
      </Section>
    </FolioLayout>
  );
}
