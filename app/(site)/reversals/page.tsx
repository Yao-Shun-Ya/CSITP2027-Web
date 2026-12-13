import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { CompareFilm, DossierCover, FolioLayout, Marginalia, MarginalNote } from '@/components/dossier';
import { FigureCard } from '@/components/sections/FigureCard';
import { Badge } from '@/components/ui/badge';
import { getFigures, getReversals } from '@/lib/content';
import { formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import { getFolioByHref } from '@/lib/folio';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { ReversalLab } from './_components/ReversalLab';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['reversals.title'];
  const description = t['reversals.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/reversals' },
    openGraph: {
      title,
      description,
      url: '/reversals',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=P1-P4`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

/** 图表墙只挑与四个反转直接对应的三张，其余在 /figures。 */
const RELATED_FIGURE_FILES = ['fig01_four_reversals', 'fig02_responsiveness', 'fig05_blank_null'] as const;

export default async function ReversalsPage(): Promise<React.ReactElement> {
  const [locale, t, reversals, figures] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getReversals(),
    getFigures('main'),
  ]);

  const folio = getFolioByHref('/reversals');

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
    { id: 'lab', label: t['reversals.title'] },
    { id: 'compare', label: t['reversals.naive'] },
    { id: 'figures', label: t['figures.title'] },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="验证范围">
        两项全六模型验证，两项部分检查点验证。不得写成四项全部复制。
      </MarginalNote>
      <MarginalNote term="怎么读">
        先拖实验台，再看并排对照；证据与出处写在每条反转下方。
      </MarginalNote>
      <MarginalNote term="口径">
        页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。
      </MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['reversals.title'] }]} />
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      <Section id="lab" index="01" tier="lg" eyebrow="P1 — P4" title={t['reversals.title']} description={t['reversals.subtitle']}>
        <ReversalLab
          intro={t['reversals.interactive.hint']}
          scopeHeading={t['reversals.scope']}
          r1={{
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
            scopeNote: r1.scope[locale],
          }}
          r2={{
            controlLabel: c2.label,
            controlHint: c2.hint,
            blankJaccard: num('reversal.r2_qwen3_blank_jaccard'),
            realRealJaccard: num('reversal.r2_qwen3_real_real_jaccard'),
            blankLabel: r2Blank.label,
            blankNote: r2Blank.note,
            realLabel: r2Real.label,
            realNote: r2Real.note,
            gapLabel: 'Δnull',
            gapUnit: '',
            scopeNote: r2.scope[locale],
          }}
          r3={{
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
            scopeNote: r3.scope[locale],
          }}
          r4={{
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
            scopeNote: r4.scope[locale],
          }}
        />
      </Section>

      <Section
        id="compare"
        index="02"
        tier="lg"
        eyebrow={t['reversals.naive']}
        title="两套结论并排看"
        description={t['reversals.precondition']}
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
                  value: item.value,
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
                <p className="label-num text-fg-subtle">
                  {t['reversals.source']}：{reversal.source}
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

      <Section id="figures" index="03" tier="md" eyebrow={t['figures.title']} title="对应的论文插图" description={t['figures.subtitle']}>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {relatedFigures.map((figure) => (
            <FigureCard
              key={figure.id}
              src={figure.src}
              alt={figure.alt[locale]}
              title={figure.title[locale]}
              caption={figure.caption[locale]}
              source={figure.source}
              pdfHref={figure.pdf}
            />
          ))}
        </div>
      </Section>
    </FolioLayout>
  );
}
