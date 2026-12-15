// 静态守卫：`'use server'` 文件只能导出 async 函数与类型（防 P0-1 复发）。
//
// 背景（`_review_20261214/AUDIT_eng.md` E-1）：Next 的 `'use server'` 文件在运行期只允许
// 导出 async 函数。若导出对象常量（如 `LOGIN_INITIAL_STATE`），`tsc`、`eslint`、`build`、
// 单元测试全部通过，直到真正调用 Server Action 才 500——登录与留言整条链路直接不可用。
// 修复方式是把常量挪到普通模块（`*-state.ts`）；这里补一条静态门禁，在 `verify` 里
// 扫描 `app/actions/**` 下带 `'use server'` 指令的文件，只放行：
//   - `export async function`
//   - `export type`
//   - `export interface`
// 其余导出（`export const/let/var/class/enum`、`export default`、`export { … }` 等）
// 一律报 `file:line` 并 exit 1。
//
// 用法：
//   node --import ./scripts/ts-resolve.mjs scripts/check-actions.ts
//   node --import ./scripts/ts-resolve.mjs scripts/check-actions.ts --root <dir>   # 自测用
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export interface ActionViolation {
  /** 相对被扫描根目录的路径，正斜杠。 */
  file: string;
  /** 1-based 行号。 */
  line: number;
  /** 违规导出的可读形式，例如 `export const LOGIN_INITIAL_STATE`。 */
  symbol: string;
  reason: string;
}

export interface CheckActionsResult {
  /** 扫描到的 `'use server'` 文件（相对路径，正斜杠，按路径排序）。 */
  files: string[];
  /** 合规导出的数量（async 函数 + 类型声明）。 */
  allowedExports: number;
  violations: ActionViolation[];
}

const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']);
const ALLOWED_FORMS = 'export async function / export type / export interface';

function scriptKindFor(file: string): ts.ScriptKind {
  const extension = path.extname(file).toLowerCase();
  if (extension === '.tsx') {
    return ts.ScriptKind.TSX;
  }
  if (extension === '.jsx') {
    return ts.ScriptKind.JSX;
  }
  if (extension === '.js' || extension === '.mjs' || extension === '.cjs') {
    return ts.ScriptKind.JS;
  }
  return ts.ScriptKind.TS;
}

function collectCodeFiles(directory: string): string[] {
  const files: string[] = [];
  const entries = readdirSync(directory, { withFileTypes: true }).sort((left, right) =>
    left.name.localeCompare(right.name),
  );

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectCodeFiles(fullPath));
    } else if (entry.isFile() && CODE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * 判断文件是否带 `'use server'` 指令。
 *
 * 只认**指令序言**（文件开头的字符串字面量语句，可带前导注释）——与 Next / SWC 的判定一致；
 * 写在 import 之后或注释里的 `'use server'` 只是普通字符串/注释，不构成 Server Action 文件。
 */
function isServerActionFile(sourceFile: ts.SourceFile): boolean {
  for (const statement of sourceFile.statements) {
    if (ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression)) {
      if (statement.expression.text === 'use server') {
        return true;
      }
      continue;
    }
    break;
  }

  return false;
}

function lineOf(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

function variableKeyword(declarationList: ts.VariableDeclarationList): string {
  if ((declarationList.flags & ts.NodeFlags.Const) !== 0) {
    return 'const';
  }
  if ((declarationList.flags & ts.NodeFlags.Let) !== 0) {
    return 'let';
  }
  return 'var';
}

function declarationName(declaration: ts.VariableDeclaration, sourceFile: ts.SourceFile): string {
  return ts.isIdentifier(declaration.name) ? declaration.name.text : declaration.name.getText(sourceFile);
}

function inspectServerActionFile(
  sourceFile: ts.SourceFile,
  relativeFile: string,
): { allowed: number; violations: ActionViolation[] } {
  const violations: ActionViolation[] = [];
  let allowed = 0;

  const report = (node: ts.Node, symbol: string, reason: string): void => {
    violations.push({ file: relativeFile, line: lineOf(sourceFile, node), symbol, reason });
  };

  for (const statement of sourceFile.statements) {
    // `export { … }` / `export type { … }` / `export * from …`
    if (ts.isExportDeclaration(statement)) {
      const clause = statement.exportClause;
      const symbol =
        clause !== undefined && ts.isNamedExports(clause)
          ? `export ${statement.isTypeOnly ? 'type ' : ''}{ ${clause.elements.map((element) => element.name.text).join(', ')} }`
          : 'export { … }';
      report(
        statement,
        symbol,
        `不允许命名再导出（${ALLOWED_FORMS}）；非 async 值请移到普通模块，类型请改用 export type / export interface 声明`,
      );
      continue;
    }

    // `export default …`（表达式形式）与 `export = …`
    if (ts.isExportAssignment(statement)) {
      report(
        statement,
        statement.isExportEquals ? 'export =' : 'export default',
        `不允许默认导出（${ALLOWED_FORMS}）`,
      );
      continue;
    }

    const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;
    if (modifiers === undefined || !modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
      continue;
    }

    const isDefault = modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword);
    const isAsync = modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword);

    if (ts.isFunctionDeclaration(statement)) {
      const name = statement.name?.text ?? 'default';
      if (isDefault) {
        report(
          statement,
          `export default ${isAsync ? 'async ' : ''}function ${name}`,
          `不允许默认导出（${ALLOWED_FORMS}）`,
        );
        continue;
      }
      if (!isAsync) {
        report(
          statement,
          `export function ${name}`,
          '非 async 函数不能从 \'use server\' 文件导出；Server Action 必须是 async 函数',
        );
        continue;
      }
      allowed += 1;
      continue;
    }

    if (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) {
      const kind = ts.isTypeAliasDeclaration(statement) ? 'type' : 'interface';
      if (isDefault) {
        report(statement, `export default ${kind} ${statement.name.text}`, `不允许默认导出（${ALLOWED_FORMS}）`);
        continue;
      }
      allowed += 1;
      continue;
    }

    const valueReason = `非 async 值不能从 'use server' 文件导出；请移到普通模块（如 *-state.ts），只留 ${ALLOWED_FORMS}`;

    if (ts.isVariableStatement(statement)) {
      const keyword = variableKeyword(statement.declarationList);
      for (const declaration of statement.declarationList.declarations) {
        report(
          declaration,
          `export ${keyword} ${declarationName(declaration, sourceFile)}`,
          valueReason,
        );
      }
      continue;
    }

    if (ts.isClassDeclaration(statement)) {
      report(
        statement,
        `export ${isDefault ? 'default ' : ''}class ${statement.name?.text ?? 'default'}`,
        valueReason,
      );
      continue;
    }

    if (ts.isEnumDeclaration(statement)) {
      report(statement, `export enum ${statement.name.text}`, valueReason);
      continue;
    }

    if (ts.isModuleDeclaration(statement)) {
      report(statement, `export namespace ${statement.name.getText(sourceFile)}`, valueReason);
      continue;
    }

    if (ts.isImportEqualsDeclaration(statement)) {
      report(statement, `export import ${statement.name.text}`, valueReason);
      continue;
    }

    report(statement, `export ${ts.SyntaxKind[statement.kind]}`, `不允许的导出形式（${ALLOWED_FORMS}）`);
  }

  return { allowed, violations };
}

/**
 * 扫描 `<rootDir>/app/actions/**` 下所有 `'use server'` 文件。
 * 目录不存在时抛错（避免守卫因路径写错而静默空转）。
 */
export function checkActions(rootDir: string): CheckActionsResult {
  const actionsDir = path.join(rootDir, 'app', 'actions');
  if (!existsSync(actionsDir)) {
    throw new Error(`找不到 app/actions 目录：${actionsDir}`);
  }

  const files: string[] = [];
  let allowedExports = 0;
  const violations: ActionViolation[] = [];

  for (const absoluteFile of collectCodeFiles(actionsDir)) {
    const relativeFile = path.relative(rootDir, absoluteFile).split(path.sep).join('/');
    const source = readFileSync(absoluteFile, 'utf8');
    const sourceFile = ts.createSourceFile(absoluteFile, source, ts.ScriptTarget.Latest, true, scriptKindFor(absoluteFile));

    if (!isServerActionFile(sourceFile)) {
      continue;
    }

    files.push(relativeFile);
    const result = inspectServerActionFile(sourceFile, relativeFile);
    allowedExports += result.allowed;
    violations.push(...result.violations);
  }

  return { files, allowedExports, violations };
}

function parseRootArg(argv: readonly string[]): string {
  let root: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--root') {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error('--root 需要一个目录参数');
      }
      root = value;
      index += 1;
      continue;
    }
    if (argument !== undefined && argument.startsWith('--root=')) {
      const value = argument.slice('--root='.length);
      if (value.length === 0) {
        throw new Error('--root 需要一个目录参数');
      }
      root = value;
      continue;
    }
    throw new Error(`未知参数：${argument ?? ''}（仅支持 --root <dir>，用于自测/临时目录）`);
  }

  return path.resolve(root ?? process.cwd());
}

function isMainModule(): boolean {
  const invoked = process.argv[1];
  if (invoked === undefined) {
    return false;
  }

  const self = path.resolve(fileURLToPath(import.meta.url));
  const entry = path.resolve(invoked);
  return process.platform === 'win32' ? self.toLowerCase() === entry.toLowerCase() : self === entry;
}

async function main(): Promise<void> {
  const root = parseRootArg(process.argv.slice(2));
  const result = checkActions(root);

  if (result.files.length === 0) {
    console.error(`check:actions 失败：在 ${path.join(root, 'app', 'actions')} 下没有找到任何 'use server' 文件。`);
    console.error("守卫不能空转：请确认目录正确，且 Server Action 文件首行仍是指令 'use server'。");
    process.exit(1);
  }

  if (result.violations.length > 0) {
    for (const violation of result.violations) {
      console.error(`ERROR ${violation.file}:${violation.line}  ${violation.symbol} — ${violation.reason}`);
    }
    console.error(
      `\ncheck:actions 失败：${String(result.violations.length)} 处违规（扫描 ${String(result.files.length)} 个 'use server' 文件）。`,
    );
    console.error(`'use server' 文件只允许 ${ALLOWED_FORMS}；非 async 导出会在运行期让整条 Server Action 500（见 AUDIT_eng.md E-1）。`);
    process.exit(1);
  }

  console.log(
    `OK   ${String(result.files.length)} 个 'use server' 文件、${String(result.allowedExports)} 个导出，全部为 ${ALLOWED_FORMS}`,
  );
  for (const file of result.files) {
    console.log(`     - ${file}`);
  }
  console.log('\ncheck:actions 通过。');
}

if (isMainModule()) {
  main().catch((error: unknown) => {
    console.error('check:actions 执行失败：', error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
