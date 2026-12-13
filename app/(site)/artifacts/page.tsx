import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Download } from 'lucide-react';
import { Ruler } from '@/components/art/Ruler';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { DataTable, type DataTableColumn } from '@/components/viz';
import { getSite } from '@/lib/content';
import { formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { StatGrid } from '../_components/StatGrid';
import { PackageTree, type TreeNode } from './_components/PackageTree';
import { DossierCover, FolioLayout, Marginalia, MarginalNote } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['artifacts.title'];
  const description = t['artifacts.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/artifacts' },
    openGraph: {
      title,
      description,
      url: '/artifacts',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=Artifacts`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

/** 发布包结构逐字来自 D:\Paper\release\README.md，不做补充推测。 */
const PACKAGE_TREE: readonly TreeNode[] = [
  {
    name: 'manifests/',
    note: '四份评测清单、三份跨模态清单与 MANIFEST_SHA256.json',
    children: [
      { name: 'MANIFEST_SHA256.json', note: '清单的字节数与 SHA-256，CI 逐项校验' },
      { name: 'evaluation manifests ×4', note: '评测清单' },
      { name: 'cross-modal manifests ×3', note: '跨模态清单' },
    ],
  },
  {
    name: 'predictions/',
    note: '冻结预测 JSONL：CXR 矩阵、跨模态面板与中继臂',
    children: [
      { name: 'CXR matrix JSONL', note: '六模型主矩阵' },
      { name: 'cross-modal panel JSONL', note: '三模态本地臂' },
      { name: 'relay arm JSONL', note: '中继臂，零传输错误' },
    ],
  },
  {
    name: 'analysis/',
    note: '表格背后的派生 CSV',
    children: [
      { name: 'analysis_crossmodal/', note: '跨模态 P1/P2/P3' },
      { name: 'analysis_harness/', note: '工件普查、成本与故障注入' },
      { name: 'analysis_geometry/', note: '几何对照汇总' },
      { name: 'probe/', note: '冻结编码器线性探针 AUROC' },
    ],
  },
  {
    name: 'paper/',
    note: 'main_v9.pdf 与 LaTeX 源树',
    children: [
      { name: 'main_v9.pdf', note: '未发表手稿' },
      { name: 'LaTeX source tree', note: 'sections / figures / refs.bib' },
    ],
  },
  {
    name: 'code/',
    note: '重算每张表所需的全部脚本',
    children: [
      { name: '120–130', note: '重算脚本' },
      { name: 'api_probe/', note: '探针实验' },
      { name: 'audit/', note: '可安装的 CPU-only 审计 CLI（cxr-audit）' },
    ],
  },
  { name: 'SHA256SUMS.txt', note: '包内每个文件的 SHA-256' },
  { name: 'README.md · REPRODUCING.md · CONTRIBUTING.md · CHANGELOG.md', note: '文档' },
  { name: 'LICENSE · NOTICE · CITATION.cff · .zenodo.json', note: '许可与引用元数据' },
];

/** cxr_trust 模块职责，语义取自各模块 docstring，不做功能外推。 */
const CXR_MODULES: readonly { module: string; path: string; duty: string }[] = [
  {
    module: 'shifts',
    path: 'inference/shifts.py',
    duty: '图像退化算子的唯一实现，CXR 臂与跨模态臂共用同一套；退化格的像素摘要钉在测试里',
  },
  {
    module: 'schema',
    path: 'inference/schema.py',
    duty: '结构化输出 schema 与解析器；解析失败率与标签完整度单独报告',
  },
  {
    module: 'durable',
    path: 'inference/durable.py',
    duty: '崩溃安全的 append-only JSONL：append → fsync → 原子字节偏移 sidecar',
  },
  {
    module: 'runner',
    path: 'inference/runner.py',
    duty: '结构化推理 runner，带进度与断点续跑',
  },
  {
    module: 'prompts',
    path: 'inference/prompts.py',
    duty: '结构化 CXR 推理 prompt 模板',
  },
  {
    module: 'prompts_crossmodal',
    path: 'inference/prompts_crossmodal.py',
    duty: '跨模态 prompt：契约段与 CXR 臂逐字相同，只换解剖名词与标签集',
  },
  {
    module: 'registry',
    path: 'models/registry.py',
    duty: '模型注册表，一个模型一条目、统一接口',
  },
  {
    module: 'generic',
    path: 'models/generic.py',
    duty: '通用 chat-template VLM wrapper，现代模型走单一代码路径',
  },
  {
    module: 'metrics',
    path: 'evaluation/metrics.py',
    duty: '判别、校准与选择性预测指标（AUROC / ECE / AURC）',
  },
  {
    module: 'trust',
    path: 'evaluation/trust.py',
    duty: 'shift-aware 选择性信任：复合风险、校准与决策策略',
  },
  {
    module: 'nih',
    path: 'data/nih.py',
    duty: 'NIH ChestX-ray14 数据准备',
  },
  {
    module: 'chexpert_rrg',
    path: 'data/chexpert_rrg.py',
    duty: 'CheXpert-plus-RRG 数据准备',
  },
];

const MODULE_COLUMNS: readonly DataTableColumn[] = [
  { key: 'module', label: '模块' },
  { key: 'path', label: '路径' },
  { key: 'duty', label: '职责' },
];

const PAPERS: readonly { href: string; title: string; note: string }[] = [
  { href: '/papers/resolve_v9.pdf', title: 'Responsiveness Before Reliance（v9）', note: '主论文手稿' },
  { href: '/papers/benchmark_v3.pdf', title: 'Auditing the Denominator（bench v3）', note: '分母审计篇手稿' },
  { href: '/papers/mgd_v3_zh.pdf', title: 'Boundary Accuracy Does Not Predict Grading Correctness（v3 中文）', note: '睑板腺篇手稿' },
];

export default async function ArtifactsPage(): Promise<React.ReactElement> {
  const [locale, t, site] = await Promise.all([getLocale(), getServerDictionary(), getSite()]);

  const num = (id: ClaimId): number => Number(getClaim(id, locale).value);
  const fmt = (id: ClaimId): string => formatClaim(id, locale);

  const matched = num('artifact.cxr_sha256_matched');
  const total = num('artifact.cxr_sha256_total');

  const doiSocial = site.social.find((item) => item.kind === 'doi');
  const orcidSocial = site.social.find((item) => item.kind === 'orcid');

  const folio = getFolioByHref('/artifacts');
  const toc = [
    { id: 's1', label: t['artifacts.title'] },
    { id: 's2', label: '两个 DOI，一个指向版本，一个指向概念' },
    { id: 's3', label: '逐文件校验和' },
    { id: 's4', label: '发布包结构' },
    { id: 's5', label: '论文 PDF' },
    { id: 's6', label: 'cxr_trust 模块清单' },
    { id: 's7', label: '想自己核对一遍？' },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="独立性">本卷自成一份，不依赖其他卷。</MarginalNote>
      <MarginalNote term="要点">唯一可引用 DOI 属于软件工件，不属于论文。</MarginalNote>
      <MarginalNote term="口径">页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。</MarginalNote>
    </Marginalia>
  );

  return (
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['artifacts.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section index="01" id="s1" eyebrow={t['nav.artifacts']} title={t['artifacts.title']} description={t['artifacts.subtitle']}>
          <div className="grid gap-6 lg:grid-cols-3">
            {site.repos.map((repo) => (
              <Card key={repo.name}>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="font-mono text-base">{repo.name}</CardTitle>
                    <Badge variant="mono">{repo.version}</Badge>
                    <Badge variant="outline">{repo.license}</Badge>
                  </div>
                  <CardDescription>{repo.note[locale]}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {repo.doi === null ? (
                    <Badge variant="warn">{t['artifacts.noDoi']}</Badge>
                  ) : (
                    <div className="flex items-center gap-2">
                      <code className="font-mono text-xs text-fg-muted">{repo.doi}</code>
                      <CopyButton value={repo.doi} label={t['artifacts.copyDoi']} />
                    </div>
                  )}
                  {repo.href === null ? (
                    <Badge variant="outline">{t['artifacts.unverified']}</Badge>
                  ) : (
                    <Button asChild variant="secondary" size="sm">
                      <a href={repo.href} target="_blank" rel="noreferrer noopener">
                        {t['artifacts.repo']}
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </a>
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>

        <Section index="02" id="s2"
          eyebrow={t['artifacts.doi']}
          title="两个 DOI，一个指向版本，一个指向概念"
          description="这是软件工件的 DOI，不是论文的 DOI。三篇论文手稿目前没有 DOI、也没有 arXiv 编号。"
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>version DOI · v9</CardTitle>
                <CardDescription>引用时用这个：它固定指向本次发布的那个包。</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center gap-3">
                <code className="font-mono text-sm text-fg">10.5281/zenodo.24483387</code>
                <CopyButton value="10.5281/zenodo.24483387" label={t['artifacts.copyDoi']} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>concept DOI · 全部版本</CardTitle>
                <CardDescription>跨版本稳定；包内容变更时 version DOI 会变，concept DOI 不变。</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center gap-3">
                <code className="font-mono text-sm text-fg">10.5281/zenodo.24483386</code>
                <CopyButton value="10.5281/zenodo.24483386" label={t['artifacts.copyDoi']} />
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {doiSocial === undefined ? null : (
              <Button asChild variant="secondary" size="sm">
                <a href={doiSocial.href} target="_blank" rel="noreferrer noopener">
                  Zenodo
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
          </div>
        </Section>

        <Section index="03" id="s3" eyebrow={t['artifacts.checksum']} title="逐文件校验和" description={t['artifacts.checksum.verified']}>
          <StatGrid
            items={[
              { label: t['artifacts.checksum'], value: `${fmt('artifact.cxr_sha256_matched')} / ${fmt('artifact.cxr_sha256_total')}`, tone: 'ok' },
              { label: t['artifacts.version'], value: fmt('artifact.cxr_zenodo_mb'), tone: 'brand' },
              { label: '提交', value: fmt('artifact.cxr_commits'), tone: 'brand' },
              { label: '受控文件', value: fmt('artifact.cxr_controlled_files'), tone: 'brand' },
              { label: '断言级通过', value: fmt('artifact.cxr_assertions_total'), tone: 'accent' },
              { label: 'CI 运行', value: fmt('artifact.cxr_ci_runs'), tone: 'accent' },
              { label: 'MGD 测试通过', value: fmt('artifact.mgd_tests_passed'), tone: 'ok' },
              { label: 'MGD 门禁检查项', value: fmt('artifact.mgd_quality_checks'), tone: 'ok' },
            ]}
            cols={4}
          />

          <div className="mt-8 flex flex-col gap-3">
            <p className="text-sm text-fg-muted">
              清单里的每个文件都能被第三方独立复算；这一页展示的只是核对结果，不是结论。
            </p>
            <Ruler
              min={0}
              max={total}
              cursor={matched}
              ariaLabel={`SHA-256 一致文件数 ${String(matched)} / ${String(total)}`}
              marks={[
                { value: 0, label: '0' },
                { value: matched, label: fmt('artifact.cxr_sha256_matched') },
                { value: total, label: fmt('artifact.cxr_sha256_total') },
              ]}
            />
          </div>
        </Section>

        <Section index="04" id="s4" eyebrow={t['artifacts.tree']} title="发布包结构" description="包里不含影像与模型权重。">
          <Card>
            <CardContent className="pt-5">
              <PackageTree
                nodes={[...PACKAGE_TREE]}
                expandAllLabel={t['artifacts.tree.expand']}
                collapseAllLabel={t['artifacts.tree.collapse']}
                ariaLabel={t['artifacts.tree']}
              />
            </CardContent>
          </Card>
        </Section>

        <Section index="05" id="s5" eyebrow="手稿" title="论文 PDF" description="三篇均为未发表手稿，尚未公开、尚无平台编号、尚未正式发表。">
          <div className="grid gap-6 lg:grid-cols-3">
            {PAPERS.map((paper) => (
              <Card key={paper.href}>
                <CardHeader>
                  <CardTitle className="text-base">{paper.title}</CardTitle>
                  <CardDescription>{paper.note}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <Badge variant="warn">未发表手稿</Badge>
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

        <Section index="06" id="s6" eyebrow="架构" title="cxr_trust 模块清单" description="职责取自各模块 docstring，不做功能外推。">
          <DataTable
            columns={[...MODULE_COLUMNS]}
            rows={CXR_MODULES.map((row) => ({ ...row }))}
            caption="program/src/cxr_trust 下的模块与职责"
          />
        </Section>

        <Section index="07" id="s7" eyebrow={t['nav.verify']} title="想自己核对一遍？" description={t['verify.subtitle']}>
          <Button asChild variant="primary">
            <Link href="/verify">
              {t['nav.verify']}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </Section>
    </FolioLayout>
  );
}
