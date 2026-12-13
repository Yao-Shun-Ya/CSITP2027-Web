import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Container } from '@/components/layout/Container';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { ALineBody } from './_components/ALineBody';
import { BLineBody } from './_components/BLineBody';

const LINES = ['a-line', 'b-line'] as const;

type Line = (typeof LINES)[number];

const LINE_META: Record<
  Line,
  { title: string; description: string; kicker: string; navLabel: string }
> = {
  'a-line': {
    title: 'A 线 · 医学 VLM 评测的可识别性',
    description:
      '四项前置条件与四个反转：把「模型不看图」「模型更鲁棒」「量化损害能力」这些结论逐一放回测量系统里检验。',
    kicker: 'A 线',
    navLabel: 'A 线',
  },
  'b-line': {
    title: 'B 线 · 睑板腺分割的决策对齐评测',
    description:
      '把分割指标与临床分级正确性解耦，受控误差注入加指标审计加预注册训练干预。结论是阴性结果：H0 不被拒绝。',
    kicker: 'B 线',
    navLabel: 'B 线',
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
    title: meta.title,
    description: meta.description,
    openGraph: {
      title: meta.title,
      description: meta.description,
      images: [
        `/api/og?title=${encodeURIComponent(meta.title)}&subtitle=${encodeURIComponent(meta.description)}&kicker=${encodeURIComponent(meta.kicker)}`,
      ],
    },
    twitter: { card: 'summary_large_image', title: meta.title, description: meta.description },
    alternates: { canonical: `/research/${line}` },
  };
}

export default async function ResearchLinePage({ params }: LinePageProps): Promise<React.ReactElement> {
  const { line } = await params;

  if (!isLine(line)) {
    notFound();
  }

  const [locale, t] = await Promise.all([getLocale(), getServerDictionary()]);

  return (
    <>
      <Container className="pt-8">
        <Breadcrumbs
          items={[
            { label: t['nav.home'], href: '/' },
            { label: t['research.title'], href: '/research' },
            { label: LINE_META[line].navLabel },
          ]}
        />
      </Container>
      {line === 'a-line' ? <ALineBody locale={locale} /> : <BLineBody locale={locale} />}
    </>
  );
}
