// 素材管线：把两个只读源仓库（D:\Paper、D:\MGDPaper）里的论文图表、数据表、演示影像与论文 PDF
// 复制进 public/，并生成缩略图与溯源清单。
// 默认是 dry-run，只打印计划；加 --apply 才真正写文件，方便先看会影响什么。
// 源仓库绝对只读：任何写入目标都必须落在 public/ 内，由 assertInsidePublic 与 EXPECTED_PUBLIC_ROOT 把关。
import { createHash } from 'node:crypto';
import { promises as fs, type Stats } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const PAPER_ROOT = 'D:\\Paper';
const MGD_ROOT = 'D:\\MGDPaper';

const ROOT = process.cwd();
const PUBLIC_ROOT = path.resolve(ROOT, 'public');
// 第二道闸：public 必须正好解析到这个项目目录，防止在源仓库里误建 public 后把文件写进去。
const EXPECTED_PUBLIC_ROOT = path.resolve('D:\\CSITP2027\\09_Web\\public');

type Group = 'main' | 'bench' | 'stage2' | 'mgd';
type JobKind = 'copy' | 'jpg' | 'thumb-figure' | 'thumb-image' | 'thumb-mask';
type PlanStatus = 'NEW' | 'EXISTS' | 'SIZE-DIFF' | 'SKIP-MISSING';

interface FigureSpec {
  /** 与 content/figures.json 的 id 一一对应 */
  readonly id: string;
  /** 源文件基名，同时决定落地文件名 */
  readonly name: string;
}

interface CsvSpec {
  readonly name: string;
  readonly source: string;
}

interface PaperSpec {
  readonly source: string;
  readonly target: string;
}

interface Job {
  /** 统计分组，用于按组汇总落地字节数 */
  readonly group: string;
  readonly kind: JobKind;
  readonly source: string;
  readonly target: string;
}

interface PlanItem {
  readonly job: Job;
  readonly status: PlanStatus;
  readonly sourceBytes: number | null;
}

interface FigureManifestEntry {
  readonly id: string;
  readonly group: Group;
  readonly src: string;
  readonly thumb: string;
  readonly pdf: string | null;
  readonly width: number;
  readonly height: number;
  readonly bytes: number;
  readonly sha256: string;
}

interface CsvManifestEntry {
  readonly file: string;
  readonly bytes: number;
  readonly rows: number;
  readonly columns: readonly string[];
  readonly sha256: string;
}

interface ImageManifestEntry {
  readonly stem: string;
  readonly layers: {
    readonly image: string;
    readonly gland: string;
    readonly eyelid: string;
  };
  readonly sha256: {
    readonly image: string;
    readonly gland: string;
    readonly eyelid: string;
  };
}

interface CsvSummary {
  readonly rows: number;
  readonly columns: readonly string[];
}

const GROUPS: readonly Group[] = ['main', 'bench', 'stage2', 'mgd'];

const FIGURE_SOURCE_DIRS: Readonly<Record<Group, string>> = {
  main: path.join(PAPER_ROOT, 'papers', 'main_v9', 'figures'),
  bench: path.join(PAPER_ROOT, 'papers', 'bench_v3', 'figures'),
  stage2: path.join(PAPER_ROOT, 'figures', 'stage2'),
  mgd: path.join(MGD_ROOT, 'Xian-Er-Yi-Jian-Web', 'public', 'Paper', 'zh', 'v3-zh', 'figures'),
};

const FIGURE_SPECS: Readonly<Record<Group, readonly FigureSpec[]>> = {
  main: [
    { id: 'main-fig01-four-reversals', name: 'fig01_four_reversals' },
    { id: 'main-fig02-responsiveness', name: 'fig02_responsiveness' },
    { id: 'main-fig03-silent-failure', name: 'fig03_silent_failure' },
    { id: 'main-fig04-transfer', name: 'fig04_transfer' },
    { id: 'main-fig05-blank-null', name: 'fig05_blank_null' },
    { id: 'main-fig06-selective', name: 'fig06_selective' },
    { id: 'main-fig07-risk-coverage', name: 'fig07_risk_coverage' },
  ],
  bench: [
    { id: 'bench-fig1-calls', name: 'fig1_calls' },
    { id: 'bench-fig2-coverage', name: 'fig2_coverage' },
    { id: 'bench-fig3-batch', name: 'fig3_batch' },
  ],
  stage2: [
    { id: 'stage2-fig01-framework', name: 'fig01_framework' },
    { id: 'stage2-fig02-image-reliance-main', name: 'fig02_image_reliance_main' },
    { id: 'stage2-fig03-shift-auroc-severity', name: 'fig03_shift_auroc_severity' },
    { id: 'stage2-fig04-shift-ece-severity', name: 'fig04_shift_ece_severity' },
    { id: 'stage2-fig05-shift-image-sensitivity', name: 'fig05_shift_image_sensitivity' },
    { id: 'stage2-fig06-risk-coverage', name: 'fig06_risk_coverage' },
    { id: 'stage2-fig07-rrg-report-errors', name: 'fig07_rrg_report_errors' },
    { id: 'stage2-fig08-shift-macro-auroc-heatmap', name: 'fig08_shift_macro_auroc_heatmap' },
    { id: 'stage2-fig09-selective-trust-method', name: 'fig09_selective_trust_method' },
    { id: 'stage2-fig10-clinical-workflow', name: 'fig10_clinical_workflow' },
  ],
  mgd: [
    { id: 'mgd-qualitative', name: 'qualitative_v2' },
    { id: 'mgd-flip-curve', name: 'fig_flip_curve' },
  ],
};

const STAGE2_TABLES: readonly string[] = [
  'table01_image_reliance.csv',
  'table02_shift_medgemma.csv',
  'table03_shift_qwen.csv',
  'table04_rrg_report_errors.csv',
  'table05_rrg_summary.csv',
  'table06_bootstrap_medgemma.csv',
  'table07_bootstrap_qwen.csv',
  'table08_main_performance_calibration.csv',
];

const CSV_SPECS: readonly CsvSpec[] = [
  {
    name: 'crossmodal_p1.csv',
    source: path.join(PAPER_ROOT, 'program', 'outputs', 'analysis_crossmodal', 'crossmodal_p1.csv'),
  },
  {
    name: 'crossmodal_p2.csv',
    source: path.join(PAPER_ROOT, 'program', 'outputs', 'analysis_crossmodal', 'crossmodal_p2.csv'),
  },
  {
    name: 'crossmodal_p3.csv',
    source: path.join(PAPER_ROOT, 'program', 'outputs', 'analysis_crossmodal', 'crossmodal_p3.csv'),
  },
  {
    name: 'artifact_census.csv',
    source: path.join(PAPER_ROOT, 'program', 'outputs', 'analysis_harness', 'artifact_census.csv'),
  },
  {
    name: 'harness_cost.csv',
    source: path.join(PAPER_ROOT, 'program', 'outputs', 'analysis_harness', 'harness_cost.csv'),
  },
  {
    name: 'harness_faults.csv',
    source: path.join(PAPER_ROOT, 'program', 'outputs', 'analysis_harness', 'harness_faults.csv'),
  },
  {
    name: 'geometry_summary.csv',
    source: path.join(PAPER_ROOT, 'program', 'outputs', 'analysis_geometry', 'geometry_summary.csv'),
  },
  {
    name: 'probe_auroc.csv',
    source: path.join(PAPER_ROOT, 'program', 'outputs', 'probe', 'probe_auroc.csv'),
  },
  ...STAGE2_TABLES.map((name) => ({
    name,
    source: path.join(PAPER_ROOT, 'tables', 'stage2', name),
  })),
];

const MGD_DATA_DIR = path.join(
  MGD_ROOT,
  'Xian-Er-Yi-Jian-Web',
  'public',
  'file',
  'Linux.腺而易见',
  'data',
);

// 三个图层目录的 stem 必须完全一致，这里硬编码以便缺层时立刻暴露。
const MGD_STEMS: readonly string[] = [
  'DMI_OD_LOWER_REFLECTED_IR_10408283',
  'DMI_OD_LOWER_REFLECTED_IR_10572495',
  'DMI_OD_LOWER_REFLECTED_IR_12017190',
  'DMI_OD_UPPER_REFLECTED_IR_10408283',
  'DMI_OD_UPPER_REFLECTED_IR_12106290',
  'DMI_OD_UPPER_REFLECTED_IR_13129469',
];

const PAPER_SPECS: readonly PaperSpec[] = [
  {
    source: path.join(PAPER_ROOT, 'papers', 'main_v9', 'main.pdf'),
    target: 'resolve_v9.pdf',
  },
  {
    source: path.join(PAPER_ROOT, 'papers', 'bench_v3', 'main.pdf'),
    target: 'benchmark_v3.pdf',
  },
  {
    source: path.join(MGD_ROOT, 'Xian-Er-Yi-Jian-Web', 'public', 'Paper', 'zh', 'v3-zh', 'main.pdf'),
    target: 'mgd_v3_zh.pdf',
  },
];

/**
 * 不再生成 `.gitkeep`。
 *
 * 这些目录现在都由真实内容占位；而放在 `public/` 下的 `.gitkeep` 会被 Next 的静态文件
 * 服务当成资源，访问 `/papers/.gitkeep`、`/data/csv/.gitkeep` 直接 500（审计实测）。
 * 保留空数组与 `ensurePlaceholders()` 只是为了让「以后真有空目录」时有一个显式落点。
 */
const GITKEEP_DIRS: readonly string[] = [];

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 安全闸：任何写入目标都必须落在 public/ 内，否则直接抛错而不是写盘。 */
function assertInsidePublic(target: string): string {
  const resolved = path.resolve(target);
  const prefix = PUBLIC_ROOT.endsWith(path.sep) ? PUBLIC_ROOT : `${PUBLIC_ROOT}${path.sep}`;
  if (!resolved.startsWith(prefix)) {
    throw new Error(`安全闸：拒绝写入 public 之外的路径 ${resolved}`);
  }
  return resolved;
}

function publicPath(...segments: readonly string[]): string {
  return assertInsidePublic(path.join(PUBLIC_ROOT, ...segments));
}

function toDisplay(absolute: string): string {
  return path.relative(ROOT, absolute).split(path.sep).join('/');
}

async function statOrNull(target: string): Promise<Stats | null> {
  try {
    return await fs.stat(target);
  } catch {
    return null;
  }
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

/** 简单解析：按行切分、去掉空行，表头按逗号拆列；足以支撑清单里的 rows 与 columns。 */
function parseCsv(text: string): CsvSummary {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const header = lines[0];
  if (header === undefined) {
    return { rows: 0, columns: [] };
  }
  const columns = header
    .split(',')
    .map((cell) => cell.trim().replace(/^"|"$/g, ''))
    .filter((cell) => cell.length > 0);
  return { rows: Math.max(0, lines.length - 1), columns };
}

function buildJobs(): Job[] {
  const jobs: Job[] = [];
  const push = (job: Job): void => {
    jobs.push({ ...job, target: assertInsidePublic(job.target) });
  };

  for (const group of GROUPS) {
    const sourceDir = FIGURE_SOURCE_DIRS[group];
    for (const spec of FIGURE_SPECS[group]) {
      const png = path.join(sourceDir, `${spec.name}.png`);
      const pdf = path.join(sourceDir, `${spec.name}.pdf`);
      push({
        group: `figures/${group}`,
        kind: 'copy',
        source: png,
        target: publicPath('figures', group, `${spec.name}.png`),
      });
      push({
        group: `figures/${group}`,
        kind: 'thumb-figure',
        source: png,
        target: publicPath('figures', group, `${spec.name}.thumb.png`),
      });
      push({
        group: `figures/${group}`,
        kind: 'copy',
        source: pdf,
        target: publicPath('figures', group, `${spec.name}.pdf`),
      });
    }
  }

  for (const spec of CSV_SPECS) {
    push({
      group: 'data/csv',
      kind: 'copy',
      source: spec.source,
      target: publicPath('data', 'csv', spec.name),
    });
  }

  for (const stem of MGD_STEMS) {
    const image = path.join(MGD_DATA_DIR, 'images', `${stem}.JPG`);
    const gland = path.join(MGD_DATA_DIR, 'gland_masks', `${stem}.png`);
    const eyelid = path.join(MGD_DATA_DIR, 'eyelid_masks', `${stem}.png`);

    push({
      group: 'data/images',
      kind: 'jpg',
      source: image,
      target: publicPath('data', 'images', `${stem}.jpg`),
    });
    push({
      group: 'data/images',
      kind: 'thumb-image',
      source: image,
      target: publicPath('data', 'images', `${stem}.thumb.jpg`),
    });
    push({
      group: 'data/gland_masks',
      kind: 'copy',
      source: gland,
      target: publicPath('data', 'gland_masks', `${stem}.png`),
    });
    push({
      group: 'data/gland_masks',
      kind: 'thumb-mask',
      source: gland,
      target: publicPath('data', 'gland_masks', `${stem}.thumb.png`),
    });
    push({
      group: 'data/eyelid_masks',
      kind: 'copy',
      source: eyelid,
      target: publicPath('data', 'eyelid_masks', `${stem}.png`),
    });
    push({
      group: 'data/eyelid_masks',
      kind: 'thumb-mask',
      source: eyelid,
      target: publicPath('data', 'eyelid_masks', `${stem}.thumb.png`),
    });
  }

  for (const spec of PAPER_SPECS) {
    push({
      group: 'papers',
      kind: 'copy',
      source: spec.source,
      target: publicPath('papers', spec.target),
    });
  }

  return jobs;
}

async function planJob(job: Job): Promise<PlanItem> {
  const sourceStat = await statOrNull(job.source);
  if (sourceStat === null) {
    return { job, status: 'SKIP-MISSING', sourceBytes: null };
  }

  const targetStat = await statOrNull(job.target);
  if (targetStat === null) {
    return { job, status: 'NEW', sourceBytes: sourceStat.size };
  }

  // 派生图（缩略图、重编码 JPG）的字节数无法预先得知，存在即视为已就绪。
  const status: PlanStatus =
    job.kind === 'copy' && targetStat.size !== sourceStat.size ? 'SIZE-DIFF' : 'EXISTS';
  return { job, status, sourceBytes: sourceStat.size };
}

async function applyJob(job: Job): Promise<void> {
  await fs.mkdir(path.dirname(job.target), { recursive: true });

  switch (job.kind) {
    case 'copy': {
      // 图表、掩膜、CSV 与论文 PDF 逐字节复制：论文图要保持原始可下载性，掩膜必须无损。
      await fs.copyFile(job.source, job.target);
      // 公开数据脱敏：harness_faults.csv 的 note 列含作者本机临时目录绝对路径
      // （C:\Users\<user>\AppData\Local\Temp\…）。发布前统一替换成 %TEMP%，其余字节不动。
      // 必须在 copy 之后、buildDataManifest 之前做：清单的 bytes/sha256 要按脱敏后的文件算，
      // 否则重新跑 assets:copy 会让清单与文件不一致（check:assets 会红）。
      if (path.basename(job.target) === 'harness_faults.csv') {
        const text = await fs.readFile(job.target, 'utf8');
        const sanitized = text.replace(/[A-Za-z]:\\+Users\\+[^\\",\r\n]+\\+AppData\\+Local\\+Temp/gi, '%TEMP%');
        if (sanitized !== text) {
          await fs.writeFile(job.target, sanitized, 'utf8');
        }
      }
      return;
    }
    case 'jpg':
      await sharp(job.source).jpeg({ quality: 82, mozjpeg: true }).toFile(job.target);
      return;
    case 'thumb-figure':
      // 白底论文图不转 AVIF/WebP：交给 next/image 运行时按需转格式，源图保持可读可下载。
      await sharp(job.source)
        .resize({ width: 480, fit: 'inside', withoutEnlargement: true })
        .png()
        .toFile(job.target);
      return;
    case 'thumb-image':
      await sharp(job.source)
        .resize({ width: 640, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 82, mozjpeg: true })
        .toFile(job.target);
      return;
    case 'thumb-mask':
      await sharp(job.source)
        .resize({ width: 320, fit: 'inside', withoutEnlargement: true })
        .png()
        .toFile(job.target);
      return;
  }
}

async function buildFigureManifest(): Promise<readonly FigureManifestEntry[]> {
  const entries: FigureManifestEntry[] = [];

  for (const group of GROUPS) {
    const sourceDir = FIGURE_SOURCE_DIRS[group];
    for (const spec of FIGURE_SPECS[group]) {
      // 读源文件而不是落地文件：原图是逐字节复制，两者一致，且这样清单能独立于复制结果生成。
      const buffer = await readOrNull(path.join(sourceDir, `${spec.name}.png`));
      if (buffer === null) {
        continue;
      }

      const meta = await sharp(buffer).metadata();
      const pdfExists = (await statOrNull(path.join(sourceDir, `${spec.name}.pdf`))) !== null;

      entries.push({
        id: spec.id,
        group,
        src: `/figures/${group}/${spec.name}.png`,
        thumb: `/figures/${group}/${spec.name}.thumb.png`,
        pdf: pdfExists ? `/figures/${group}/${spec.name}.pdf` : null,
        width: meta.width ?? 0,
        height: meta.height ?? 0,
        bytes: buffer.byteLength,
        sha256: sha256(buffer),
      });
    }
  }

  return entries;
}

async function buildDataManifest(): Promise<{
  readonly version: string;
  readonly csv: readonly CsvManifestEntry[];
  readonly images: readonly ImageManifestEntry[];
}> {
  const csv: CsvManifestEntry[] = [];
  for (const spec of CSV_SPECS) {
    const buffer = await readOrNull(publicPath('data', 'csv', spec.name));
    if (buffer === null) {
      continue;
    }
    const parsed = parseCsv(buffer.toString('utf8'));
    csv.push({
      file: `/data/csv/${spec.name}`,
      bytes: buffer.byteLength,
      rows: parsed.rows,
      columns: parsed.columns,
      sha256: sha256(buffer),
    });
  }

  const images: ImageManifestEntry[] = [];
  for (const stem of MGD_STEMS) {
    const layers = {
      image: `/data/images/${stem}.jpg`,
      gland: `/data/gland_masks/${stem}.png`,
      eyelid: `/data/eyelid_masks/${stem}.png`,
    };
    const imageBuffer = await readOrNull(publicPath('data', 'images', `${stem}.jpg`));
    const glandBuffer = await readOrNull(publicPath('data', 'gland_masks', `${stem}.png`));
    const eyelidBuffer = await readOrNull(publicPath('data', 'eyelid_masks', `${stem}.png`));
    if (imageBuffer === null || glandBuffer === null || eyelidBuffer === null) {
      continue;
    }
    images.push({
      stem,
      layers,
      // 影像 JPG 会被重编码，落地文件与源不同，所以这里记录落地文件的哈希，供 check-assets 复核。
      sha256: {
        image: sha256(imageBuffer),
        gland: sha256(glandBuffer),
        eyelid: sha256(eyelidBuffer),
      },
    });
  }

  return { version: '1.0.0', csv, images };
}

async function writeJson(target: string, value: unknown): Promise<void> {
  const resolved = assertInsidePublic(target);
  await fs.mkdir(path.dirname(resolved), { recursive: true });
  await fs.writeFile(resolved, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function ensurePlaceholders(): Promise<void> {
  for (const dir of GITKEEP_DIRS) {
    const absolute = publicPath(...dir.split('/'));
    await fs.mkdir(absolute, { recursive: true });
    await fs.writeFile(path.join(absolute, '.gitkeep'), '', 'utf8');
  }
}

function printPlan(items: readonly PlanItem[]): void {
  for (const item of items) {
    const bytes = item.sourceBytes === null ? '-' : String(item.sourceBytes);
    console.log(
      [
        item.job.source,
        '->',
        toDisplay(item.job.target),
        '|',
        item.status.padEnd(12),
        '|',
        bytes.padStart(9),
      ].join(' '),
    );
  }
}

async function main(): Promise<void> {
  if (path.relative(EXPECTED_PUBLIC_ROOT, PUBLIC_ROOT) !== '') {
    throw new Error(
      `安全闸：public 根目录异常 ${PUBLIC_ROOT}，期望 ${EXPECTED_PUBLIC_ROOT}。请在项目根目录运行。`,
    );
  }

  const apply = process.argv.includes('--apply');
  const jobs = buildJobs();
  const plans: PlanItem[] = [];
  for (const job of jobs) {
    plans.push(await planJob(job));
  }

  const missing = plans
    .filter((item) => item.status === 'SKIP-MISSING')
    .map((item) => item.job.source);

  let failed = 0;

  if (!apply) {
    printPlan(plans);
    const counts = new Map<PlanStatus, number>();
    for (const item of plans) {
      counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
    }
    console.log(
      `dry-run：共 ${plans.length} 项，NEW ${counts.get('NEW') ?? 0}、EXISTS ${counts.get('EXISTS') ?? 0}、` +
        `SIZE-DIFF ${counts.get('SIZE-DIFF') ?? 0}、SKIP-MISSING ${counts.get('SKIP-MISSING') ?? 0}。`,
    );
  } else {
    await ensurePlaceholders();

    let added = 0;
    let overwritten = 0;
    let skipped = 0;
    const failures: string[] = [];
    const groupStats = new Map<string, { files: number; bytes: number }>();

    for (const item of plans) {
      if (item.status === 'SKIP-MISSING') {
        skipped += 1;
        continue;
      }

      try {
        await applyJob(item.job);
        const written = await fs.stat(item.job.target);
        const stat = groupStats.get(item.job.group) ?? { files: 0, bytes: 0 };
        stat.files += 1;
        stat.bytes += written.size;
        groupStats.set(item.job.group, stat);
        if (item.status === 'NEW') {
          added += 1;
        } else {
          overwritten += 1;
        }
      } catch (error) {
        failed += 1;
        failures.push(`${item.job.source} -> ${toDisplay(item.job.target)}：${message(error)}`);
      }
    }

    try {
      await writeJson(publicPath('figures', 'manifest.json'), {
        version: '1.0.0',
        figures: await buildFigureManifest(),
      });
      await writeJson(publicPath('data', 'manifest.json'), await buildDataManifest());
    } catch (error) {
      failed += 1;
      failures.push(`生成 manifest.json 失败：${message(error)}`);
    }

    console.log(`apply 完成：新增 ${added}、覆盖 ${overwritten}、跳过 ${skipped}、失败 ${failed}`);
    console.log('按组统计（落地文件数 / 字节）：');
    for (const [group, stat] of [...groupStats.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      console.log(`  ${group.padEnd(20)} ${String(stat.files).padStart(3)} 个  ${stat.bytes} 字节`);
    }
    for (const failure of failures) {
      console.error(`FAIL  ${failure}`);
    }
  }

  for (const source of missing) {
    console.log(`WARN  源文件缺失：${source}`);
  }
  console.log(`MISSING: ${JSON.stringify(missing)}`);

  process.exit(apply && failed > 0 ? 1 : 0);
}

await main();
