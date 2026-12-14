// 素材校验：figures.json / datasets.json 声明的落地文件是否真的存在、可读、可解码，
// 清单里的 sha256 是否与实际文件一致，以及 MGD 演示影像三层 stem 是否对齐。
// 有 ERROR 时退出码 1；--json 输出机器可读结果。
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { z } from 'zod';
import { datasetsFileSchema, figuresFileSchema } from '../lib/content/schema';
import type { DatasetsFile, FiguresFile } from '../lib/content/schema';

const ROOT = process.cwd();
const PUBLIC_ROOT = path.join(ROOT, 'public');
const CONTENT_DIR = path.join(ROOT, 'content');

type Level = 'OK' | 'WARN' | 'ERROR';

interface Result {
  readonly level: Level;
  readonly target: string;
  readonly detail: string;
}

const results: Result[] = [];

const figureManifestSchema = z.object({
  version: z.string(),
  figures: z.array(
    z.object({
      id: z.string(),
      group: z.string(),
      src: z.string(),
      thumb: z.string(),
      pdf: z.string().nullable(),
      width: z.number(),
      height: z.number(),
      bytes: z.number(),
      sha256: z.string(),
    }),
  ),
});

const dataManifestSchema = z.object({
  version: z.string(),
  csv: z.array(
    z.object({
      file: z.string(),
      bytes: z.number(),
      rows: z.number(),
      columns: z.array(z.string()),
      sha256: z.string(),
    }),
  ),
  images: z.array(
    z.object({
      stem: z.string(),
      layers: z.object({ image: z.string(), gland: z.string(), eyelid: z.string() }),
      sha256: z.object({ image: z.string(), gland: z.string(), eyelid: z.string() }),
    }),
  ),
});

const IMAGE_LAYERS: readonly ('image' | 'gland' | 'eyelid')[] = ['image', 'gland', 'eyelid'];

function record(level: Level, target: string, detail: string): void {
  results.push({ level, target, detail });
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function toPublicPath(urlPath: string): string {
  return path.join(PUBLIC_ROOT, ...urlPath.split('/').filter((segment) => segment.length > 0));
}

async function readOrNull(target: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(target);
  } catch {
    return null;
  }
}

function sha256(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

function splitHeader(header: string): readonly string[] {
  return header.split(',').map((cell) => cell.trim().replace(/^"|"$/g, ''));
}

async function checkFigures(figures: FiguresFile): Promise<void> {
  for (const figure of figures.figures) {
    const srcBuffer = await readOrNull(toPublicPath(figure.src));
    if (srcBuffer === null) {
      record('ERROR', figure.src, `${figure.id} 的 src 不存在或不可读`);
    } else if (srcBuffer.byteLength === 0) {
      record('ERROR', figure.src, `${figure.id} 的 src 为空文件`);
    } else {
      try {
        const image = sharp(srcBuffer, { failOn: 'error' });
        const meta = await image.metadata();
        // metadata 只读文件头，stats 才强制完整解码，坏图会在这里抛错。
        await image.stats();
        if (meta.format !== 'png') {
          record('WARN', figure.src, `${figure.id} 的实际格式是 ${meta.format ?? '未知'}，预期 png`);
        } else {
          record(
            'OK',
            figure.src,
            `${figure.id} 可解码 ${meta.width ?? 0}x${meta.height ?? 0}，${srcBuffer.byteLength} 字节`,
          );
        }
      } catch (error) {
        record('ERROR', figure.src, `${figure.id} 的 PNG 无法解码：${message(error)}`);
      }
    }

    // 暗色版：图在暗色主题下会换成 `*_dark.webp`，缺失时页面不会报错、
    // 只会静默退回白底 PNG —— 在暗色下变成一块发光白纸，很难靠肉眼评审发现。
    // 所以这里把它变成构建期硬门禁。
    const darkRel = figure.src.replace(/\.(png|jpe?g|webp)$/i, '_dark.webp');
    const darkBuffer = await readOrNull(toPublicPath(darkRel));
    if (darkBuffer === null) {
      record('ERROR', darkRel, `${figure.id} 缺暗色版（跑 scripts/build-dark-figures.py）`);
    } else if (darkBuffer.byteLength === 0) {
      record('ERROR', darkRel, `${figure.id} 的暗色版为空文件`);
    } else {
      try {
        const darkImage = sharp(darkBuffer, { failOn: 'error' });
        const darkMeta = await darkImage.metadata();
        await darkImage.stats();
        record(
          'OK',
          darkRel,
          `${figure.id} 暗色版可解码 ${darkMeta.width ?? 0}x${darkMeta.height ?? 0}，${darkBuffer.byteLength} 字节`,
        );
      } catch (error) {
        record('ERROR', darkRel, `${figure.id} 的暗色版无法解码：${message(error)}`);
      }
    }

    if (figure.pdf !== undefined) {
      const pdfBuffer = await readOrNull(toPublicPath(figure.pdf));
      if (pdfBuffer === null) {
        record('ERROR', figure.pdf, `${figure.id} 的 pdf 不存在或不可读`);
      } else if (pdfBuffer.byteLength === 0) {
        record('ERROR', figure.pdf, `${figure.id} 的 pdf 为空文件`);
      } else if (pdfBuffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
        record('ERROR', figure.pdf, `${figure.id} 的 pdf 魔数不是 %PDF-`);
      } else {
        record('OK', figure.pdf, `${figure.id} 魔数 %PDF-，${pdfBuffer.byteLength} 字节`);
      }
    }
  }
}

async function checkDatasets(datasets: DatasetsFile): Promise<void> {
  for (const dataset of datasets.datasets) {
    const buffer = await readOrNull(toPublicPath(dataset.file));
    if (buffer === null) {
      record('ERROR', dataset.file, `${dataset.id} 的 file 不存在或不可读`);
      continue;
    }
    if (buffer.byteLength === 0) {
      record('ERROR', dataset.file, `${dataset.id} 的 file 为空文件`);
      continue;
    }

    const lines = buffer
      .toString('utf8')
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0);
    if (lines.length < 2) {
      record('ERROR', dataset.file, `${dataset.id} 至少需要表头 + 1 行数据，实际 ${lines.length} 行`);
      continue;
    }

    const columns = splitHeader(lines[0] ?? '');
    if (columns.every((column) => column.length === 0)) {
      record('ERROR', dataset.file, `${dataset.id} 表头为空`);
      continue;
    }

    const declared = dataset.columns.map((column) => column.key);
    const missing = declared.filter((key) => !columns.includes(key));
    if (missing.length > 0) {
      record(
        'ERROR',
        dataset.file,
        `${dataset.id} 声明的列在 CSV 表头中不存在：${missing.join(', ')}；CSV 表头：${columns.join(', ')}`,
      );
      continue;
    }

    const extra = columns.filter((column) => column.length > 0 && !declared.includes(column));
    if (extra.length > 0) {
      record('WARN', dataset.file, `${dataset.id} CSV 表头中未在 datasets.json 声明的列：${extra.join(', ')}`);
    }
    record(
      'OK',
      dataset.file,
      `${dataset.id} ${lines.length - 1} 行数据、${columns.length} 列，声明的 ${declared.length} 列全部命中`,
    );
  }
}

async function checkFigureManifest(): Promise<void> {
  const target = 'public/figures/manifest.json';
  const raw = await readOrNull(path.join(PUBLIC_ROOT, 'figures', 'manifest.json'));
  if (raw === null) {
    record('WARN', target, '不存在，跳过 sha256 复核');
    return;
  }

  let manifest: z.infer<typeof figureManifestSchema> | null = null;
  try {
    manifest = figureManifestSchema.parse(JSON.parse(raw.toString('utf8')) as unknown);
  } catch (error) {
    record('ERROR', target, `解析失败：${message(error)}`);
  }
  if (manifest === null) {
    return;
  }

  for (const entry of manifest.figures) {
    const buffer = await readOrNull(toPublicPath(entry.src));
    if (buffer === null) {
      record('ERROR', entry.src, `清单条目 ${entry.id} 的文件不存在`);
      continue;
    }
    if (sha256(buffer) !== entry.sha256) {
      record('ERROR', entry.src, `清单条目 ${entry.id} 的 sha256 与实际文件不一致`);
    } else if (buffer.byteLength !== entry.bytes) {
      record('ERROR', entry.src, `清单条目 ${entry.id} 的 bytes 与实际文件不一致`);
    } else {
      record('OK', entry.src, `清单条目 ${entry.id} sha256 一致，${entry.width}x${entry.height}`);
    }

    if ((await readOrNull(toPublicPath(entry.thumb))) === null) {
      record('WARN', entry.thumb, `清单条目 ${entry.id} 的缩略图不存在`);
    }
    if (entry.pdf !== null && (await readOrNull(toPublicPath(entry.pdf))) === null) {
      record('WARN', entry.pdf, `清单条目 ${entry.id} 的 pdf 不存在`);
    }
  }
}

async function checkDataManifest(): Promise<z.infer<typeof dataManifestSchema> | null> {
  const target = 'public/data/manifest.json';
  const raw = await readOrNull(path.join(PUBLIC_ROOT, 'data', 'manifest.json'));
  if (raw === null) {
    record('WARN', target, '不存在，跳过 sha256 复核');
    return null;
  }

  let manifest: z.infer<typeof dataManifestSchema> | null = null;
  try {
    manifest = dataManifestSchema.parse(JSON.parse(raw.toString('utf8')) as unknown);
  } catch (error) {
    record('ERROR', target, `解析失败：${message(error)}`);
  }
  if (manifest === null) {
    return null;
  }

  for (const entry of manifest.csv) {
    const buffer = await readOrNull(toPublicPath(entry.file));
    if (buffer === null) {
      record('ERROR', entry.file, '清单里的 CSV 不存在');
      continue;
    }
    if (sha256(buffer) !== entry.sha256) {
      record('ERROR', entry.file, 'CSV 的 sha256 与实际文件不一致');
    } else if (buffer.byteLength !== entry.bytes) {
      record('ERROR', entry.file, 'CSV 的 bytes 与实际文件不一致');
    } else {
      record('OK', entry.file, `CSV sha256 一致，${entry.rows} 行、${entry.columns.length} 列`);
    }
  }

  for (const entry of manifest.images) {
    for (const layer of IMAGE_LAYERS) {
      const layerPath = entry.layers[layer];
      const buffer = await readOrNull(toPublicPath(layerPath));
      if (buffer === null) {
        record('ERROR', layerPath, `影像 ${entry.stem} 的 ${layer} 层不存在`);
        continue;
      }
      if (sha256(buffer) !== entry.sha256[layer]) {
        record('ERROR', layerPath, `影像 ${entry.stem} 的 ${layer} 层 sha256 与实际文件不一致`);
      } else {
        record('OK', layerPath, `影像 ${entry.stem} 的 ${layer} 层 sha256 一致`);
      }
    }
  }

  return manifest;
}

/** 目录里去掉扩展名与 .thumb 派生文件后的 stem 列表；目录不存在时返回 null。 */
async function listStems(dir: string, extension: string): Promise<readonly string[] | null> {
  try {
    const entries = await fs.readdir(dir);
    return entries
      .filter((name) => name.endsWith(extension) && !name.endsWith(`.thumb${extension}`))
      .map((name) => name.slice(0, name.length - extension.length))
      .sort();
  } catch {
    return null;
  }
}

async function checkMgdStems(
  dataManifest: z.infer<typeof dataManifestSchema> | null,
): Promise<void> {
  const imageStems = await listStems(path.join(PUBLIC_ROOT, 'data', 'images'), '.jpg');
  const glandStems = await listStems(path.join(PUBLIC_ROOT, 'data', 'gland_masks'), '.png');
  const eyelidStems = await listStems(path.join(PUBLIC_ROOT, 'data', 'eyelid_masks'), '.png');

  if (imageStems === null || glandStems === null || eyelidStems === null) {
    record('ERROR', 'public/data', 'MGD 影像三层目录缺失：images / gland_masks / eyelid_masks');
    return;
  }

  const union = new Set([...imageStems, ...glandStems, ...eyelidStems]);
  const intersection = imageStems.filter(
    (stem) => glandStems.includes(stem) && eyelidStems.includes(stem),
  );

  if (intersection.length === union.size) {
    record('OK', 'public/data', `MGD 影像三层 stem 完全一致，共 ${union.size} 例`);
  } else {
    const onlyIn = (own: readonly string[], others: readonly string[]): string =>
      own.filter((stem) => !others.includes(stem)).join(', ') || '无';
    record(
      'ERROR',
      'public/data',
      [
        'MGD 影像三层 stem 不一致：',
        `仅 images 有 ${onlyIn(imageStems, [...glandStems, ...eyelidStems])}；`,
        `仅 gland_masks 有 ${onlyIn(glandStems, [...imageStems, ...eyelidStems])}；`,
        `仅 eyelid_masks 有 ${onlyIn(eyelidStems, [...imageStems, ...glandStems])}`,
      ].join(''),
    );
  }

  if (dataManifest !== null) {
    const declared = new Set(dataManifest.images.map((entry) => entry.stem));
    const missing = [...union].filter((stem) => !declared.has(stem));
    if (missing.length > 0) {
      record('ERROR', 'public/data/manifest.json', `以下 stem 未登记在 manifest：${missing.join(', ')}`);
    } else {
      record('OK', 'public/data/manifest.json', `${union.size} 例影像全部登记在 manifest`);
    }
  }
}

async function main(): Promise<void> {
  const figures = figuresFileSchema.parse(
    JSON.parse(await fs.readFile(path.join(CONTENT_DIR, 'figures.json'), 'utf8')) as unknown,
  );
  const datasets = datasetsFileSchema.parse(
    JSON.parse(await fs.readFile(path.join(CONTENT_DIR, 'datasets.json'), 'utf8')) as unknown,
  );

  await checkFigures(figures);
  await checkDatasets(datasets);
  await checkFigureManifest();
  const dataManifest = await checkDataManifest();
  await checkMgdStems(dataManifest);

  const ok = results.filter((result) => result.level === 'OK').length;
  const warn = results.filter((result) => result.level === 'WARN').length;
  const error = results.filter((result) => result.level === 'ERROR').length;

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ summary: { ok, warn, error }, results }, null, 2));
  } else {
    for (const result of results) {
      console.log(`${result.level.padEnd(5)} ${result.target}  ${result.detail}`);
    }
    console.log(`OK: ${ok}  WARN: ${warn}  ERROR: ${error}`);
  }

  process.exit(error > 0 ? 1 : 0);
}

await main();
