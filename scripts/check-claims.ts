// 口径扫描：命中禁写字符串或裸数字字面量即 fail build。
// 扫描范围：content/**/*.{json,mdx}、messages/*.json、lib/**/*.{ts,tsx}，
// 以及 app/**/*.{ts,tsx} 与 components/**/*.{ts,tsx}（存在时才扫）。
// JSON 里的 `forbidden` 声明区域（claims.json 的禁止用法、compliance.json 的 19 条清单）
// 是「声明」而不是「使用」，扫描前会被抹掉，但换行保留，所以行号仍然准确。
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { claimsFileSchema } from '../lib/claims/schema';

interface Pattern {
  id: string;
  regex: RegExp;
  /** 同行出现任一否定词即放行；用于「尚未/未」这类本身合法的否定句 */
  negations?: readonly string[];
}

const FORBIDDEN_PATTERNS: readonly Pattern[] = [
  {
    id: 'papers-published',
    regex: /已发表|已录用|已被\s*SCI|见刊/,
    negations: ['尚未', '未', '无', '不', '非', '零', '0 篇'],
  },
  { id: 'arxiv-submitted', regex: /已提交\s*arXiv|arXiv\s*审核中/, negations: ['无编号', '尚未', '无 arXiv', '无回执'] },
  /**
   * 我们的三篇论文没有 arXiv 编号 —— 出现 `arXiv:N` 默认视为「把自家论文写成已上 arXiv」。
   * 但**引用第三方预印本**是合法且必要的（例如 ms-03 里点名 evaluation contract 方向的
   * arXiv:2611.04099）。所以只放行这一条已核实的外部 ID；其它任何 arXiv 编号仍然拒绝。
   * 新增外部引用时请先核实（作者/标题/日期）再加进这个白名单，不要放宽成通配。
   */
  { id: 'arxiv-id', regex: /arXiv:(?!2611\.04099\b)\d{4}\.\d{4,5}/ },
  { id: 'wrong-advisor', regex: /魏小琴/ },
  { id: 'clinical-admission', regex: /临床准入(已|已具备|已验证)/ },
  { id: 'nine-fault-classes', regex: /9\s*类故障/ },
  { id: 'stale-test-count', regex: /535\s*项测试/ },
  { id: 'wrong-geometry-edge', regex: /1024\s*处\s*0\.248/ },
  { id: 'wrong-training-budget', regex: /9\s*小时.*40\s*次训练|8\s*GB.*40\s*次训练/ },
  { id: 'wrong-census-split', regex: /4\s*个非均匀分母\s*\+\s*1\s*个重复键/ },
  { id: 'false-preregistration', regex: /三篇论文已预注册|主论文已预注册/ },
  { id: 'false-ethics-approval', regex: /数据已获伦理批准|已获伦理批准/ },
  { id: 'unverified-hardware', regex: /63\.4\s*GB|420\s*GB|24\s*核\s*24\s*线程/ },
  { id: 'fabricated-major', regex: /团队含计算机|含统计专业成员/ },
  { id: 'fabricated-major-slash', regex: /计算机\/统计专业/ },
  { id: 'platform-live', regex: /平台已上线/ },
  {
    id: 'en-quadruple-replicated',
    regex: /quadruple reversals? (replicated|validated) (across|in) (all )?(four|six)/i,
  },
  { id: 'en-clinical-admission', regex: /clinical admission (achieved|validated)/i },
  { id: 'en-all-four-replicated', regex: /all four reversals (replicate|hold) (across|in)/i },
];

// 组件与页面里不允许出现的裸数字字面量：必须经 lib/claims 的 formatClaim 输出。
const BARE_NUMBERS: readonly string[] = [
  '270324',
  '275218',
  '326830',
  '351329',
  '33177',
  '32184',
  '9400',
  '9600',
  '0.8257',
  '0.619',
];

const BARE_NUMBER_REGEXES = BARE_NUMBERS.map(
  (literal) => new RegExp(`(?<![\\d.,])${literal.replace('.', '\\.')}(?![\\d])`),
);

interface Violation {
  file: string;
  line: number;
  detail: string;
}

const ROOT = process.cwd();

function toRelative(absolute: string): string {
  return path.relative(ROOT, absolute).split(path.sep).join('/');
}

/** 递归收集指定扩展名的文件；目录不存在时返回空数组。 */
async function collectFiles(dir: string, extensions: readonly string[]): Promise<string[]> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }

  const files: string[] = [];

  for (const entry of entries) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.git') {
        continue;
      }
      files.push(...(await collectFiles(absolute, extensions)));
      continue;
    }
    if (extensions.includes(path.extname(entry.name))) {
      files.push(absolute);
    }
  }

  return files.sort();
}

/**
 * 把 JSON 里 `"forbidden": ...` 的整个值区域替换成空格，保留换行。
 * 声明区不是「使用」，不该被自己的规则判违规；但行号必须保持准确。
 */
function stripForbiddenDeclarations(text: string): string {
  const chars = text.split('');
  const marker = '"forbidden"';
  let index = 0;

  for (;;) {
    const found = text.indexOf(marker, index);
    if (found === -1) {
      break;
    }

    let cursor = found + marker.length;
    while (cursor < text.length && /[\s:]/.test(text[cursor] ?? '')) {
      cursor += 1;
    }

    const open = text[cursor];
    if (open !== '[' && open !== '{') {
      index = cursor;
      continue;
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = cursor;

    for (; end < text.length; end += 1) {
      const ch = text[end] ?? '';
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === '[' || ch === '{') {
        depth += 1;
      } else if (ch === ']' || ch === '}') {
        depth -= 1;
        if (depth === 0) {
          end += 1;
          break;
        }
      }
    }

    for (let i = found; i < end && i < chars.length; i += 1) {
      if (chars[i] !== '\n') {
        chars[i] = ' ';
      }
    }

    index = end;
  }

  return chars.join('');
}

function scanPatterns(relative: string, text: string, violations: Violation[]): void {
  const lines = text.split('\n');

  lines.forEach((line, offset) => {
    for (const pattern of FORBIDDEN_PATTERNS) {
      const match = pattern.regex.exec(line);
      if (match === null) {
        continue;
      }
      if (pattern.negations?.some((word) => line.includes(word)) === true) {
        continue;
      }
      violations.push({
        file: relative,
        line: offset + 1,
        detail: `禁写模式 ${pattern.id} 命中「${match[0]}」`,
      });
    }
  });
}

function scanKeywords(
  relative: string,
  text: string,
  keywords: ReadonlyMap<string, string[]>,
  violations: Violation[],
): void {
  const lines = text.split('\n');

  lines.forEach((line, offset) => {
    for (const [claimId, words] of keywords) {
      for (const word of words) {
        if (line.includes(word)) {
          violations.push({
            file: relative,
            line: offset + 1,
            detail: `claim ${claimId} 的禁止用法「${word}」`,
          });
        }
      }
    }
  });
}

function scanBareNumbers(relative: string, text: string, violations: Violation[]): void {
  const lines = text.split('\n');

  lines.forEach((line, offset) => {
    BARE_NUMBER_REGEXES.forEach((regex, index) => {
      const match = regex.exec(line);
      if (match !== null) {
        violations.push({
          file: relative,
          line: offset + 1,
          detail: `裸数字字面量「${match[0]}」必须经 formatClaim('${BARE_NUMBERS[index]}' 对应 id) 输出`,
        });
      }
    });
  });
}

async function main(): Promise<void> {
  const claimsRaw = await fs.readFile(path.join(ROOT, 'content', 'claims.json'), 'utf8');
  const claims = claimsFileSchema.parse(JSON.parse(claimsRaw) as unknown);

  const keywords = new Map<string, string[]>(claims.claims.map((claim) => [claim.id, claim.forbidden]));

  const contentFiles = await collectFiles(path.join(ROOT, 'content'), ['.json', '.mdx']);
  const messageFiles = await collectFiles(path.join(ROOT, 'messages'), ['.json']);
  const libFiles = await collectFiles(path.join(ROOT, 'lib'), ['.ts', '.tsx']);
  const appFiles = await collectFiles(path.join(ROOT, 'app'), ['.ts', '.tsx']);
  const componentFiles = await collectFiles(path.join(ROOT, 'components'), ['.ts', '.tsx']);

  const violations: Violation[] = [];

  // 1) 全局禁写模式：content / messages / lib / app / components
  const patternTargets = [...contentFiles, ...messageFiles, ...libFiles, ...appFiles, ...componentFiles];

  for (const absolute of patternTargets) {
    const relative = toRelative(absolute);
    const raw = await fs.readFile(absolute, 'utf8');
    const text = relative.endsWith('.json') ? stripForbiddenDeclarations(raw) : raw;
    scanPatterns(relative, text, violations);
  }

  // 2) claims.json 每条 claim 的 forbidden 关键词：不得出现在任何 content / messages 文件里
  const keywordTargets = [...contentFiles, ...messageFiles];

  for (const absolute of keywordTargets) {
    const relative = toRelative(absolute);
    const raw = await fs.readFile(absolute, 'utf8');
    const text = relative.endsWith('.json') ? stripForbiddenDeclarations(raw) : raw;
    scanKeywords(relative, text, keywords, violations);
  }

  // 3) 组件与页面里不得出现裸数字字面量
  for (const absolute of [...appFiles, ...componentFiles]) {
    const relative = toRelative(absolute);
    const raw = await fs.readFile(absolute, 'utf8');
    scanBareNumbers(relative, raw, violations);
  }

  const skipped = [appFiles.length === 0 ? 'app/' : '', componentFiles.length === 0 ? 'components/' : '']
    .filter(Boolean)
    .join(' ');

  if (violations.length > 0) {
    console.error(`check:claims 失败，共 ${violations.length} 处口径违规：`);
    for (const violation of violations) {
      console.error(`  ${violation.file}:${violation.line}  ${violation.detail}`);
    }
    process.exit(1);
  }

  console.log(
    [
      `check:claims 通过。`,
      `扫描 ${patternTargets.length} 个文件（content ${contentFiles.length}、messages ${messageFiles.length}、lib ${libFiles.length}、app ${appFiles.length}、components ${componentFiles.length}）。`,
      `claims ${claims.claims.length} 条，禁止用法关键词 ${[...keywords.values()].reduce((sum, words) => sum + words.length, 0)} 个。`,
      skipped.length > 0 ? `未扫描（目录不存在）：${skipped}` : '',
    ]
      .filter(Boolean)
      .join(' '),
  );
}

await main();
