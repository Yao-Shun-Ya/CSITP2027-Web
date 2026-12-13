/**
 * 主题色镜像表。
 *
 * 为什么单独放一份：`themeColor` 需要**真实色值**（浏览器地址栏、状态栏不吃 CSS 变量），
 * 而项目规则禁止在 `app/**` 与 `components/**` 里写裸色值（ESLint 会拦）。
 * 于是把镜像值放在 lib 下，并在注释里标明它必须与 `app/globals.css` 的 `--bg` 一致。
 *
 * ⚠️ 改 `app/globals.css` 里 `:root { --bg }` 或 `.dark { --bg }` 时，**必须同步改这里**，
 * 否则移动端浏览器地址栏颜色会和页面底色差一档。
 */
export const THEME_COLORS = {
  /** = :root --bg */
  light: '#f3f5f7',
  /** = .dark --bg */
  dark: '#07090c',
} as const;
