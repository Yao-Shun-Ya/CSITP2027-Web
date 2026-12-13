// 内容校验：结构、引用完整性与素材落地。
// 素材（public/figures、public/data）由素材管线生成，这里若目录尚未生成则打印 SKIP 而不是 fail。
import { promises as fs } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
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
} from '../lib/content/schema';

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, 'content');

interface Problem {
  file: string;
  detail: string;
}

const problems: Problem[] = [];
const skips: string[] = [];

function toRelative(absolute: string): string {
  return path.relative(ROOT, absolute).split(path.sep).join('/');
}

function fail(file: string, detail: string): void {
  problems.push({ file, detail });
}

async function readJson(fileName: string): Promise<unknown> {
  const raw = await fs.readFile(path.join(CONTENT_DIR, fileName), 'utf8');
  return JSON.parse(raw) as unknown;
}

async function exists(absolute: string): Promise<boolean> {
  try {
    await fs.stat(absolute);
    return true;
  } catch {
    return false;
  }
}

async function listMdx(dirName: string): Promise<string[]> {
  const dir = path.join(CONTENT_DIR, dirName);
  const entries = await fs.readdir(dir);
  return entries
    .filter((entry) => entry.endsWith('.mdx'))
    .sort()
    .map((entry) => path.join(dir, entry));
}

const PLACEHOLDER_REGEX = /\{\{claim:([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)(\|context)?\}\}/g;

async function main(): Promise<void> {
  // ---------- 1. JSON 结构 ----------
  const claims = claimsFileSchema.parse(await readJson('claims.json'));
  siteSchema.parse(await readJson('site.json'));
  const figures = figuresFileSchema.parse(await readJson('figures.json'));
  const datasets = datasetsFileSchema.parse(await readJson('datasets.json'));
  const reversals = reversalsFileSchema.parse(await readJson('reversals.json'));
  timelineFileSchema.parse(await readJson('timeline.json'));
  teamSchema.parse(await readJson('team.json'));
  complianceSchema.parse(await readJson('compliance.json'));

  // ---------- 2. claims id 唯一 ----------
  const seen = new Set<string>();
  for (const claim of claims.claims) {
    if (seen.has(claim.id)) {
      fail('content/claims.json', `claim id 重复：${claim.id}`);
    }
    seen.add(claim.id);
  }

  // ---------- 3. relatedClaims 引用存在 ----------
  const checkReferences = (file: string, owner: string, ids: readonly string[]): void => {
    for (const id of ids) {
      if (!seen.has(id)) {
        fail(file, `${owner} 引用了不存在的 claim id：${id}`);
      }
    }
  };

  for (const reversal of reversals.reversals) {
    checkReferences('content/reversals.json', `reversal ${reversal.id}`, reversal.relatedClaims);
  }
  for (const figure of figures.figures) {
    checkReferences('content/figures.json', `figure ${figure.id}`, figure.relatedClaims);
  }
  for (const dataset of datasets.datasets) {
    checkReferences('content/datasets.json', `dataset ${dataset.id}`, dataset.relatedClaims);
  }

  // ---------- 4. MDX frontmatter 与占位符 ----------
  const mdxFiles = [
    ...(await listMdx('news')),
    ...(await listMdx('milestones')),
    ...(await listMdx('whitepaper')),
  ];

  for (const absolute of mdxFiles) {
    const relative = toRelative(absolute);
    const raw = await fs.readFile(absolute, 'utf8');
    const parsed = matter(raw);

    const result = mdxFrontmatterSchema.safeParse(parsed.data);
    if (!result.success) {
      for (const issue of result.error.issues) {
        fail(relative, `frontmatter 不完整或非法：${issue.path.join('.')} ${issue.message}`);
      }
    }

    if (parsed.content.trim().length === 0) {
      fail(relative, '正文为空');
    }

    for (const match of parsed.content.matchAll(PLACEHOLDER_REGEX)) {
      const id = match[1];
      if (id !== undefined && !seen.has(id)) {
        fail(relative, `引用了不存在的 claim id：${id}`);
      }
    }
  }

  if ((await listMdx('news')).length < 6) {
    fail('content/news', '动态数量不足 6 篇');
  }
  if ((await listMdx('milestones')).length < 4) {
    fail('content/milestones', '里程碑数量不足 4 篇');
  }

  // ---------- 5. 素材落地（缺失时 SKIP） ----------
  const figuresRoot = path.join(ROOT, 'public', 'figures');
  if (await exists(figuresRoot)) {
    for (const figure of figures.figures) {
      const target = path.join(ROOT, 'public', figure.src.replace(/^\//, ''));
      if (!(await exists(target))) {
        fail('content/figures.json', `${figure.id} 的 src 不存在：${figure.src}`);
      }
      if (figure.pdf !== undefined) {
        const pdfTarget = path.join(ROOT, 'public', figure.pdf.replace(/^\//, ''));
        if (!(await exists(pdfTarget))) {
          fail('content/figures.json', `${figure.id} 的 pdf 不存在：${figure.pdf}`);
        }
      }
    }
  } else {
    skips.push('public/figures 尚未由素材管线生成，跳过 figures.json 的 src/pdf 存在性检查');
  }

  const dataRoot = path.join(ROOT, 'public', 'data');
  if (await exists(dataRoot)) {
    for (const dataset of datasets.datasets) {
      const target = path.join(ROOT, 'public', dataset.file.replace(/^\//, ''));
      if (!(await exists(target))) {
        fail('content/datasets.json', `${dataset.id} 的 file 不存在：${dataset.file}`);
      }
    }
  } else {
    skips.push('public/data 尚未由素材管线生成，跳过 datasets.json 的 file 存在性检查');
  }

  // ---------- 6. 中英文案键集合一致 ----------
  const zh = JSON.parse(await fs.readFile(path.join(ROOT, 'messages', 'zh.json'), 'utf8')) as Record<
    string,
    unknown
  >;
  const en = JSON.parse(await fs.readFile(path.join(ROOT, 'messages', 'en.json'), 'utf8')) as Record<
    string,
    unknown
  >;

  const zhKeys = new Set(Object.keys(zh));
  const enKeys = new Set(Object.keys(en));

  for (const key of zhKeys) {
    if (!enKeys.has(key)) {
      fail('messages/en.json', `缺少 zh.json 中的键：${key}`);
    }
  }
  for (const key of enKeys) {
    if (!zhKeys.has(key)) {
      fail('messages/zh.json', `缺少 en.json 中的键：${key}`);
    }
  }
  if (zhKeys.size < 150) {
    fail('messages/zh.json', `文案键数量不足 150，当前 ${zhKeys.size}`);
  }

  // ---------- 输出 ----------
  for (const skip of skips) {
    console.log(`SKIP  ${skip}`);
  }

  if (problems.length > 0) {
    console.error(`check:content 失败，共 ${problems.length} 处问题：`);
    for (const problem of problems) {
      console.error(`  ${problem.file}  ${problem.detail}`);
    }
    process.exit(1);
  }

  console.log(
    [
      'check:content 通过。',
      `claims ${claims.claims.length} 条、figures ${figures.figures.length} 张、datasets ${datasets.datasets.length} 张、reversals ${reversals.reversals.length} 项。`,
      `MDX ${mdxFiles.length} 篇、messages ${zhKeys.size} 键（中英一致）。`,
    ].join(' '),
  );
}

await main();
