import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { FolioLayout, Marginalia, MarginalNote, Stamp } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { ALineBody } from './_components/ALineBody';
import { BLineBody } from './_components/BLineBody';
import { SectionIndex } from '../_components/SectionIndex';
import { ThesisBand } from '../_components/ThesisBand';

const LINES = ['a-line', 'b-line'] as const;

type Line = (typeof LINES)[number];

interface LineMeta {
  /** 子卷字母：属第 01 卷（研究总览）。 */
  sub: 'A' | 'B';
  kicker: string;
  navLabel: string;
  /** 页面 h1。 */
  title: string;
  /** OG / <title> 用：带父卷，便于在分享卡片上定位。 */
  metaTitle: string;
  description: string;
  /** 这一卷回答什么：一句话，不重复 h1。 */
  question: string;
  /** 本页结论：30 字以内，先给答案再给证据。 */
  thesis: string;
  /** 阴性结果卷：页首与预注册判据都要用同一枚裁决章。 */
  negative: boolean;
  toc: readonly { id: string; label: string }[];
  aside: readonly { term: string; body: string }[];
}

/**
 * 子卷元信息。
 *
 * 编号口径：子卷不另起分母，写成「第 01 卷 · 子卷 A」——
 * 全站分母只有 DossierCover 里一个（FOLIO_COUNT），子卷不再出现 "/ 12" 或 "/ 11"，
 * 这样「12 卷」「卷 02 / 12」「第 01 卷 · 子卷 A」三种说法才不打架。
 */
const LINE_META: Record<Line, LineMeta> = {
  'a-line': {
    sub: 'A',
    kicker: 'A 线',
    navLabel: 'A 线',
    title: '医学 VLM 评测的可识别性',
    metaTitle: 'A 线 · 医学 VLM 评测的可识别性',
    description:
      '四项前置条件与四个反转：把「模型不看图」「模型更鲁棒」「量化损害能力」这些结论逐一放回测量系统里检验。',
    question:
      '把「模型不看图」「模型更鲁棒」「量化损害能力」这些结论逐一放回测量系统里检验。四项前置条件缺一不可，缺一条结论就会被反转。',
    thesis: '四条结论都能被前置条件反转；选择性信任框架按阴性结果公开。',
    negative: false,
    toc: [
      { id: 'matrix', label: '主矩阵' },
      { id: 'datasets', label: '三层数据' },
      { id: 'ledger', label: '调用台账' },
      { id: 'reversals', label: '四个反转' },
      { id: 'silent-failure', label: '静默失败' },
      { id: 'probe', label: '读出探针' },
      { id: 'geometry', label: '几何 sweep' },
      { id: 'negative', label: '阴性结果' },
      { id: 'figures', label: '相关图表' },
    ],
    aside: [
      {
        term: '口径',
        body: '「六个检查点」只指 CXR 主矩阵；LLaVA-Med 是仅做报告生成的第七模型，不进模式合规矩阵。',
      },
      {
        term: '验证范围',
        body: '四项反转里两项全六模型验证、两项部分检查点验证，不得声称四项全部复制。',
      },
      {
        term: '读法',
        body: '先看主矩阵与四个反转，再看静默失败象限；阴性结果必须与四个反转一起读。',
      },
    ],
  },
  'b-line': {
    sub: 'B',
    kicker: 'B 线',
    navLabel: 'B 线',
    title: '睑板腺分割的决策对齐评测',
    metaTitle: 'B 线 · 睑板腺分割的决策对齐评测',
    description:
      '把分割指标与临床分级正确性解耦，受控误差注入加指标审计加预注册训练干预。结论是阴性结果：H0 不被拒绝。',
    question:
      '把分割指标与临床分级正确性解耦，用受控误差注入、指标审计与预注册训练干预检验「分割更好是否等于分级更准」。',
    thesis: 'C1、C3 未过预注册判据，C2 通过，H0 不被拒绝。',
    negative: true,
    toc: [
      { id: 'dataset', label: '数据集画像' },
      { id: 'design', label: '实验设计' },
      { id: 'results', label: '四架构结果' },
      { id: 'verdict', label: '预注册判据' },
      { id: 'spearman', label: '跨 run 相关性' },
      { id: 'ceiling', label: '人类天花板' },
      { id: 'external', label: '外部零样本' },
      { id: 'layers', label: '影像三层' },
      { id: 'figures', label: '相关图表' },
    ],
    aside: [
      {
        term: '口径',
        body: 'HD95 单位是像素（px），未做物理标定，不能读成毫米；Dice 与 HD95 都只是分割层面的指标。',
      },
      {
        term: '预注册',
        body: '三条判据在训练前声明并在代码里硬编码，结果出来后不再修改；只读 C2 会得出相反结论。',
      },
      {
        term: '阴性结果',
        body: 'C1 FAIL / C2 PASS / C3 FAIL，干预在预注册判据层面没有通过，按原样公开。',
      },
    ],
  },
};

function isLine(value: string): value is Line {
  return (LINES as readonly string[]).includes(value);
}

export function generateStaticParams(): { line: Line }[] {
  return LINES.map((line) => ({ line }));
}

interface LinePageProps {
  params: Promise<{ line: string }>;
}

export async function generateMetadata({ params }: LinePageProps): Promise<Metadata> {
  const { line } = await params;

  if (!isLine(line)) {
    return { title: '找不到这一页' };
  }

  const meta = LINE_META[line];

  return {
    title: meta.metaTitle,
    description: meta.description,
    openGraph: {
      title: meta.metaTitle,
      description: meta.description,
      images: [
        `/api/og?title=${encodeURIComponent(meta.metaTitle)}&subtitle=${encodeURIComponent(meta.description)}&kicker=${encodeURIComponent(meta.kicker)}`,
      ],
    },
    twitter: { card: 'summary_large_image', title: meta.metaTitle, description: meta.description },
    alternates: { canonical: `/research/${line}` },
  };
}

export default async function ResearchLinePage({ params }: LinePageProps): Promise<React.ReactElement> {
  const { line } = await params;

  if (!isLine(line)) {
    notFound();
  }

  const [locale, t] = await Promise.all([getLocale(), getServerDictionary()]);
  const meta = LINE_META[line];
  const parent = getFolioByHref('/research');

  const aside = (
    <div className="flex flex-col gap-4">
      <Marginalia title="边注">
        {meta.aside.map((note) => (
          <MarginalNote key={note.term} term={note.term}>
            {note.body}
          </MarginalNote>
        ))}
        <MarginalNote term="相关卷宗">
          <span className="flex flex-col gap-1">
            <Link href="/research" className="tick-hover text-brand">
              研究总览
            </Link>
            <Link href="/reversals" className="tick-hover text-brand">
              四个反转
            </Link>
            <Link href="/compliance" className="tick-hover text-brand">
              口径与声明
            </Link>
          </span>
        </MarginalNote>
      </Marginalia>
      {/* 卷脊目录只在 2xl 出现，这一档（1280–1535）用边注栏加一份互斥的页内目录。 */}
      <SectionIndex items={meta.toc} />
    </div>
  );

  return (
    <FolioLayout
      aside={aside}
      toc={meta.toc.map((item) => ({ ...item }))}
      folioNo={parent?.no}
      folioTitle={parent?.title[locale]}
    >
      <div className="pt-6">
        <Breadcrumbs
          items={[
            { label: t['nav.home'], href: '/' },
            { label: t['research.title'], href: '/research' },
            { label: meta.navLabel },
          ]}
        />
      </div>

      {/* 子卷页眉：卷号 + 裁决章 + h1 + 一句话问题。
          它替代了原先整屏的 hero，首屏剩下的高度全部让给正文。 */}
      <header className="mt-5 flex flex-col gap-3.5">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="eyebrow text-fg-subtle">
            第 <span className="label-num">{parent?.no ?? '01'}</span> 卷 · 子卷{' '}
            <span className="label-num">{meta.sub}</span>
          </span>
          <span aria-hidden="true" className="h-px w-6 bg-rule" />
          <Stamp label="本卷自成一份" tone="info" />
          {meta.negative ? <Stamp label="阴性结果" tone="negative" /> : null}
        </p>

        <h1 className="font-serif text-4xl leading-[1.25] font-bold text-fg">{meta.title}</h1>
        <p className="max-w-3xl text-base leading-relaxed text-fg-muted">{meta.question}</p>
      </header>

      <ThesisBand className="mt-5">{meta.thesis}</ThesisBand>

      {line === 'a-line' ? <ALineBody locale={locale} /> : <BLineBody locale={locale} />}
    </FolioLayout>
  );
}
