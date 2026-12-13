import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import type { DataTableColumn } from '@/components/viz';
import { getDatasets, getFigures } from '@/lib/content';
import { formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { FigureGallery, type FigureGroup, type GalleryDataset, type GalleryFigure } from './_components/FigureGallery';
import { DossierCover, FolioLayout, Marginalia, MarginalNote } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-static';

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
  const t = await getServerDictionary();
  const title = t['figures.title'];
  const description = t['figures.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/figures' },
    openGraph: {
      title,
      description,
      url: '/figures',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=Figures`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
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

  const galleryFigures: GalleryFigure[] = figures.map((figure) => ({
    id: figure.id,
    group: figure.group,
    title: figure.title[locale],
    caption: figure.caption[locale],
    alt: figure.alt[locale],
    src: figure.src,
    pdf: figure.pdf,
    source: figure.source,
    claims: figure.relatedClaims.map((claimId) => {
      const claim = getClaim(claimId as ClaimId, locale);

      return { id: claim.id, display: formatClaim(claimId as ClaimId, locale), context: claim.context[locale] };
    }),
  }));

  const galleryDatasets: GalleryDataset[] = datasets.map((dataset) => ({
    id: dataset.id,
    title: dataset.title[locale],
    description: dataset.description[locale],
    file: dataset.file,
    source: dataset.source,
    rowCount: rowCounts.get(dataset.file) ?? 0,
    columns: dataset.columns.map((column): DataTableColumn => ({
      key: column.key,
      label: column.label[locale],
      unit: column.unit,
      align: column.type === 'number' ? 'right' : 'left',
    })),
  }));

  const groups = [
    { value: 'all' as const, label: t['common.all'] },
    ...GROUPS.map((group) => ({ value: group, label: t[`figures.group.${group}`] })),
  ];

  const folio = getFolioByHref('/figures');
  const toc = [
    { id: 's1', label: t['figures.title'] },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="独立性">本卷自成一份，不依赖其他卷。</MarginalNote>
      <MarginalNote term="要点">影像 JPG 在素材管线里被重编码过，清单哈希是落地文件的哈希。</MarginalNote>
      <MarginalNote term="口径">页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。</MarginalNote>
    </Marginalia>
  );

  return (
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['figures.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section index="01" id="s1" eyebrow={t['nav.figures']} title={t['figures.title']} description={t['figures.subtitle']}>
          <FigureGallery
            figures={galleryFigures}
            datasets={galleryDatasets}
            groups={groups}
            labels={{
              search: t['common.search'],
              searchPlaceholder: `${t['common.search']}：${t['figures.caption']} / ${t['figures.alt']}`,
              chartView: t['figures.view.chart'],
              dataView: t['figures.view.data'],
              count: t['figures.count'],
              empty: t['common.empty'],
              rows: t['datasets.rows'],
              columns: t['datasets.columns'],
              source: t['common.source'],
              open: t['datasets.open'],
              collapse: t['common.collapse'],
              relatedClaims: t['figures.relatedClaims'],
            }}
          />
        </Section>
    </FolioLayout>
  );
}
