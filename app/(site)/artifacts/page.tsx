import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Download } from 'lucide-react';
import { Ruler, type RulerMark } from '@/components/art/Ruler';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollHint, scrollHintText } from '@/components/ui/scroll-hint';
import { DataTable } from '@/components/viz/DataTable';
import type { DataTableColumn } from '@/components/viz/DataTable';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { getSite } from '@/lib/content';
import { formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import { getFolioByHref } from '@/lib/folio';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { Locale } from '@/lib/i18n/config';
import { CopyField } from './_components/CopyField';
import { ManifestScope } from './_components/ManifestScope';
import { PackageTree, type TreeNode } from './_components/PackageTree';
import { ARTIFACTS_COPY } from './_components/labels';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const title = t['artifacts.title'];
  const description = t['artifacts.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/artifacts' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/artifacts',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'Artifacts', locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

interface LocalizedTextPair {
  zh: string;
  en: string;
}

interface LocalizedTreeNode {
  name: string;
  note?: LocalizedTextPair;
  children?: LocalizedTreeNode[];
}

/**
 * 发布包结构来自 v9 归档包实测（cxr_trust_artifacts_v9.zip，2026-12-15 复验）。
 * 解压后顶层是 program/、papers/、audit/、release/ 与根文件；没有独立的
 * manifests/、predictions/、analysis/、paper/、code/ 目录：清单与冻结输出都在
 * program/ 下，重算脚本在 program/scripts/，审计 CLI 在 audit/。
 */
const PACKAGE_TREE: readonly LocalizedTreeNode[] = [
  {
    name: 'program/',
    note: {
      zh: '数据清单、冻结输出、源码、重算脚本与依赖锁',
      en: 'Data manifests, frozen outputs, source, recomputation scripts and dependency locks',
    },
    children: [
      {
        name: 'data/',
        note: {
          zh: 'manifests/：四份评测清单、三份跨模态清单与 MANIFEST_SHA256.json',
          en: 'manifests/: four evaluation manifests, three cross-modal manifests and MANIFEST_SHA256.json',
        },
      },
      {
        name: 'outputs/',
        note: {
          zh: '冻结预测与派生输出：matrix/、crossmodal/、geometry/、probe/、analysis_* 等',
          en: 'Frozen predictions and derived outputs: matrix/, crossmodal/, geometry/, probe/, analysis_* and more',
        },
      },
      {
        name: 'src/',
        note: {
          zh: 'cxr_trust/ 源码：inference/、models/、evaluation/、data/ 等',
          en: 'cxr_trust/ source: inference/, models/, evaluation/, data/ and more',
        },
      },
      {
        name: 'scripts/',
        note: {
          zh: '重算脚本 120–130、api_probe/ 与队列脚本，共 20 个文件',
          en: 'Recomputation scripts 120-130, api_probe/ and queue scripts, 20 files in total',
        },
      },
      {
        name: 'env/',
        note: {
          zh: '三份依赖锁：lock-chexagent.txt、lock-modern.txt、lock-vl.txt',
          en: 'Three dependency lock files: lock-chexagent.txt, lock-modern.txt, lock-vl.txt',
        },
      },
    ],
  },
  {
    name: 'papers/',
    note: {
      zh: '两篇手稿的 PDF 与 LaTeX 源树',
      en: 'PDFs and LaTeX source trees for two manuscripts',
    },
    children: [
      {
        name: 'main_v9/',
        note: {
          zh: 'main.pdf、main.tex、main.bbl、sections/、figures/、refs.bib',
          en: 'main.pdf, main.tex, main.bbl, sections/, figures/, refs.bib',
        },
      },
      {
        name: 'bench_v3/',
        note: {
          zh: 'main.pdf、main.tex、main.bbl、sections/、figures/、refs.bib',
          en: 'main.pdf, main.tex, main.bbl, sections/, figures/, refs.bib',
        },
      },
    ],
  },
  {
    name: 'audit/',
    note: {
      zh: '可安装的 CPU-only 审计 CLI（cxr_audit）与测试',
      en: 'Installable CPU-only audit CLI (cxr_audit) and tests',
    },
    children: [
      {
        name: 'cxr_audit/',
        note: {
          zh: 'CLI 与审计模块：cli、census、responsiveness、selective、io 等',
          en: 'CLI and audit modules: cli, census, responsiveness, selective, io and more',
        },
      },
      {
        name: 'tests/',
        note: { zh: 'test_audit.py', en: 'test_audit.py' },
      },
      {
        name: 'README.md · pyproject.toml',
        note: { zh: '说明与打包配置', en: 'Notes and packaging config' },
      },
    ],
  },
  {
    name: 'release/',
    note: {
      zh: '发布元数据：CITATION.cff 与 README.md',
      en: 'Release metadata: CITATION.cff and README.md',
    },
    children: [
      { name: 'CITATION.cff', note: { zh: '引用元数据', en: 'Citation metadata' } },
      { name: 'README.md', note: { zh: '发布说明', en: 'Release notes' } },
    ],
  },
  {
    name: 'REPRODUCING.md',
    note: {
      zh: '包根的复现说明；重算入口在 program/scripts/',
      en: 'Reproduction instructions at the package root; recomputation entry points are in program/scripts/',
    },
  },
  { name: 'SHA256SUMS.txt', note: { zh: '除本文件外，包内每个文件的 SHA-256', en: 'SHA-256 of every file in the package except this file' } },
  { name: 'README.md · CONTRIBUTING.md · CHANGELOG.md', note: { zh: '文档', en: 'Documentation' } },
  { name: 'LICENSE · NOTICE · CITATION.cff · .zenodo.json', note: { zh: '许可与引用元数据', en: 'Licence and citation metadata' } },
];

function toTreeNodes(nodes: readonly LocalizedTreeNode[], locale: Locale): TreeNode[] {
  return nodes.map((node) => ({
    name: node.name,
    note: node.note?.[locale],
    children: node.children === undefined ? undefined : toTreeNodes(node.children, locale),
  }));
}

interface SiteFigureManifest {
  figures?: { src: string; sha256: string }[];
}

interface SiteDataManifest {
  csv?: { file: string; sha256: string }[];
  images?: {
    stem: string;
    layers: { image: string; gland: string; eyelid: string };
    sha256: { image: string; gland: string; eyelid: string };
  }[];
}

async function readSiteJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), 'public', file), 'utf8')) as T;
  } catch {
    return null;
  }
}

interface SiteAssetCounts {
  /** 图表条目数（figures/manifest.json）。 */
  figures: number;
  /** CSV 条目数（data/manifest.json）。 */
  csvs: number;
  /** 演示影像原图数（每幅各一条哈希）。 */
  demoImages: number;
  /** 演示影像的两层掩膜数（腺体 + 睑缘，每层各一条哈希）。 */
  masks: number;
  /** 与 /verify 的 loadEntries 一致的条目总数：图表 + CSV + 原图 + 两层掩膜。 */
  total: number;
}

/**
 * 站内素材清单的条目数。口径与 /verify 的 loadEntries 一致：
 * 图表一条、CSV 一条、每条演示影像按「原图 + 两层掩膜」各一条哈希展开。
 * 这里从同一份 public JSON 现算，不把条目数写进文案；同时返回分项，
 * 供三步复现里说明「站内素材由哪几类构成」。
 * 若 /verify 的 loadEntries 改了展开方式，这里要同步（交付说明里已列出，建议后续抽到 lib/ 共享）。
 */
async function countSiteAssetEntries(): Promise<SiteAssetCounts> {
  const [figures, data] = await Promise.all([
    readSiteJson<SiteFigureManifest>('figures/manifest.json'),
    readSiteJson<SiteDataManifest>('data/manifest.json'),
  ]);

  const figureCount = figures?.figures?.length ?? 0;
  const csvCount = data?.csv?.length ?? 0;
  let demoImages = 0;
  let masks = 0;

  for (const image of data?.images ?? []) {
    const imageLayers = [image.sha256.image].filter((hash) => typeof hash === 'string' && hash.length > 0);
    const maskLayers = [image.sha256.gland, image.sha256.eyelid].filter(
      (hash) => typeof hash === 'string' && hash.length > 0,
    );

    demoImages += imageLayers.length;
    masks += maskLayers.length;
  }

  return {
    figures: figureCount,
    csvs: csvCount,
    demoImages,
    masks,
    total: figureCount + csvCount + demoImages + masks,
  };
}

/** 把文案里的 {releaseEntries} / {siteEntries} / {siteFigures} / {siteCsvs} / {siteDemoImages} / {siteMasks} 换成页面现算的数字。 */
function fillManifestTokens(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, value), template);
}

/** cxr_trust 模块职责，语义取自各模块 docstring，不做功能外推。 */
const CXR_MODULES: readonly { module: string; path: string; duty: LocalizedTextPair }[] = [
  {
    module: 'shifts',
    path: 'inference/shifts.py',
    duty: {
      zh: '图像退化算子的唯一实现，CXR 臂与跨模态臂共用同一套；退化格的像素摘要钉在测试里',
      en: 'The single implementation of image-degradation operators, shared by the CXR and cross-modal arms; pixel digests of degraded cells are pinned in tests',
    },
  },
  {
    module: 'schema',
    path: 'inference/schema.py',
    duty: {
      zh: '结构化输出 schema 与解析器；解析失败率与标签完整度单独报告',
      en: 'Structured-output schema and parser; parse-failure rate and label completeness are reported separately',
    },
  },
  {
    module: 'durable',
    path: 'inference/durable.py',
    duty: {
      zh: '崩溃安全的 append-only JSONL：append → fsync → 原子字节偏移 sidecar',
      en: 'Crash-safe append-only JSONL: append → fsync → atomic byte-offset sidecar',
    },
  },
  {
    module: 'runner',
    path: 'inference/runner.py',
    duty: { zh: '结构化推理 runner，带进度与断点续跑', en: 'Structured inference runner with progress and resumability' },
  },
  {
    module: 'prompts',
    path: 'inference/prompts.py',
    duty: { zh: '结构化 CXR 推理 prompt 模板', en: 'Structured CXR inference prompt templates' },
  },
  {
    module: 'prompts_crossmodal',
    path: 'inference/prompts_crossmodal.py',
    duty: {
      zh: '跨模态 prompt：契约段与 CXR 臂逐字相同，只换解剖名词与标签集',
      en: 'Cross-modal prompts: the contract block is verbatim identical to the CXR arm; only anatomy nouns and label sets change',
    },
  },
  {
    module: 'registry',
    path: 'models/registry.py',
    duty: { zh: '模型注册表，一个模型一条目、统一接口', en: 'Model registry: one entry per model, one interface' },
  },
  {
    module: 'generic',
    path: 'models/generic.py',
    duty: { zh: '通用 chat-template VLM wrapper，现代模型走单一代码路径', en: 'Generic chat-template VLM wrapper; modern models take a single code path' },
  },
  {
    module: 'metrics',
    path: 'evaluation/metrics.py',
    duty: { zh: '判别、校准与选择性预测指标（AUROC / ECE / AURC）', en: 'Discrimination, calibration and selective-prediction metrics (AUROC / ECE / AURC)' },
  },
  {
    module: 'trust',
    path: 'evaluation/trust.py',
    duty: { zh: 'shift-aware 选择性信任：复合风险、校准与决策策略', en: 'Shift-aware selective trust: composite risk, calibration and decision policy' },
  },
  {
    module: 'nih',
    path: 'data/nih.py',
    duty: { zh: 'NIH ChestX-ray14 数据准备', en: 'NIH ChestX-ray14 data preparation' },
  },
  {
    module: 'chexpert_rrg',
    path: 'data/chexpert_rrg.py',
    duty: { zh: 'CheXpert-plus-RRG 数据准备', en: 'CheXpert-plus-RRG data preparation' },
  },
];

interface PaperEntry {
  href: string;
  title: LocalizedTextPair;
  note: LocalizedTextPair;
}

const PAPERS: readonly PaperEntry[] = [
  {
    href: '/papers/resolve_v9.pdf',
    title: {
      zh: 'Responsiveness Before Reliance（v9）',
      en: 'Responsiveness Before Reliance (v9)',
    },
    note: { zh: '主论文手稿', en: 'Main-paper manuscript' },
  },
  {
    href: '/papers/benchmark_v3.pdf',
    title: {
      zh: 'Auditing the Denominator（bench v3）',
      en: 'Auditing the Denominator (bench v3)',
    },
    note: { zh: '分母审计篇手稿', en: 'Denominator-audit manuscript' },
  },
  {
    href: '/papers/mgd_v3_zh.pdf',
    title: {
      zh: 'Boundary Accuracy Does Not Predict Grading Correctness（v3 中文）',
      en: 'Boundary Accuracy Does Not Predict Grading Correctness (v3, Chinese)',
    },
    note: { zh: '睑板腺篇手稿', en: 'Meibomian-gland manuscript (v3, Chinese)' },
  },
];

/** GitHub 链接只显示 owner/repo，域名不在表里占字数。 */
function shortRepoLabel(href: string): string {
  const marker = 'github.com/';
  const index = href.indexOf(marker);

  return index === -1 ? href : href.slice(index + marker.length);
}

/** 逐条口径清单：每个数字都带自己的出处，而不是挤在一个「以上数据来自」的脚注里。 */
const LEDGER_IDS: readonly ClaimId[] = [
  'artifact.cxr_zenodo_mb',
  'artifact.cxr_commits',
  'artifact.cxr_controlled_files',
  'artifact.cxr_assertions_total',
  'artifact.cxr_ci_runs',
  'artifact.mgd_tests_passed',
  'artifact.mgd_quality_checks',
];

export default async function ArtifactsPage(): Promise<React.ReactElement> {
  const [locale, t, site, siteAssetCounts] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getSite(),
    countSiteAssetEntries(),
  ]);

  const copy = ARTIFACTS_COPY[locale];
  const tableScrollHint = scrollHintText('table', locale);
  const num = (id: ClaimId): number => Number(getClaim(id, locale).value);
  const fmt = (id: ClaimId): string => formatClaim(id, locale);

  const matched = num('artifact.cxr_sha256_matched');
  const total = num('artifact.cxr_sha256_total');
  const matchedDisplay = getClaim('artifact.cxr_sha256_matched', locale).display;
  const totalDisplay = getClaim('artifact.cxr_sha256_total', locale).display;
  const matchedContext = getClaim('artifact.cxr_sha256_matched', locale).context[locale];
  const matchedUnit = getClaim('artifact.cxr_sha256_matched', locale).unitLabel[locale];
  // 218 / 218 时两个 mark 落同一点：合并成一个标签，避免「218 个一致」「218 个条目」叠字。
  const checksumMarks: RulerMark[] =
    matched === total
      ? [
          { value: 0, label: '0' },
          { value: total, label: `${matchedDisplay} / ${totalDisplay} ${matchedUnit}` },
        ]
      : [
          { value: 0, label: '0' },
          { value: matched, label: fmt('artifact.cxr_sha256_matched') },
          { value: total, label: fmt('artifact.cxr_sha256_total') },
        ];

  const versionDoi = getClaim('doi.zenodo_version', locale);
  const conceptDoi = getClaim('doi.zenodo_concept', locale);

  const doiSocial = site.social.find((item) => item.kind === 'doi');
  const orcidSocial = site.social.find((item) => item.kind === 'orcid');
  const githubSocial = site.social.find((item) => item.kind === 'github');

  const folio = getFolioByHref('/artifacts');
  const toc = [
    { id: 'repro', label: locale === 'zh' ? '三步复现' : 'Three steps' },
    { id: 's1', label: copy.tableTitle },
    { id: 's2', label: copy.doiTitle },
    // 封面快速入口写的是 #checksums，这一节就沿用这个锚点。
    { id: 'checksums', label: copy.checksumTitle },
    { id: 's4', label: copy.treeTitle },
    { id: 's5', label: copy.papersTitle },
    { id: 's6', label: copy.modulesTitle },
    { id: 's7', label: copy.verify.title },
  ];

  const stepLinks: readonly { href: string; external: boolean }[] = [
    { href: doiSocial?.href ?? '#s3', external: doiSocial !== undefined },
    { href: '/verify', external: false },
    { href: '#s4', external: false },
  ];

  const moduleColumns: DataTableColumn[] = [
    { key: 'module', label: copy.modules.columns.module },
    { key: 'path', label: copy.modules.columns.path },
    { key: 'duty', label: copy.modules.columns.duty, sortable: false },
  ];

  const aside = (
    <Marginalia title={copy.asideTitle}>
      {/* 「本卷自成一份」已由封面的骑缝章说过一次，边注不再重复同一句。 */}
      <MarginalNote term={locale === 'zh' ? '证据' : 'Evidence'}>{copy.asideEvidence}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '要点' : 'Key point'}>{copy.asideKeyPoint}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '口径' : 'Scope'}>{copy.asideScope}</MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['artifacts.title'] }]} />
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      {/* 复现路径缩成三步：读者不必先读完七个章节才知道从哪儿下手。 */}
      <section id="repro" aria-labelledby="repro-heading" className="surface-card mt-8 flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <h2 id="repro-heading" className="font-serif text-xl leading-snug font-semibold text-fg">
            {copy.stepsHeading}
          </h2>
          <p className="max-w-3xl text-sm leading-relaxed text-fg-muted">{copy.stepsIntro}</p>
        </div>
        <ol className="grid gap-4 sm:grid-cols-3">
          {copy.steps.map((step, index) => {
            const link = stepLinks[index];
            const body = (
              <>
                {step.cta}
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            );

            return (
              <li
                key={step.title}
                className="flex flex-col gap-2 border-t border-line pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:first:border-l-0 sm:first:pl-0"
              >
                <span className="label-num text-fg-subtle">{String(index + 1).padStart(2, '0')}</span>
                <span className="font-medium text-fg">{step.title}</span>
                <span className="flex flex-1 flex-col gap-2 text-xs leading-relaxed text-fg-muted">
                  <span>
                    {fillManifestTokens(step.body, {
                      releaseEntries: totalDisplay,
                      siteEntries: String(siteAssetCounts.total),
                      siteFigures: String(siteAssetCounts.figures),
                      siteCsvs: String(siteAssetCounts.csvs),
                      siteDemoImages: String(siteAssetCounts.demoImages),
                      siteMasks: String(siteAssetCounts.masks),
                    })}
                  </span>
                  {step.command === undefined ? null : (
                    <code className="label-num w-fit max-w-full rounded-sm border border-line bg-surface-2 px-2 py-1 text-xs text-fg">
                      {step.command}
                    </code>
                  )}
                </span>
                {link === undefined ? null : link.external ? (
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-brand transition-colors duration-fast hover:text-fg"
                  >
                    {body}
                  </a>
                ) : (
                  <Link
                    href={link.href}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-brand transition-colors duration-fast hover:text-fg"
                  >
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
        <ManifestScope
          copy={copy.manifestScope}
          siteEntries={siteAssetCounts.total}
          releaseEntries={totalDisplay}
          scrollHint={tableScrollHint}
        />
      </section>

      <Section index="01" id="s1" eyebrow={t['artifacts.license']} title={copy.tableTitle}>
        <div className="flex flex-col gap-2">
        <div className="surface-card overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-sm">
            <caption className="px-4 py-3 text-left text-xs leading-relaxed text-fg-subtle">
              {copy.tableCaption}
            </caption>
            <thead>
              <tr className="border-b border-line bg-surface-2">
                <th scope="col" className="px-4 py-2.5 text-left font-medium text-fg-muted">
                  {copy.tableHeaders.artifact}
                </th>
                <th scope="col" className="px-4 py-2.5 text-left font-medium text-fg-muted">
                  {copy.tableHeaders.version}
                </th>
                <th scope="col" className="px-4 py-2.5 text-left font-medium text-fg-muted">
                  {copy.tableHeaders.license}
                </th>
                <th scope="col" className="px-4 py-2.5 text-left font-medium text-fg-muted">
                  {copy.tableHeaders.doi}
                </th>
                <th scope="col" className="px-4 py-2.5 text-left font-medium text-fg-muted">
                  {copy.tableHeaders.repository}
                </th>
              </tr>
            </thead>
            <tbody>
              {site.repos.map((repo) => (
                <tr key={repo.name} className="border-b border-line align-top last:border-b-0">
                  <th scope="row" className="px-4 py-3 text-left">
                    <span className="block font-mono text-sm break-all text-fg">{repo.name}</span>
                    <span className="mt-1 block max-w-md text-xs leading-relaxed text-fg-muted">{repo.note[locale]}</span>
                  </th>
                  <td className="px-4 py-3">
                    <span className="label-num text-fg-muted">{repo.version}</span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{repo.license}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {repo.doi === null ? (
                      <Badge variant="warn">{t['artifacts.noDoi']}</Badge>
                    ) : (
                      <CopyField
                        value={repo.doi}
                        label={t['artifacts.copyDoi']}
                        copiedLabel={t['common.copied']}
                        failedLabel={t['common.copyFailed']}
                      />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {repo.href === null ? (
                      <Badge variant="outline">{t['artifacts.unverified']}</Badge>
                    ) : (
                      <a
                        href={repo.href}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1.5 font-mono text-xs break-all text-brand transition-colors duration-fast hover:text-fg"
                      >
                        {shortRepoLabel(repo.href)}
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* 报告建议 2：390/320 下这张表在卡片内横滑，给一条可见提示（读屏由表格 caption 说明）。 */}
        <ScrollHint>{tableScrollHint}</ScrollHint>
        </div>
      </Section>

      <Section index="02" id="s2" eyebrow={t['artifacts.doi']} title={copy.doiTitle}>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{copy.doiSection.versionTitle}</CardTitle>
              <CardDescription>{copy.doiSection.versionBody}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <CopyField
                value={versionDoi.display}
                label={t['artifacts.copyDoi']}
                copiedLabel={t['common.copied']}
                failedLabel={t['common.copyFailed']}
                size="base"
              />
              <p className="text-xs leading-relaxed text-fg-muted">{versionDoi.context[locale]}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{copy.doiSection.conceptTitle}</CardTitle>
              <CardDescription>{copy.doiSection.conceptBody}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <CopyField
                value={conceptDoi.display}
                label={t['artifacts.copyDoi']}
                copiedLabel={t['common.copied']}
                failedLabel={t['common.copyFailed']}
                size="base"
              />
              <p className="text-xs leading-relaxed text-fg-muted">{conceptDoi.context[locale]}</p>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {doiSocial === undefined ? null : (
            <Button asChild variant="secondary" size="sm">
              <a href={doiSocial.href} target="_blank" rel="noreferrer noopener">
                {copy.doiSection.openRecord}
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </Button>
          )}
          {orcidSocial === undefined ? null : (
            <Button asChild variant="ghost" size="sm">
              <a href={orcidSocial.href} target="_blank" rel="noreferrer noopener">
                {orcidSocial.label}
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </Button>
          )}
          {githubSocial === undefined ? null : (
            <Button asChild variant="ghost" size="sm">
              <a href={githubSocial.href} target="_blank" rel="noreferrer noopener">
                {githubSocial.label}
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </Button>
          )}
        </div>
      </Section>

      <Section index="03" id="checksums" eyebrow={t['artifacts.checksum']} title={copy.checksumTitle}>
        {/* 左列 24rem：56px mono 下「218 / 218」约 302px，20rem 减 p-5 只有 280px 会把数字拆行（V-6）。 */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start">
          <div className="surface-card flex flex-col gap-2 p-5">
            <p className="eyebrow text-fg-subtle">{copy.checksum.headline}</p>
            {/* label-num 负责等宽与字距，内层负责字号：列表数字与正文数字同一套字形。 */}
            <p className="label-num leading-none text-ok">
              <span className="font-mono text-4xl font-bold whitespace-nowrap tabular">
                {matchedDisplay} / {totalDisplay}
              </span>
            </p>
            <p className="text-xs leading-relaxed text-fg-muted">{matchedContext}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Ruler
              min={0}
              max={total}
              cursor={matched}
              ariaLabel={
                locale === 'zh'
                  ? `SHA-256 一致文件数 ${matchedDisplay} / ${totalDisplay}`
                  : `SHA-256 matched files ${matchedDisplay} / ${totalDisplay}`
              }
              marks={checksumMarks}
            />
            <p className="text-xs leading-relaxed text-fg-subtle">{copy.checksum.rulerHint}</p>
          </div>
        </div>

        <h3 className="mt-10 mb-4 font-serif text-xl font-semibold text-fg">{copy.checksum.ledgerHeading}</h3>
        <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {LEDGER_IDS.map((id) => {
            const claim = getClaim(id, locale);

            return (
              <div key={id} className="flex flex-col gap-1 border-t border-line pt-3">
                <dt className="eyebrow text-fg-subtle">{claim.label[locale]}</dt>
                <dd className="flex flex-col gap-1">
                  <span className="font-mono text-xl font-semibold text-fg tabular">{formatClaim(id, locale)}</span>
                  <span className="text-xs leading-relaxed text-fg-muted">{claim.context[locale]}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      </Section>

      <Section index="04" id="s4" eyebrow={t['artifacts.tree']} title={copy.treeTitle} description={copy.treeDescription}>
        <Card>
          <CardContent className="pt-5">
            <PackageTree
              nodes={toTreeNodes(PACKAGE_TREE, locale)}
              labels={{
                expandAll: t['artifacts.tree.expand'],
                collapseAll: t['artifacts.tree.collapse'],
                ariaLabel: t['artifacts.tree'],
                itemCount: copy.tree.itemCount,
                totalCount: copy.tree.totalCount,
                hint: copy.tree.hint,
              }}
            />
          </CardContent>
        </Card>
      </Section>

      <Section
        index="05"
        id="s5"
        eyebrow={locale === 'zh' ? '手稿' : 'Manuscripts'}
        title={copy.papersTitle}
        description={copy.papers.description}
      >
        <div className="grid gap-6 lg:grid-cols-3">
          {PAPERS.map((paper) => (
            <Card key={paper.href}>
              <CardHeader>
                <CardTitle className="text-base">{paper.title[locale]}</CardTitle>
                <CardDescription>{paper.note[locale]}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Badge variant="warn">{locale === 'zh' ? '未发表手稿' : 'Unpublished manuscript'}</Badge>
                <Button asChild variant="secondary" size="sm">
                  <a href={paper.href} download>
                    <Download className="size-4" aria-hidden="true" />
                    {t['common.download']} PDF
                  </a>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>

      <Section index="06" id="s6" eyebrow="cxr_trust" title={copy.modulesTitle}>
        <div className="flex flex-col gap-2">
          <DataTable
            columns={moduleColumns}
            rows={CXR_MODULES.map((row) => ({ module: row.module, path: row.path, duty: row.duty[locale] }))}
            caption={copy.modules.caption}
            captionHint={copy.modules.sortHint}
            sortable
            sortLabels={copy.modules.sortLabels}
          />
          <ScrollHint>{tableScrollHint}</ScrollHint>
        </div>
      </Section>

      <Section index="07" id="s7" eyebrow={t['nav.verify']} title={copy.verify.title} description={copy.verify.body}>
        <Button asChild variant="primary">
          <Link href="/verify">
            {copy.verify.cta}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </Section>
    </FolioLayout>
  );
}
