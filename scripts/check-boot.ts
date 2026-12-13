// 启动链完整性守卫。
//
// 由来：全局样式曾漏了 import，而 Next 不会因此报错——
// 页面照样返回 200、内容照样在 HTML 里，只是全站没有 Tailwind，
// 视觉上表现为「一堆无样式文本」。lint / tsc / 单测 / 内容校验全都拦不住。
// 所以这里把启动链的三个必要环节显式断言一遍。
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();

interface CheckResult {
  ok: boolean;
  label: string;
  detail: string;
}

async function readIfExists(relative: string): Promise<string | null> {
  try {
    return await readFile(path.join(ROOT, relative), 'utf8');
  } catch {
    return null;
  }
}

/** 1. 根布局必须引入全局样式：Next 只允许在根 layout 里 import 全局 CSS。 */
async function checkLayoutImportsCss(): Promise<CheckResult> {
  const source = await readIfExists('app/layout.tsx');

  if (source === null) {
    return { ok: false, label: '根布局存在', detail: '找不到 app/layout.tsx' };
  }

  const imported = /import\s+(?:'|")\.\/globals\.css(?:'|")/.test(source);

  return {
    ok: imported,
    label: '根布局引入 globals.css',
    detail: imported ? 'app/layout.tsx 已 import ./globals.css' : 'app/layout.tsx 缺少 import "./globals.css"，全站将没有样式',
  };
}

/** 2. 全局样式必须真的消费 Tailwind 4。 */
async function checkTailwindDirective(): Promise<CheckResult> {
  const source = await readIfExists('app/globals.css');

  if (source === null) {
    return { ok: false, label: '全局样式存在', detail: '找不到 app/globals.css' };
  }

  const hasTailwind = /@import\s+(?:'|")tailwindcss(?:'|")/.test(source);
  const hasToken = source.includes('--color-bg');

  if (!hasTailwind) {
    return { ok: false, label: '消费 Tailwind 4', detail: 'app/globals.css 缺少 @import "tailwindcss"' };
  }
  if (!hasToken) {
    return { ok: false, label: '消费 Tailwind 4', detail: 'app/globals.css 未定义 --color-bg（@theme 映射缺失）' };
  }

  return { ok: true, label: '消费 Tailwind 4', detail: '@import "tailwindcss" 与 @theme 映射均在' };
}

/**
 * 3. 若存在构建产物，则必须有一个 CSS 文件带 Tailwind 特征。
 * 这一条能抓住「layout 改了但没重新构建」以及「构建期 Tailwind 被跳过」。
 */
async function checkBuiltCss(): Promise<CheckResult> {
  const staticDir = path.join(ROOT, '.next', 'static');

  let entries: string[];
  try {
    entries = await readdir(staticDir, { recursive: true, encoding: 'utf8' });
  } catch {
    return { ok: true, label: '构建产物样式', detail: '尚未构建，跳过（先跑 pnpm build）' };
  }

  const cssFiles = entries.filter((entry) => entry.endsWith('.css'));

  if (cssFiles.length === 0) {
    return { ok: true, label: '构建产物样式', detail: '尚未构建，跳过（先跑 pnpm build）' };
  }

  for (const file of cssFiles) {
    const content = await readFile(path.join(staticDir, file), 'utf8');
    if (content.includes('--color-bg')) {
      return { ok: true, label: '构建产物样式', detail: `${file} 含 Tailwind token（共 ${String(cssFiles.length)} 个 CSS）` };
    }
  }

  return {
    ok: false,
    label: '构建产物样式',
    detail: `${String(cssFiles.length)} 个 CSS 里没有一个含 Tailwind token，构建产物缺样式`,
  };
}

async function main(): Promise<void> {
  const results = await Promise.all([checkLayoutImportsCss(), checkTailwindDirective(), checkBuiltCss()]);

  for (const result of results) {
    console.log(`${result.ok ? 'OK   ' : 'ERROR'} ${result.label}：${result.detail}`);
  }

  const failed = results.filter((result) => !result.ok).length;

  if (failed > 0) {
    console.error(`\ncheck:boot 失败：${String(failed)} 项未通过。`);
    process.exit(1);
  }

  console.log('\ncheck:boot 通过。');
}

main().catch((error: unknown) => {
  console.error('check:boot 执行失败：', error instanceof Error ? error.message : error);
  process.exit(1);
});
