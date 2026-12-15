import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import type { DataTableColumn } from '@/components/viz/DataTable';
import { getDatasets, getFigures } from '@/lib/content';
import { getFolioByHref } from '@/lib/folio';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { Locale } from '@/lib/i18n/config';
import { FigureGallery } from './_components/FigureGallery';
import { deriveFigureMeta, type FigureDatasetLink } from './_components/figureMeta';
import { FIGURES_COPY } from './_components/labels';
import type { FigureGroup, GalleryDataset, GalleryFigure } from './_components/types';

/**
 * 行数只存在于素材清单里，datasets.json 不重复记一遍：
 * 同一份事实只留一个来源，才不会在两侧各改一次后悄悄漂移。
 */
async function readCsvRowCounts(): Promise<Map<string, number>> {
  const file = path.join(process.cwd(), 'public', 'data', 'manifest.json');

  try {
    const raw = await readFile(file, 'utf8');
    const parsed = JSON.parse(raw) as { csv?: { file: string; rows: number }[] };

    return new Map((parsed.csv ?? []).map((entry) => [entry.file, entry.rows]));
  } catch {
    return new Map();
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const title = t['figures.title'];
  const description = t['figures.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/figures' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/figures',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'Figures', locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

/**
 * 数据层可能给纯字符串或 {zh,en}：两种形态都按 locale 取，缺 en 时回退中文。
 * 现在 content/figures.json 的 source 还是单串（仓库里的中文出处），
 * 数据层改成 {zh,en} 之后这里自动生效，页面无需再改。
 */
type Localizable = string | { zh: string; en?: string };

function pick(value: Localizable, locale: Locale): string {
  if (typeof value === 'string') {
    return value;
  }

  return locale === 'zh' ? value.zh : (value.en ?? value.zh);
}

const GROUPS: readonly FigureGroup[] = ['main', 'bench', 'stage2', 'mgd'];

export default async function FiguresPage(): Promise<React.ReactElement> {
  const [locale, t, figures, datasets, rowCounts] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getFigures(),
    getDatasets(),
    readCsvRowCounts(),
  ]);

  const copy = FIGURES_COPY[locale];

  const galleryDatasets: GalleryDataset[] = datasets.map((dataset) => ({
    id: dataset.id,
    title: dataset.title[locale],
    description: dataset.description[locale],
    file: dataset.file,
    source: pick(dataset.source, locale),
    rowCount: rowCounts.get(dataset.file) ?? 0,
    columns: dataset.columns.map((column): DataTableColumn => ({
      key: column.key,
      label: column.label[locale],
      unit: column.unit,
      align: column.type === 'number' ? 'right' : 'left',
      numeric: column.type === 'number',
    })),
  }));

  const datasetLinks: FigureDatasetLink[] = galleryDatasets.map((dataset) => ({
    id: dataset.id,
    file: dataset.file,
    title: dataset.title,
    rowCount: dataset.rowCount,
  }));

  // 图注的三行（n / 统计量 / 口径）不写死在页面里：全部由图 already 引用的 claim 推导。
  const galleryFigures: GalleryFigure[] = figures.map((figure) => {
    const { meta, dataset } = deriveFigureMeta(
      { id: figure.id, relatedClaims: figure.relatedClaims, source: pick(figure.source, locale) },
      locale,
      datasetLinks,
    );

    return {
      id: figure.id,
      group: figure.group,
      title: figure.title[locale],
      caption: figure.caption[locale],
      alt: figure.alt[locale],
      src: figure.src,
      pdf: figure.pdf,
      source: pick(figure.source, locale),
      meta,
      dataset: dataset === undefined ? undefined : { id: dataset.id, title: dataset.title, rowCount: dataset.rowCount },
    };
  });

  const groups = [
    { value: 'all' as const, label: t['common.all'] },
    ...GROUPS.map((group) => ({ value: group, label: t[`figures.group.${group}`] })),
  ];

  const folio = getFolioByHref('/figures');
  const sectionTitle = locale === 'zh' ? '全部插图与派生数据表' : 'Every figure and its derived table';
  // 锚点沿用封面「先看主论文组图 →」的 #gallery，别让快速入口跳到空处。
  const toc = [{ id: 'gallery', label: sectionTitle }];

  const aside = (
    <Marginalia title={locale === 'zh' ? '边注' : 'Marginalia'}>
      <MarginalNote term={locale === 'zh' ? '怎么读' : 'How to read'}>
        {locale === 'zh'
          ? '每张图下面固定三行：n（样本量）、统计量、口径。三行都取自 content/claims.json，与正文数字同源。'
          : 'Every plate carries three fixed lines: n (sample size), the statistic, and its scope. All three come from content/claims.json and share one source with the body text.'}
      </MarginalNote>
      <MarginalNote term={locale === 'zh' ? '图注' : 'Captions'}>
        {locale === 'zh'
          ? '「复制图注」给出可直接粘进参考文献的一整段：标题、图注、n、统计量、口径与出处。'
          : 'Copy caption yields one citable paragraph: title, caption, n, statistic, scope and source.'}
      </MarginalNote>
      <MarginalNote term={locale === 'zh' ? '口径' : 'Scope'}>
        {locale === 'zh' ? '图注缺的字段不猜：没有登记样本量的图会明写「未在图注中单列」。' : 'Missing fields are never guessed: figures without a registered sample size say so explicitly.'}
      </MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['figures.title'] }]} />
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      <Section
        id="gallery"
        index="01"
        eyebrow={t['figures.caption']}
        title={sectionTitle}
        description={t['figures.subtitle']}
      >
        <FigureGallery
          figures={galleryFigures}
          datasets={galleryDatasets}
          groups={groups}
          copy={copy}
          labels={{
            search: t['common.search'],
            searchPlaceholder: `${t['common.search']}: ${t['figures.caption']} / ${t['figures.alt']}`,
            chartView: t['figures.view.chart'],
            dataView: t['figures.view.data'],
            count: t['figures.count'],
            empty: t['common.empty'],
            rows: t['datasets.rows'],
            columns: t['datasets.columns'],
            source: t['common.source'],
            open: t['datasets.open'],
            collapse: t['common.collapse'],
            scope: t['figures.scope'],
            copied: t['common.copied'],
            copyFailed: t['common.copyFailed'],
            groupBy: t['figures.filterByGroup'],
          }}
        />
      </Section>
    </FolioLayout>
  );
}
