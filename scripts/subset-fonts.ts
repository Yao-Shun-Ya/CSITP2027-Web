/**
 * 字体子集化管线：按 `app/fonts/font-chunks.json` 的清单，把系统里的 Noto Sans/Serif SC
 * 变量字体切成一块块 woff2（每块一个 unicode-range，见 `app/fonts/fonts.css`）。
 *
 * 为什么分块：整份子集在每个页面都全量加载（首页 652 KB 字体）；分块后浏览器只拉
 * 当前 DOM 真正用到的字符所属的块。分块规则见 `scripts/split-fonts.mjs` 顶部注释。
 *
 * 前置条件（只需装一次）：
 *   python -m pip install fonttools brotli
 * Windows 上字体源文件通常已在：
 *   C:\Windows\Fonts\NotoSansSC-VF.ttf
 *   C:\Windows\Fonts\NotoSerifSC-VF.ttf
 *
 * 用法（完整管线，内容/标题有变动时按顺序重跑）：
 *   node --import ./scripts/ts-resolve.mjs scripts/collect-charset.ts   # 1) 静态字符集
 *   node scripts/collect-serif-charset.mjs                              # 2) 运行时扫路由（站点 + Edge CDP）
 *   node --import ./scripts/ts-resolve.mjs scripts/split-fonts.mjs      # 3) 分块 + 生成 fonts.css/清单
 *   node --import ./scripts/ts-resolve.mjs scripts/subset-fonts.ts      # 4) 逐块子集化（本脚本）
 *
 * ⚠️ 这**不是**构建期步骤。产出（app/fonts/chunks/*.woff2、fonts.css 等）要提交进仓库，
 * 构建不依赖 Python，也不依赖外网。
 *
 * 只保留需要的 OpenType 特性（ccmp/liga/locl/kern/mark + halt/palt）：前五个是浏览器默认开启的，
 * halt/palt 是 Chromium 做 CJK 标点挤压/行尾 trim 时用到的（去掉后句末「。」从半宽变回全宽，
 * 会让段落换行变化）。其余 aalt/dlig/fwid/hwid/pwid/hist/ruby/vert/vrt2/vhal/vkrn/vpal 默认不启用，
 * 本站也没有任何 font-feature-settings 打开它们；保留全量 `*` 只会把 ASCII 95 字从
 * 14 KB 撑到 45 KB（serif 66 KB）。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const FONT_DIR = join(ROOT, 'app', 'fonts');
const MANIFEST = join(FONT_DIR, 'font-chunks.json');
/** 环境变量 PYTHON_BIN 可覆盖，默认 python（Windows 上通常是 py/python3 之一）。 */
const PYTHON = process.env.PYTHON_BIN ?? 'python';

interface ChunkMeta {
  name: string;
  kind: string;
  charset: string;
  font: string;
  count: number;
}
interface FamilyMeta {
  cssFamily: string;
  source: string;
  features?: string;
  /** mono 这类静态单文件：不参与子集化。 */
  staticFile?: string;
  chunks: ChunkMeta[];
}
interface Manifest {
  features: string;
  families: Record<string, FamilyMeta>;
}

function kb(path: string): string {
  try {
    return `${(statSync(path).size / 1024).toFixed(1)} KB`;
  } catch {
    return '—';
  }
}

function preflight(manifest: Manifest): void {
  try {
    execFileSync(PYTHON, ['-c', 'import fontTools, brotli'], { stdio: 'pipe' });
  } catch {
    throw new Error(
      `Python 环境缺少 fonttools/brotli。执行： ${PYTHON} -m pip install fonttools brotli\n` +
        `（或用环境变量 PYTHON_BIN 指向已装好的解释器）`,
    );
  }
  for (const [key, family] of Object.entries(manifest.families)) {
    if (family.chunks.length === 0) continue; // mono 是静态单文件，不参与子集化
    if (!existsSync(family.source)) {
      throw new Error(`找不到 ${key} 源字体 ${family.source}（Windows 自带 NotoSansSC-VF.ttf / NotoSerifSC-VF.ttf）。`);
    }
  }
}

function main(): void {
  if (!existsSync(MANIFEST)) {
    throw new Error(`缺少 ${MANIFEST}。先跑 scripts/split-fonts.mjs。`);
  }
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8')) as Manifest;
  preflight(manifest);
  const features = manifest.features || 'ccmp,liga,locl,kern,mark,halt,palt';

  console.log(`清单：${MANIFEST}（特性 ${features}）\n`);
  const grand = { chars: 0, bytes: 0, files: 0 };

  for (const [key, family] of Object.entries(manifest.families)) {
    if (family.chunks.length === 0) {
      console.log(`== ${key}（${family.cssFamily}）：静态单文件，跳过子集化（${family.staticFile ?? ''}）\n`);
      continue;
    }
    let total = 0;
    let chars = 0;
    console.log(`== ${key}（${family.cssFamily} ← ${family.source}）`);
    for (const chunk of family.chunks) {
      const charset = join(FONT_DIR, chunk.charset);
      const out = join(FONT_DIR, chunk.font);
      if (!existsSync(charset)) throw new Error(`缺少块字符集 ${charset}。先跑 scripts/split-fonts.mjs。`);
      const count = [...readFileSync(charset, 'utf8')].length;
      process.stdout.write(`  子集化 ${chunk.name.padEnd(40)} ${String(count).padStart(4)} 字 … `);
      execFileSync(
        PYTHON,
        [
          '-m',
          'fontTools.subset',
          family.source,
          `--text-file=${charset}`,
          '--flavor=woff2',
          `--layout-features=${features}`,
          '--no-hinting',
          '--desubroutinize',
          `--output-file=${out}`,
        ],
        { stdio: 'pipe' },
      );
      const bytes = statSync(out).size;
      total += bytes;
      chars += count;
      grand.chars += count;
      grand.bytes += bytes;
      grand.files += 1;
      console.log(`${(bytes / 1024).toFixed(1).padStart(6)} KB`);
    }
    console.log(`  ${key} 合计：${family.chunks.length} 块，${chars} 字，${(total / 1024).toFixed(1)} KB\n`);
  }

  console.log(`合计：${grand.files} 块，${grand.chars} 字，${(grand.bytes / 1024).toFixed(1)} KB（woff2 文件字节，不含传输开销）`);
  console.log('提醒：新增/修改中文文案后需按 docs/FONTS.md 重跑管线，否则新字符会回退到系统字体。');
}

main();
