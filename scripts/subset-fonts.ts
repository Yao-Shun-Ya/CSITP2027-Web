/**
 * CJK 字体子集化管线：把系统里的 Noto Sans/Serif SC 变量字体裁到本站实际字符集。
 *
 * 为什么要有这一步：见 `app/fonts/index.ts` 顶部注释 —— Google Fonts 的 CJK 分片
 * 与本站字符集严重不匹配，首页一次访问要拉 22 个分片、1287 KB。子集化后是 3 个文件、约 900 KB。
 *
 * 前置条件（只需装一次）：
 *   python -m pip install fonttools brotli
 * Windows 上字体源文件通常已在：
 *   C:\Windows\Fonts\NotoSansSC-VF.ttf
 *   C:\Windows\Fonts\NotoSerifSC-VF.ttf
 *
 * 用法：
 *   node --import ./scripts/ts-resolve.mjs scripts/collect-charset.ts   # 先算字符集
 *   node --import ./scripts/ts-resolve.mjs scripts/subset-fonts.ts     # 再切字体
 *
 * ⚠️ 这**不是**构建期步骤。产出（app/fonts/*.woff2）要提交进仓库，
 * 这样构建不依赖 Python，也不依赖外网。
 * 只有在**新增大量中文文案**后才需要重跑，否则新字符会回退到系统字体。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const FONT_DIR = join(ROOT, 'app', 'fonts');
const CHARSET = join(FONT_DIR, 'charset.txt');
/**
 * serif 专用字符集。serif 只渲染标题/引文（约占全站 CJK 字符的一半），
 * 给它全量字符集等于白带一半用不到的字形（实测 447 KB vs 257 KB）。
 * 由 scripts/collect-serif-charset.mjs 在真实浏览器里扫全部路由 + 交互态得到。
 */
const CHARSET_SERIF = join(FONT_DIR, 'charset-serif.txt');

/** 环境变量 PYTHON_BIN 可覆盖，默认 python（Windows 上通常是 py/python3 之一）。 */
const PYTHON = process.env.PYTHON_BIN ?? 'python';

interface Job {
  label: string;
  src: string;
  out: string;
  /** 保留的 OpenType 特性。'*' 表示全保留（更安全，体积略大）。 */
  features: string;
  /** 这一款字体用哪个字符集文件。缺省用全量 charset.txt。 */
  charset?: string;
}

const JOBS: Job[] = [
  {
    label: 'Noto Sans SC',
    src: 'C:\\Windows\\Fonts\\NotoSansSC-VF.ttf',
    out: join(FONT_DIR, 'noto-sans-sc-subset.woff2'),
    features: '*',
  },
  {
    label: 'Noto Serif SC',
    src: 'C:\\Windows\\Fonts\\NotoSerifSC-VF.ttf',
    out: join(FONT_DIR, 'noto-serif-sc-subset.woff2'),
    features: '*',
    // 只带标题/引文用到的字（+ 全部非 CJK 字符做标点/拉丁兜底）
    charset: CHARSET_SERIF,
  },
];

function kb(path: string): string {
  try {
    return `${(statSync(path).size / 1024).toFixed(1)} KB`;
  } catch {
    return '—';
  }
}

function preflight(): void {
  if (!existsSync(CHARSET)) {
    throw new Error(`缺少字符集文件 ${CHARSET}。先跑 scripts/collect-charset.ts。`);
  }
  if (!existsSync(CHARSET_SERIF)) {
    throw new Error(
      `缺少 serif 字符集 ${CHARSET_SERIF}。先跑 scripts/collect-serif-charset.mjs（需要站点在 3000 端口运行 + Edge 9222）。`,
    );
  }
  try {
    execFileSync(PYTHON, ['-c', 'import fontTools, brotli'], { stdio: 'pipe' });
  } catch {
    throw new Error(
      `Python 环境缺少 fonttools/brotli。执行： ${PYTHON} -m pip install fonttools brotli\n` +
        `（或用环境变量 PYTHON_BIN 指向已装好的解释器）`,
    );
  }
}

function main(): void {
  preflight();
  console.log(`字符集：${CHARSET}（${kb(CHARSET)} 的 UTF-8 文本）\n`);

  let totalBefore = 0;
  let totalAfter = 0;

  for (const job of JOBS) {
    if (!existsSync(job.src)) {
      console.warn(`⚠️ 跳过 ${job.label}：找不到源字体 ${job.src}`);
      continue;
    }
    const before = statSync(job.src).size;
    totalBefore += before;

    process.stdout.write(`子集化 ${job.label} … `);
    execFileSync(
      PYTHON,
      [
        '-m',
        'fontTools.subset',
        job.src,
        `--text-file=${job.charset ?? CHARSET}`,
        '--flavor=woff2',
        `--layout-features=${job.features}`,
        '--no-hinting',
        '--desubroutinize',
        `--output-file=${job.out}`,
      ],
      { stdio: 'pipe' },
    );
    const after = statSync(job.out).size;
    totalAfter += after;
    console.log(`完成  ${(before / 1048576).toFixed(1)} MB → ${kb(job.out)}`);
  }

  const ratio = totalBefore === 0 ? 0 : (totalAfter / totalBefore) * 100;
  console.log(
    `\n合计：${(totalBefore / 1048576).toFixed(1)} MB → ${(totalAfter / 1024).toFixed(1)} KB（${ratio.toFixed(2)}%）`,
  );
  console.log('提醒：新增大量中文文案后需重跑本脚本，否则新字符会回退到系统字体。');
}

main();
