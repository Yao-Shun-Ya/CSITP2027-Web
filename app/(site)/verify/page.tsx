import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollHint, scrollHintText } from '@/components/ui/scroll-hint';
import { formatClaim } from '@/lib/claims';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { Locale } from '@/lib/i18n/config';
import { HashVerifier, type HashVerifierLabels, type ManifestEntry } from './_components/HashVerifier';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { getFolioByHref } from '@/lib/folio';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const title = t['verify.title'];
  const description = t['verify.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/verify' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/verify',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'Verify', locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

interface FigureManifest {
  figures?: { src: string; sha256: string }[];
}

interface DataManifest {
  csv?: { file: string; sha256: string }[];
  images?: { stem: string; layers: { image: string; gland: string; eyelid: string }; sha256: { image: string; gland: string; eyelid: string } }[];
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), 'public', file), 'utf8')) as T;
  } catch {
    return null;
  }
}

/**
 * 影像 JPG 在素材管线里被重编码过，所以它们的清单哈希是「落地文件」的哈希；
 * 图表与 CSV 是逐字节复制，其哈希同时等于源文件哈希。
 * 这个区别不写清楚，访客拿源文件来比对就会得到一串无意义的「不一致」。
 */
async function loadEntries(): Promise<ManifestEntry[]> {
  const [figures, data] = await Promise.all([
    readJson<FigureManifest>('figures/manifest.json'),
    readJson<DataManifest>('data/manifest.json'),
  ]);

  const entries: ManifestEntry[] = [];

  for (const figure of figures?.figures ?? []) {
    entries.push({ path: figure.src, sha256: figure.sha256, origin: 'source' });
  }
  for (const csv of data?.csv ?? []) {
    entries.push({ path: csv.file, sha256: csv.sha256, origin: 'source' });
  }
  for (const image of data?.images ?? []) {
    entries.push({ path: image.layers.image, sha256: image.sha256.image, origin: 'landed' });
    entries.push({ path: image.layers.gland, sha256: image.sha256.gland, origin: 'landed' });
    entries.push({ path: image.layers.eyelid, sha256: image.sha256.eyelid, origin: 'landed' });
  }

  return entries;
}

/**
 * 页面级文案：新增部分按 WORK_RULES 第四节内联，中英各一份。
 *
 * 十条铁律的正文也进了这份常量：原文逐字来自 D:\Paper\README.md 第 8 节，
 * 中文页仍然逐字引用（不改写、不补充）；英文页给同等约束力的译文，
 * 并在 rulesNote 里写明「中文原文为准」——英文模式不再整段中文。
 */
interface VerifyCopy {
  toc: { verifier: string; steps: string; limits: string; local: string; rules: string };
  s1Title: string;
  s1Desc: string;
  stepsTitle: string;
  stepsDesc: string;
  steps: readonly { title: string; body: string }[];
  limitsTitle: string;
  limitsDesc: string;
  limitHashTitle: string;
  limitHashBody: string;
  limitHashFoot: string;
  limitSizeTitle: string;
  limitSizeBody: string;
  limitSizeFoot: string;
  localTitle: string;
  localDesc: string;
  localPoints: readonly { title: string; body: string }[];
  localCaveat: string;
  localCodeDigest: string;
  localCodeWorker: string;
  rulesTitle: string;
  rulesDesc: string;
  rulesNote: string;
  /** 十条铁律：中文页逐字引用原文，英文页给译文；条数与顺序两边一致。 */
  tenRules: readonly string[];
  /** 验证器只管站内素材清单：这句话在 A-5 里是防止 /artifacts 的读者把两份清单读混。 */
  boundary: { text: string; link: string };
  aside: { independence: string; privacy: string; scope: string; keyboard: string };
  /** 传给 HashVerifier 的全部标签（含新增的无障碍标签）。 */
  labels: HashVerifierLabels;
}

const COPY: Record<Locale, VerifyCopy> = {
  zh: {
    toc: { verifier: '拖进来试一下', steps: '三步验证', limits: '两条限制', local: '文件不离开本机', rules: '十条铁律' },
    s1Title: '拖进来试一下',
    s1Desc: '在浏览器里算 SHA-256，与站内素材清单逐行比对。不上传任何文件。',
    stepsTitle: '三步验证',
    stepsDesc: '站内素材清单里的每个文件都能被第三方独立复算。',
    steps: [
      {
        title: '取文件',
        body: '从站内素材清单里挑一个条目，把对应文件下载到本机。文件名需与清单一致，验证器按文件名匹配。',
      },
      {
        title: '在浏览器里算 SHA-256',
        body: '把文件拖进上面的区域，或用键盘选中文件。计算在 Web Worker 里完成，文件内容不离开你的浏览器。',
      },
      {
        title: '与站内素材清单逐行比对',
        body: '一致就标绿，不一致就标红；站内素材清单里没有的文件会标为「清单里没有这个文件」，不会算作失败。',
      },
    ],
    limitsTitle: '两条必须说清楚的限制',
    limitsDesc: '否则「不一致」这个结论会被误读。',
    limitHashTitle: '落地文件哈希 vs 源文件哈希',
    limitHashBody:
      '图表与 CSV 是逐字节复制，清单哈希等于源文件哈希。演示影像的 JPG 在站内被重编码过，清单记录的是落地文件的哈希——拿原始 JPG 来比对会得到「不一致」，那不是损坏。',
    limitHashFoot: '验证器会在每一行上标出它比对的是哪一种哈希。',
    limitSizeTitle: '隐私与体积上限',
    limitSizeBody:
      '文件只在你自己的浏览器里读取与计算，不上传任何服务器。超过 64 MB 的文件会被直接拒绝，因为 SHA-256 的浏览器实现不支持流式计算。',
    limitSizeFoot: '站内素材清单共 {count} 个条目，全部可试跑。',
    localTitle: '文件不离开本机',
    localDesc: '这一句不是承诺，是代码事实。下面是验证器实际用到的那几个接口。',
    localPoints: [
      {
        title: '只有一个计算入口：crypto.subtle',
        body: '摘要由浏览器内置的 WebCrypto 计算，输入是你本机的 ArrayBuffer。页面里没有上传接口，也没有把 File 对象发给任何服务端。',
      },
      {
        title: '换算放在 Web Worker 里',
        body: '同源的本地线程，几十 MB 的文件不会把主线程拖到掉帧。Worker 起不来时回退到主线程，功能不受影响。',
      },
      {
        title: '读文件用 File.arrayBuffer()',
        body: '内容只在内存里。因为 crypto.subtle.digest 不支持流式，超过上限的文件直接拒绝，不读进内存。',
      },
      {
        title: '唯一的网络请求是「示例清单试跑」',
        body: '那一步从本站 GET 公开清单里的素材文件，是你主动发起的下载。拖入本机文件时没有任何网络请求。',
      },
    ],
    localCaveat: '想自己确认：打开浏览器开发者工具的 Network 面板，再拖一个文件进来，不会出现新的请求。',
    localCodeDigest: `const buffer = await file.arrayBuffer();\nconst digest = await crypto.subtle.digest('SHA-256', buffer);`,
    localCodeWorker: `new Worker(new URL('./hash-worker.ts', import.meta.url), { type: 'module' })`,
    rulesTitle: '十条铁律',
    rulesDesc: '这些约束比任何一次实验结果都更长期有效。',
    rulesNote: '以上十条逐字引用自研究规范原文第 8 节，不翻译，以便与原始文档逐句核对。',
    tenRules: [
      '数据、PHI、报告文本、token 与密钥永不入库。',
      '正式结果只能由脚本产生，不能来自 notebook 里的手工路径。',
      '所有模型输出解析为统一 JSON；解析失败率与标签完整度单独报告。',
      '所有切分在患者或病灶层面不交叉。',
      '报告判别力时必须同时报告校准与操作点。',
      '关键比较给聚类 bootstrap 区间；配对比较用配对子集。',
      '先预检后全量；预检不通过不启动长跑。',
      '任何一个数字都必须能回到冻结产物，且能由第三方重算。',
      '图表由脚本从冻结 CSV 重生成，不允许手改数据点。',
      '负性结果与失败模式必须报告，不得只保留显著项。',
    ],
    boundary: {
      text: '本验证器核对的是站内素材清单（{count} 个条目：图表 / CSV / 演示掩膜），不含发布包 SHA256SUMS（{release}，需在本地用 sha256sum -c 核对）。',
      link: '到工件页看发布包校验',
    },
    aside: {
      independence: '本卷自成一份，不依赖其他卷。',
      privacy: '文件不会离开你的浏览器：计算全部在本机完成。',
      scope: '关键数字经 lib/claims 输出，带口径与禁止用法。',
      keyboard: '不用鼠标也能验证：Tab 到「选择文件」，回车即可。',
    },
    labels: {
      drop: '把文件拖到这里',
      dropHint: '或使用下面的「选择文件」；计算全部在本机完成',
      chooseFile: '选择文件',
      checking: '校验中',
      pass: '一致',
      fail: '不一致',
      mismatch: '不在站内素材清单里',
      sample: '用示例清单试跑',
      reset: '清空',
      manifest: '站内素材清单',
      done: '校验完成',
      expected: '清单值',
      actual: '实测值',
      noFile: '还没有选择文件',
      privacy: '文件不会离开你的浏览器',
      tooLarge: '文件过大，未读取',
      allPass: '全部一致',
      originSource: '源文件哈希',
      originLanded: '落地文件哈希',
      sampleFailed: '示例清单取不到，站点素材可能尚未部署。',
      fetchFailed: '取不到这个文件',
      statusLabel: '状态',
      summaryTemplate: '共 {total} 个文件，{pass} 个一致，{fail} 个不一致',
      summaryUnknown: '，{count} 个清单里没有',
      summaryTooLarge: '，{count} 个文件过大',
      summaryUnreadable: '，{count} 个文件取不到',
    },
  },
  en: {
    toc: { verifier: 'Try it', steps: 'Three steps', limits: 'Two limits', local: 'Stays on your machine', rules: 'Ten rules' },
    s1Title: 'Drop a file in',
    s1Desc: 'Compute SHA-256 in your browser and compare it line by line with the site-asset manifest. No file is uploaded.',
    stepsTitle: 'Three steps',
    stepsDesc: 'Every file in the manifest can be recomputed independently by a third party.',
    steps: [
      {
        title: 'Get the file',
        body: 'Pick an entry from the public manifest and download that file to your machine. The file name must match the manifest: the verifier matches by name.',
      },
      {
        title: 'Compute SHA-256 in the browser',
        body: 'Drop the file into the area above, or select it with the keyboard. The digest is computed in a Web Worker and the file content never leaves your browser.',
      },
      {
        title: 'Compare line by line with the site-asset manifest',
        body: 'A match is marked green, a mismatch red; a file that is not in the site-asset manifest is labelled as such and is not counted as a failure.',
      },
    ],
    limitsTitle: 'Two limits worth stating',
    limitsDesc: 'Otherwise the word "mismatch" gets misread.',
    limitHashTitle: 'Landed-file hash vs source-file hash',
    limitHashBody:
      'Figures and CSVs are copied byte for byte, so their manifest hash equals the source hash. The demo JPGs were re-encoded inside the site, and the manifest records the landed-file hash — comparing an original JPG will report a mismatch, and that is not corruption.',
    limitHashFoot: 'The verifier labels which of the two hashes each row compares.',
    limitSizeTitle: 'Privacy and the size ceiling',
    limitSizeBody:
      'Files are read and hashed in your own browser only; nothing is uploaded. Files above 64 MB are rejected outright because the browser SHA-256 implementation does not support streaming.',
    limitSizeFoot: 'The site-asset manifest holds {count} entries; all of them can be tried.',
    localTitle: 'Why the file stays on your machine',
    localDesc: 'This is a code fact, not a promise. These are the interfaces the verifier actually uses.',
    localPoints: [
      {
        title: 'One computation entry point: crypto.subtle',
        body: 'The digest comes from the browser built-in WebCrypto, over an ArrayBuffer on your machine. The page has no upload endpoint and never sends the File object to a server.',
      },
      {
        title: 'The work runs in a Web Worker',
        body: 'A same-origin local thread, so tens of megabytes do not stall the main thread. If the worker cannot start, the page falls back to the main thread and still verifies.',
      },
      {
        title: 'Files are read with File.arrayBuffer()',
        body: 'Content stays in memory. Because crypto.subtle.digest cannot stream, files above the ceiling are rejected instead of being read in.',
      },
      {
        title: 'The only network request is the sample run',
        body: 'That step GETs public manifest files from this site — a download you start yourself. Dropping a local file triggers no network request at all.',
      },
    ],
    localCaveat:
      'To check it yourself: open the Network panel of your browser developer tools, then drop a file in — no new request appears.',
    localCodeDigest: `const buffer = await file.arrayBuffer();\nconst digest = await crypto.subtle.digest('SHA-256', buffer);`,
    localCodeWorker: `new Worker(new URL('./hash-worker.ts', import.meta.url), { type: 'module' })`,
    rulesTitle: 'Ten rules',
    rulesDesc: 'These constraints outlive any single experimental result.',
    rulesNote:
      'The ten rules above are translated from section 8 of the research specification; the Chinese original in the Chinese edition is authoritative, so each line can still be checked against the source sentence by sentence.',
    tenRules: [
      'Data, PHI, report text, tokens and keys never enter the database.',
      'Official results can only be produced by scripts, never by a manual path in a notebook.',
      'All model outputs are parsed into one JSON schema; parse-failure rate and label completeness are reported separately.',
      'No split crosses patients or lesions.',
      'Report discriminative power only together with calibration and the operating point.',
      'Key comparisons carry clustered bootstrap intervals; paired comparisons use paired subsets.',
      'Precheck before the full run; if the precheck fails, the long run is not started.',
      'Every number must trace back to a frozen artifact and be recomputable by a third party.',
      'Figures are regenerated from frozen CSVs by scripts; data points are never edited by hand.',
      'Negative results and failure modes must be reported; never keep only the significant items.',
    ],
    boundary: {
      text: 'This verifier checks the site-asset manifest ({count} entries: figures, CSVs, demo masks), not the release-package SHA256SUMS ({release}, which must be verified locally with sha256sum -c).',
      link: 'See the release-package check on the artifacts page',
    },
    aside: {
      independence: 'This volume stands on its own; no other volume is required.',
      privacy: 'The file never leaves your browser: all computation happens locally.',
      scope: 'Key numbers are emitted through lib/claims with their basis.',
      keyboard: 'Verification works without a mouse: Tab to "Choose files" and press Enter.',
    },
    labels: {
      drop: 'Drop a file here',
      dropHint: 'or use "Choose files" below; all computation happens on your machine',
      chooseFile: 'Choose files',
      checking: 'Verifying',
      pass: 'Match',
      fail: 'Mismatch',
      mismatch: 'Not in the site-asset manifest',
      sample: 'Try with the sample manifest',
      reset: 'Clear',
      manifest: 'Site-asset manifest',
      done: 'Verification complete',
      expected: 'Manifest value',
      actual: 'Measured value',
      noFile: 'No file selected yet',
      privacy: 'Your file never leaves your browser',
      tooLarge: 'File too large, not read',
      allPass: 'All match',
      originSource: 'Source-file hash',
      originLanded: 'Landed-file hash',
      sampleFailed: 'The sample manifest could not be fetched; the site assets may not be deployed yet.',
      fetchFailed: 'Could not fetch this file',
      statusLabel: 'Status',
      summaryTemplate: '{total} files: {pass} match, {fail} mismatch',
      summaryUnknown: '; {count} not in the manifest',
      summaryTooLarge: '; {count} too large',
      summaryUnreadable: '; {count} could not be fetched',
    },
  },
};

export default async function VerifyPage(): Promise<React.ReactElement> {
  const [locale, t, entries] = await Promise.all([getLocale(), getServerDictionary(), loadEntries()]);

  const copy = COPY[locale];
  const folio = getFolioByHref('/verify');
  const toc = [
    { id: 'verifier', label: copy.toc.verifier },
    { id: 'steps', label: copy.toc.steps },
    { id: 'limits', label: copy.toc.limits },
    { id: 'local', label: copy.toc.local },
    { id: 'rules', label: copy.toc.rules },
  ];

  const aside = (
    <Marginalia title={locale === 'zh' ? '边注' : 'Margin'}>
      <MarginalNote term={locale === 'zh' ? '独立性' : 'Independence'}>{copy.aside.independence}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '要点' : 'Key point'}>{copy.aside.privacy}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '无障碍' : 'Accessibility'}>{copy.aside.keyboard}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '口径' : 'Scope'}>{copy.aside.scope}</MarginalNote>
    </Marginalia>
  );

  const sizeFoot = copy.limitSizeFoot.replace('{count}', String(entries.length));
  const boundaryText = copy.boundary.text
    .replace('{count}', String(entries.length))
    .replace('{release}', formatClaim('artifact.cxr_sha256_total', locale));

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['verify.title'] }]} />
        {/* 封面给 H1；首节标题改成动作（「拖进来试一下」），同屏不再出现两个同名大标题。 */}
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      <Section
        id="verifier"
        index="01"
        eyebrow={t['nav.verify']}
        title={copy.s1Title}
        description={copy.s1Desc}
      >
        <HashVerifier entries={entries} labels={copy.labels} />
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 text-xs leading-relaxed text-fg-muted">
          <span className="max-w-3xl">{boundaryText}</span>
          <Link
            href="/artifacts"
            className="inline-flex items-center gap-1.5 font-medium text-brand transition-colors duration-fast hover:text-fg"
          >
            {copy.boundary.link}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </p>
      </Section>

      <Section index="02" id="steps" eyebrow={locale === 'zh' ? '方法' : 'Method'} title={copy.stepsTitle} description={copy.stepsDesc}>
        <ol className="grid gap-6 lg:grid-cols-3">
          {copy.steps.map((step, index) => (
            <li key={step.title}>
              <Card className="h-full">
                <CardHeader>
                  <span aria-hidden="true" className="label-num text-fg-subtle">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <CardTitle>{step.title}</CardTitle>
                  <CardDescription>{step.body}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        index="03"
        id="limits"
        eyebrow={locale === 'zh' ? '边界' : 'Boundaries'}
        title={copy.limitsTitle}
        description={copy.limitsDesc}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{copy.limitHashTitle}</CardTitle>
              <CardDescription>{copy.limitHashBody}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-fg-muted">{copy.limitHashFoot}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{copy.limitSizeTitle}</CardTitle>
              <CardDescription>{copy.limitSizeBody}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-fg-muted">{sizeFoot}</p>
            </CardContent>
          </Card>
        </div>
      </Section>

      <Section
        index="04"
        id="local"
        eyebrow={locale === 'zh' ? '实现' : 'Implementation'}
        title={copy.localTitle}
        description={copy.localDesc}
      >
        <ol className="flex flex-col gap-6">
          {copy.localPoints.map((point, index) => (
            <li key={point.title} className="flex flex-col gap-2 border-t border-line pt-4 first:border-t-0 first:pt-0">
              <div className="flex items-baseline gap-3">
                <span aria-hidden="true" className="label-num text-fg-subtle">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="font-serif text-base leading-snug font-semibold text-fg">{point.title}</h3>
              </div>
              <p className="max-w-3xl pl-8 text-sm leading-relaxed text-fg-muted">{point.body}</p>
            </li>
          ))}
        </ol>

        {/* 建议 2：代码块保留横向滚动（pre 可聚焦，键盘也能滚），窄屏下方给一行横滑提示。
            没有在 <sm 改成 break-all 折行：`import.meta.url` / `SHA-256` 这类 token 被从中间
            劈开比横滑更难读；提示已明确告知可以左右滑动查看完整代码。 */}
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <pre tabIndex={0} className="overflow-x-auto rounded-md border border-line bg-surface-2 p-4 text-xs leading-relaxed text-fg">
              <code className="label-num block whitespace-pre">{copy.localCodeDigest}</code>
            </pre>
            <ScrollHint>{scrollHintText('code', locale)}</ScrollHint>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <pre tabIndex={0} className="overflow-x-auto rounded-md border border-line bg-surface-2 p-4 text-xs leading-relaxed text-fg">
              <code className="label-num block whitespace-pre">{copy.localCodeWorker}</code>
            </pre>
            <ScrollHint>{scrollHintText('code', locale)}</ScrollHint>
          </div>
        </div>

        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-fg-muted">{copy.localCaveat}</p>
      </Section>

      <Section
        index="05"
        id="rules"
        eyebrow={locale === 'zh' ? '铁律' : 'Rules'}
        title={copy.rulesTitle}
        description={copy.rulesDesc}
      >
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <ol className="flex flex-col gap-3">
              {copy.tenRules.map((rule, index) => (
                <li key={rule} className="flex gap-3 border-b border-line pb-3 last:border-b-0 last:pb-0">
                  <span aria-hidden="true" className="label-num shrink-0 pt-0.5 text-fg-subtle">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm leading-relaxed text-fg" lang={locale === 'zh' ? 'zh-CN' : undefined}>
                    {rule}
                  </span>
                </li>
              ))}
            </ol>
            <p className="border-t border-line pt-4 text-xs leading-relaxed text-fg-subtle">{copy.rulesNote}</p>
          </CardContent>
        </Card>
      </Section>
    </FolioLayout>
  );
}
