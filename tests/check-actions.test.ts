import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { checkActions } from '../scripts/check-actions';

/**
 * `check:actions` 静态守卫的自测（E-1 回归防复发）。
 *
 * 用临时目录构造 `app/actions/**` 夹具，不写仓库内的任何文件；每个用例在 `t.after`
 * 里清掉临时目录。覆盖：合规导出放行、各类违规导出被逐条报出（含行号）、
 * 非 `'use server'` 文件不误报、嵌套目录、`"use server"` 双引号与前置注释。
 */

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'csitp-check-actions-'));
  for (const [relative, content] of Object.entries(files)) {
    const full = path.join(root, relative);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content, 'utf8');
  }
  return root;
}

test('check:actions：放行 export async function / export type / export interface，忽略非 action 文件与未导出声明', (t) => {
  const root = fixture({
    'app/actions/admin/ok.ts': [
      "'use server';",
      '',
      "import { z } from 'zod';",
      '',
      'const NOT_EXPORTED = 1;',
      'function helper(): number {',
      '  return NOT_EXPORTED;',
      '}',
      '',
      'export interface OkInput {',
      '  id: number;',
      '}',
      '',
      'export type OkResult = { ok: boolean; value: number };',
      '',
      'export async function doThing(input: OkInput): Promise<OkResult> {',
      '  return { ok: true, value: helper() + input.id };',
      '}',
    ].join('\n'),
    // 普通模块（无 'use server'）：导出对象常量完全合法，不能被守卫误报。
    'app/actions/admin/state.ts': [
      'export interface FormState {',
      "  status: 'idle' | 'error';",
      '}',
      '',
      "export const INITIAL_STATE: FormState = { status: 'idle' };",
      'export function reset(): FormState {',
      "  return { status: 'idle' };",
      '}',
    ].join('\n'),
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = checkActions(root);
  assert.deepEqual(result.files, ['app/actions/admin/ok.ts']);
  assert.equal(result.allowedExports, 3);
  assert.deepEqual(result.violations, []);
});

test('check:actions：每种非 async 导出都报 file:line', (t) => {
  const root = fixture({
    'app/actions/admin/bad.ts': [
      "'use server';", // 1
      '',
      "export const INITIAL_STATE = { status: 'idle' };", // 3
      '',
      'export let counter = 0;', // 5
      '',
      'export function syncThing(): void {}', // 7
      '',
      'export default function main(): void {}', // 9
      '',
      'export class Thing {}', // 11
      '',
      'export enum Kind {', // 13
      '  A,',
      '}',
      '',
      'const value = 1;',
      'export { value };', // 18
    ].join('\n'),
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = checkActions(root);
  assert.deepEqual(result.files, ['app/actions/admin/bad.ts']);
  assert.equal(result.allowedExports, 0);
  assert.deepEqual(
    result.violations.map((violation) => ({ line: violation.line, symbol: violation.symbol })),
    [
      { line: 3, symbol: 'export const INITIAL_STATE' },
      { line: 5, symbol: 'export let counter' },
      { line: 7, symbol: 'export function syncThing' },
      { line: 9, symbol: 'export default function main' },
      { line: 11, symbol: 'export class Thing' },
      { line: 13, symbol: 'export enum Kind' },
      { line: 18, symbol: 'export { value }' },
    ],
  );
  for (const violation of result.violations) {
    assert.equal(violation.file, 'app/actions/admin/bad.ts');
    assert.ok(violation.reason.length > 0);
  }
});

test('check:actions：递归扫描子目录；双引号指令与前置注释照常识别', (t) => {
  const root = fixture({
    'app/actions/public/nested/deep.ts': [
      '// 前置注释不影响指令序言判定',
      '"use server";',
      '',
      'export const BAD = 1;', // 4
      'export async function fine(): Promise<void> {}',
    ].join('\n'),
    'app/actions/public/harmless.ts': 'export const OUTSIDE = 1;\n',
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = checkActions(root);
  assert.deepEqual(result.files, ['app/actions/public/nested/deep.ts']);
  assert.equal(result.allowedExports, 1);
  assert.deepEqual(
    result.violations.map((violation) => ({ file: violation.file, line: violation.line, symbol: violation.symbol })),
    [{ file: 'app/actions/public/nested/deep.ts', line: 4, symbol: 'export const BAD' }],
  );
});

test('check:actions：export type { … } 命名再导出被拒；空目录/无 action 文件返回空清单', (t) => {
  const root = fixture({
    'app/actions/admin/reexport.ts': [
      "'use server';",
      "import type { ContentStatus } from '@/lib/shared/types';",
      'export type { ContentStatus };',
      'export * from "./state";',
    ].join('\n'),
    'app/actions/admin/state.ts': "export type ContentStatus = 'draft';\n",
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = checkActions(root);
  assert.deepEqual(result.files, ['app/actions/admin/reexport.ts']);
  assert.equal(result.allowedExports, 0);
  assert.deepEqual(
    result.violations.map((violation) => ({ line: violation.line, symbol: violation.symbol })),
    [
      { line: 3, symbol: 'export type { ContentStatus }' },
      { line: 4, symbol: 'export { … }' },
    ],
  );

  // 目录里只有普通模块 → files 为空（CLI 会因「守卫空转」而失败，这里只验证扫描结果）。
  const emptyRoot = fixture({ 'app/actions/admin/plain.ts': 'export const X = 1;\n' });
  t.after(() => rmSync(emptyRoot, { recursive: true, force: true }));
  assert.deepEqual(checkActions(emptyRoot), { files: [], allowedExports: 0, violations: [] });
});
