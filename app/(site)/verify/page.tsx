import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerDictionary } from '@/lib/i18n/server';
import { HashVerifier, type ManifestEntry } from './_components/HashVerifier';
import { DossierCover, FolioLayout, Marginalia, MarginalNote } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['verify.title'];
  const description = t['verify.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/verify' },
    openGraph: {
      title,
      description,
      url: '/verify',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=Verify`],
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

/** 十条铁律逐字来自 D:\Paper\README.md 第 8 节，不改写、不补充。 */
const TEN_RULES: readonly string[] = [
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
];

const STEPS: readonly { title: string; body: string }[] = [
  {
    title: '取文件',
    body: '从公开清单里挑一个条目，把对应文件下载到本机。文件名需与清单一致，验证器按文件名匹配。',
  },
  {
    title: '在浏览器里算 SHA-256',
    body: '把文件拖进上面的区域。计算在 Web Worker 里完成，文件内容不离开你的浏览器。',
  },
  {
    title: '与公开清单逐行比对',
    body: '一致就标绿，不一致就标红；清单里没有的文件会标为「清单里没有这个文件」，不会算作失败。',
  },
];

export default async function VerifyPage(): Promise<React.ReactElement> {
  const [t, entries] = await Promise.all([getServerDictionary(), loadEntries()]);

  const folio = getFolioByHref('/verify');
  const toc = [
    { id: 's1', label: t['verify.title'] },
    { id: 's2', label: '三步验证' },
    { id: 's3', label: '两条必须说清楚的限制' },
    { id: 's4', label: '十条铁律' },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="独立性">本卷自成一份，不依赖其他卷。</MarginalNote>
      <MarginalNote term="要点">文件不会离开你的浏览器：计算全部在本机完成。</MarginalNote>
      <MarginalNote term="口径">页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。</MarginalNote>
    </Marginalia>
  );

  return (
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['verify.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section index="01" id="s1" eyebrow={t['nav.verify']} title={t['verify.title']} description={t['verify.subtitle']}>
          <HashVerifier
            entries={entries}
            labels={{
              drop: t['verify.drop'],
              dropHint: t['verify.dropHint'],
              start: t['verify.start'],
              checking: t['verify.checking'],
              pass: t['verify.pass'],
              fail: t['verify.fail'],
              mismatch: t['verify.mismatch'],
              sample: t['verify.sample'],
              reset: t['verify.reset'],
              manifest: t['verify.manifest'],
              progress: t['verify.progress'],
              done: t['verify.done'],
              file: t['verify.file'],
              expected: t['verify.expected'],
              actual: t['verify.actual'],
              noFile: t['verify.noFile'],
              privacy: t['verify.privacy'],
              tooLarge: '文件过大，未读取',
              allPass: '全部一致',
              originSource: '源文件哈希',
              originLanded: '落地文件哈希',
              sampleFailed: '示例清单取不到，站点素材可能尚未部署。',
            }}
          />
        </Section>

        <Section index="02" id="s2" eyebrow="方法" title="三步验证" description="清单里的每个文件都能被第三方独立复算。">
          <div className="grid gap-6 lg:grid-cols-3">
            {STEPS.map((step, index) => (
              <Card key={step.title}>
                <CardHeader>
                  <span className="font-mono text-xs text-fg-subtle">{String(index + 1)}</span>
                  <CardTitle>{step.title}</CardTitle>
                  <CardDescription>{step.body}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </Section>

        <Section index="03" id="s3" eyebrow="边界" title="两条必须说清楚的限制" description="否则「不一致」这个结论会被误读。">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>落地文件哈希 vs 源文件哈希</CardTitle>
                <CardDescription>
                  图表与 CSV 是逐字节复制，清单哈希等于源文件哈希。演示影像的 JPG 在站内被重编码过，
                  清单记录的是落地文件的哈希——拿原始 JPG 来比对会得到「不一致」，那不是损坏。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-fg-muted">验证器会在每一行上标出它比对的是哪一种哈希。</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>隐私与体积上限</CardTitle>
                <CardDescription>
                  文件只在你自己的浏览器里读取与计算，不上传任何服务器。超过 64 MB 的文件会被直接拒绝，
                  因为 SHA-256 的浏览器实现不支持流式计算。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-fg-muted">清单共 {entries.length} 个条目，全部可试跑。</p>
              </CardContent>
            </Card>
          </div>
        </Section>

        <Section index="04" id="s4" eyebrow="铁律" title="十条铁律" description="这些约束比任何一次实验结果都更长期有效。">
          <Card>
            <CardContent className="pt-5">
              <ol className="flex flex-col gap-3">
                {TEN_RULES.map((rule, index) => (
                  <li key={rule} className="flex gap-3 border-b border-line pb-3 last:border-b-0 last:pb-0">
                    <span aria-hidden="true" className="font-mono text-xs text-fg-subtle tabular">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="text-sm leading-relaxed text-fg">{rule}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </Section>
    </FolioLayout>
  );
}
