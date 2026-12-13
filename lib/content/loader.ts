// 内容读取层：content/ 只允许被这里与 lib/claims 读取，其他层不得直接 import JSON。
// 全部读取函数用 React.cache 包装，同一次请求内重复调用只读一次磁盘。
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import matter from 'gray-matter';
import type { Locale } from '@/lib/i18n/config';
import {
  claimsFileSchema,
  complianceSchema,
  datasetsFileSchema,
  figuresFileSchema,
  mdxFrontmatterSchema,
  reversalsFileSchema,
  siteSchema,
  teamSchema,
  timelineFileSchema,
  type ClaimsFile,
  type Compliance,
  type Dataset,
  type DatasetsFile,
  type Figure,
  type FigureGroup,
  type FiguresFile,
  type MdxFrontmatter,
  type Reversal,
  type ReversalsFile,
  type Site,
  type Team,
  type TimelineFile,
  type TimelineItem,
} from './schema';

export interface MdxDocument {
  slug: string;
  frontmatter: MdxFrontmatter;
  body: string;
}

export interface NewsListOptions {
  lang?: Locale;
  limit?: number;
  offset?: number;
}

const CONTENT_DIR = path.join(process.cwd(), 'content');

async function readJson(fileName: string): Promise<unknown> {
  const raw = await fs.readFile(path.join(CONTENT_DIR, fileName), 'utf8');
  return JSON.parse(raw) as unknown;
}

async function readMdx(relativePath: string): Promise<MdxDocument | null> {
  const absolute = path.join(CONTENT_DIR, relativePath);

  let raw: string;
  try {
    raw = await fs.readFile(absolute, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }

  const parsed = matter(raw);
  const frontmatter: MdxFrontmatter = mdxFrontmatterSchema.parse(parsed.data);
  const extension = path.extname(relativePath);

  return {
    slug: path.basename(relativePath, extension),
    frontmatter,
    body: parsed.content,
  };
}

async function listMdx(dirName: string): Promise<MdxDocument[]> {
  const dir = path.join(CONTENT_DIR, dirName);
  const entries = await fs.readdir(dir);
  const files = entries.filter((entry) => entry.endsWith('.mdx')).sort();

  const documents = await Promise.all(files.map((file) => readMdx(path.join(dirName, file))));

  return documents
    .filter((document): document is MdxDocument => document !== null)
    .sort((a, b) => b.frontmatter.date.localeCompare(a.frontmatter.date));
}

export const getSite = cache(async (): Promise<Site> => siteSchema.parse(await readJson('site.json')));

export const getClaims = cache(async (): Promise<ClaimsFile> =>
  claimsFileSchema.parse(await readJson('claims.json')),
);

export const getFigures = cache(async (group?: FigureGroup): Promise<Figure[]> => {
  const file: FiguresFile = figuresFileSchema.parse(await readJson('figures.json'));
  return group === undefined ? file.figures : file.figures.filter((figure) => figure.group === group);
});

export const getDatasets = cache(async (): Promise<Dataset[]> => {
  const file: DatasetsFile = datasetsFileSchema.parse(await readJson('datasets.json'));
  return file.datasets;
});

export const getReversals = cache(async (): Promise<Reversal[]> => {
  const file: ReversalsFile = reversalsFileSchema.parse(await readJson('reversals.json'));
  return file.reversals;
});

export const getTimeline = cache(async (): Promise<TimelineItem[]> => {
  const file: TimelineFile = timelineFileSchema.parse(await readJson('timeline.json'));
  return file.items;
});

export const getTeam = cache(async (): Promise<Team> => teamSchema.parse(await readJson('team.json')));

export const getCompliance = cache(async (): Promise<Compliance> =>
  complianceSchema.parse(await readJson('compliance.json')),
);

export const getNewsList = cache(async (options: NewsListOptions = {}): Promise<MdxDocument[]> => {
  const { lang, limit, offset = 0 } = options;
  const documents = await listMdx('news');
  const filtered = lang === undefined ? documents : documents.filter((doc) => doc.frontmatter.lang === lang);

  if (limit === undefined) {
    return filtered.slice(offset);
  }

  return filtered.slice(offset, offset + limit);
});

export const getNewsBySlug = cache(async (slug: string): Promise<MdxDocument | null> =>
  readMdx(path.join('news', `${slug}.mdx`)),
);

export const getMilestones = cache(async (): Promise<MdxDocument[]> => listMdx('milestones'));

export const getWhitepaper = cache(async (lang: Locale): Promise<MdxDocument | null> =>
  readMdx(path.join('whitepaper', `${lang}.mdx`)),
);
