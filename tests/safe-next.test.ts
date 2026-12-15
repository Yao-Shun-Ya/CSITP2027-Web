import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sanitizeNext } from '../lib/security/safe-next';

/**
 * `sanitizeNext` 的开放重定向守卫（E-2 回归）。
 *
 * 白名单口径：只允许站内相对路径 `/...`；拒绝反斜杠、控制字符、`//`、协议
 * （`http:` / `javascript:`）、不在字符集内的字符、超长输入；不合法一律回退 `/admin`。
 * 注意本函数只检查调用方传入的**原始字符串**——Next 的 searchParams 已做过一次解码，
 * 未解码的 `%5C` 因路径段不允许 `%` 也会被拒。
 */

test('sanitizeNext：合法站内路径原样保留', () => {
  assert.equal(sanitizeNext('/admin'), '/admin');
  assert.equal(sanitizeNext('/admin/content'), '/admin/content');
  assert.equal(sanitizeNext('/admin/feedback'), '/admin/feedback');
  assert.equal(sanitizeNext('/admin/content?x=1#y'), '/admin/content?x=1#y');
  assert.equal(sanitizeNext('/admin?x=1&y=2'), '/admin?x=1&y=2');
  assert.equal(sanitizeNext('/admin#section-1'), '/admin#section-1');
  // 查询串里的百分号编码允许（`%` 只在 query 段白名单内）。
  assert.equal(sanitizeNext('/admin/content?q=a%20b'), '/admin/content?q=a%20b');
});

test('sanitizeNext：缺失/空/超长回退到 /admin', () => {
  assert.equal(sanitizeNext(undefined), '/admin');
  assert.equal(sanitizeNext(''), '/admin');

  // 边界：512 字符的合法路径放行，513 字符拒绝。
  const maxPath = `/${'a'.repeat(511)}`;
  assert.equal(maxPath.length, 512);
  assert.equal(sanitizeNext(maxPath), maxPath);
  const tooLong = `/${'a'.repeat(512)}`;
  assert.equal(tooLong.length, 513);
  assert.equal(sanitizeNext(tooLong), '/admin');
});

test('sanitizeNext：反斜杠与 // 变体（浏览器会归一成站外 URL）一律拒绝', () => {
  // `/\evil.example`：浏览器把 `\` 当 `/`，等价于 `//evil.example`。
  assert.equal(sanitizeNext('/\\evil.example'), '/admin');
  assert.equal(sanitizeNext('\\\\evil.example'), '/admin');
  assert.equal(sanitizeNext('/\\127.0.0.1:3999/open-redirect-proof'), '/admin');
  assert.equal(sanitizeNext('//evil.example'), '/admin');
  assert.equal(sanitizeNext('///evil.example'), '/admin');
  assert.equal(sanitizeNext('/\\/evil.example'), '/admin');
  // 大小写/空白变体同样拒绝。
  assert.equal(sanitizeNext(' //evil.example'), '/admin');
  assert.equal(sanitizeNext('/ /evil.example'), '/admin');
});

test('sanitizeNext：协议、站外地址与编码绕过一律拒绝', () => {
  assert.equal(sanitizeNext('http://evil.example'), '/admin');
  assert.equal(sanitizeNext('https://evil.example/admin'), '/admin');
  assert.equal(sanitizeNext('javascript:alert(1)'), '/admin');
  assert.equal(sanitizeNext('data:text/html,<script>alert(1)</script>'), '/admin');
  assert.equal(sanitizeNext('evil.example'), '/admin');
  // 原始 `%5C`：未解码形态的路径段含 `%`（不在路径白名单），拒绝。
  assert.equal(sanitizeNext('/%5Cevil.example'), '/admin');
  // 解码后的 `//evil.example` 形态，以及 `%2F%2F` 原始形态。
  assert.equal(sanitizeNext('/%2F%2Fevil.example'), '/admin');
  assert.equal(sanitizeNext('//%65vil.example'), '/admin');
  // 查询串里塞 `//` 或外部 URL 也不放行（query 白名单不含 `/` 与 `:`）。
  assert.equal(sanitizeNext('/admin?next=//evil.example'), '/admin');
  assert.equal(sanitizeNext('/admin?next=https://evil.example'), '/admin');
});

test('sanitizeNext：控制字符与不在白名单内的字符一律拒绝', () => {
  assert.equal(sanitizeNext('/admin\n'), '/admin');
  assert.equal(sanitizeNext('/admin\r\nx'), '/admin');
  assert.equal(sanitizeNext('/admin\t'), '/admin');
  assert.equal(sanitizeNext('/admin\u0000'), '/admin');
  assert.equal(sanitizeNext('/admin\u001f'), '/admin');
  assert.equal(sanitizeNext('/admin '), '/admin');
  assert.equal(sanitizeNext('/管理员'), '/admin');
  assert.equal(sanitizeNext('/admin/../admin'), '/admin');
  assert.equal(sanitizeNext('/admin?q=a b'), '/admin');
  assert.equal(sanitizeNext('/admin#a#b'), '/admin');
  assert.equal(sanitizeNext('/admin?x=1#y?z'), '/admin');
});
