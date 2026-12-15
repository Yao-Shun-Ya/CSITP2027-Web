/**
 * 登录后跳转目标（`/login?next=…`）的清洗：开放重定向守卫。
 *
 * 从 `app/login/page.tsx` 搬出（原逻辑不变），便于单测直接覆盖；
 * 页面层只负责把 `searchParams.next` 传进来、把返回值交给 `redirect()` / 表单。
 *
 * ⚠️ 只查 `startsWith('/')` 与 `startsWith('//')` 不够：
 * 浏览器把 `/[反斜杠]evil.example` 当作协议相对 URL（等价于 `//evil.example`），
 * `location = '/\\evil.example'` 会跳去站外（AUDIT_eng.md E-2 实测）。所以反斜杠、
 * 控制字符一律拒绝；再用白名单字符集兜底——路径只该有字母数字与 `-_/`，
 * 查询串只该有 `-_=&%.`，锚点只该有字母数字与 `-_`。
 *
 * 调用方注意：本函数只检查**原始字符串**，不做 URL 解码。Next 的 `searchParams`
 * 已经把 `%5C` 解码成 `\` 再传入；若传入的仍是编码形式（如 `/%5Cevil`），
 * 白名单里的路径段不允许 `%`，同样会落回 `/admin`。新增调用方若自行解码，
 * 必须在解码**之后**再调用本函数。
 */

/** 不合法或缺失时的兜底落点（后台总览）。 */
const DEFAULT_NEXT = '/admin';

/** 超过该长度一律拒绝：正常后台路径远短于此，超长输入没有合法用途。 */
const MAX_NEXT_LENGTH = 512;

/**
 * 把 `next` 收紧为站内相对路径；任何可疑输入都回退到 `/admin`。
 *
 * @param raw 原始 `next` 参数（未解码或已由 Next 解码后的字符串均可）
 * @returns 通过校验的原样路径，或 `/admin`
 */
export function sanitizeNext(raw: string | undefined): string {
  if (raw === undefined || raw.length === 0 || raw.length > MAX_NEXT_LENGTH) {
    return DEFAULT_NEXT;
  }

  // 控制字符（含换行）与反斜杠：任何解析器差异都可能被拿来做跳板。
  if (/[\u0000-\u001f\\]/.test(raw)) {
    return DEFAULT_NEXT;
  }

  // 必须是站内路径：单个 / 开头（// 与 /\ 已在上一步挡掉）。
  if (!raw.startsWith('/') || raw.startsWith('//')) {
    return DEFAULT_NEXT;
  }

  // 白名单：路径段 + 可选查询串 + 可选锚点。其它字符（@、:、空格）一律拒绝。
  if (!/^\/[A-Za-z0-9_\-/]*(\?[A-Za-z0-9_\-=&%.]*)?(#[A-Za-z0-9_\-]*)?$/.test(raw)) {
    return DEFAULT_NEXT;
  }

  return raw;
}
