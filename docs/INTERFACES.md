# 09_Web 接口速查（供所有实现代理共享，避免重复勘察）

> 生成时间：2026-12-07；2026-12-15 同步：verify 步骤与测试数、后台数据源、图标/字体事实、C-5/C-6 口径。所有事实来自磁盘实际文件，非推测。
> **规则**：`app/` 只在 Server Component / Action 内 import `lib/server/*`；`components/viz`、`components/art` 纯 props；`content/` 只被 `lib/content` 与 `lib/claims` 读；**关键对外数字必须经 `lib/claims` 输出，组件内不写裸数字字面量**（构建期扫描，见 `scripts/check-claims.ts`）。

## 0. 环境

- 仓库根目录；Node ≥ 24（实测 24.19），pnpm 11.7，Windows 开发 / Linux 生产（PM2 + Caddy）。
- 运行时依赖（见 `package.json`）：`next@16.2.3`、`react@19.2.4`、`motion`、`better-sqlite3`、`zod`、`radix-ui`、`lucide-react`、`react-markdown` + `remark-gfm` + `rehype-sanitize`、`gray-matter`、`sharp`、`simplex-noise`、`clsx`、`tailwind-merge`、`class-variance-authority`。
- 字体、图、CSV、PDF 全部在仓库内（`app/fonts/`、`public/`）；构建不访问外网。
- 源工程（`D:\Paper`、`D:\MGDPaper`）只用于 `assets:copy` 重新复制素材；站点运行不依赖它们。

## 1. 语义 token（`app/globals.css`，已完成，勿改）

颜色类：`bg-bg` `bg-bg-elevated` `bg-surface` `bg-surface-2` `bg-surface-3` `border-line` `border-line-strong` `text-fg` `text-fg-muted` `text-fg-subtle` `text-brand` `bg-brand` `text-brand-fg` `bg-brand-soft` `text-accent` `bg-accent-soft` `text-ok` `text-warn` `text-danger` `text-info` `text-data-1`..`text-data-5` `bg-overlay` `bg-glass`

`@utility`：`surface-card` `surface-glass` `hairline-grid` `dot-grid` `text-gradient` `spotlight` `animate-in` `marquee-track` `pulse-ring` `shimmer` `prose-site` `tabular`

圆角 `rounded-sm/md/lg/xl/2xl`（6/10/14/22/28px）；阴影 `shadow-card` `shadow-raised` `shadow-glow`；动效 `ease-out` `ease-in-out` `ease-snappy`，时长 `duration-fast/base/slow`（150/300/550ms）；字体 `font-sans`（Noto Sans SC）`font-serif`（Noto Serif SC）`font-mono`（JetBrains Mono）。亮色 `:root`，暗色 `.dark` class。

**CSS 变量**（SVG 属性里可直接写 `var(--data-1)` 等）：`--bg` `--surface` `--surface-2` `--surface-3` `--line` `--line-strong` `--fg` `--fg-muted` `--fg-subtle` `--brand` `--brand-fg` `--brand-soft` `--accent` `--accent-soft` `--ok` `--warn` `--danger` `--info` `--data-1`..`--data-5` `--overlay` `--glass` `--grid-line` `--spot`

## 2. ESLint 硬规则（`eslint.config.mjs`）

- `app/**` 与 `components/**` **禁止裸十六进制色值与 `rgb()`/`rgba()` 字面量**（含模板字符串里的 `#xxxxxx`）。SVG 里用 `currentColor` 或 `var(--token)`。**唯一例外**：`app/manifest.ts` 的 `theme_color`/`background_color`（Web App Manifest 规范要求字面色值），需加 `/* eslint-disable no-restricted-syntax */` + 注释说明。
- **禁止 import `framer-motion`**，只能用 `motion/react`
- **禁止 `dangerouslySetInnerHTML`**（`react/no-danger` 为 error）。JSON-LD 用 `<script type="application/ld+json">{JSON.stringify(data)}</script>`（React 19 对 inline script 走专用转义，不触发 no-danger）
- `import type` 内联风格：`import { type Foo, bar } from 'x'`
- `@typescript-eslint/no-unused-vars`：`_` 前缀豁免
- `app/**` 与 `components/**` 禁止 `db.exec`

## 3. 内容层（`lib/content`）

```ts
import { getSite, getClaims, getFigures, getDatasets, getReversals, getTimeline, getTeam, getCompliance, getNewsList, getNewsBySlug, getMilestones, getWhitepaper, type MdxDocument, type NewsListOptions } from '@/lib/content';
// 全部是 React.cache 包装的 async 函数
getSite(): Promise<Site>                       // content/site.json
getClaims(): Promise<ClaimsFile>                // content/claims.json（原始文件，页面请用 lib/claims）
getFigures(group?: FigureGroup): Promise<Figure[]>   // group: 'main'|'bench'|'stage2'|'mgd'
getDatasets(): Promise<Dataset[]>
getReversals(): Promise<Reversal[]>
getTimeline(): Promise<TimelineItem[]>
getTeam(): Promise<Team>
getCompliance(): Promise<Compliance>
getNewsList(options?: {lang?, limit?, offset?}): Promise<MdxDocument[]>
getNewsBySlug(slug: string): Promise<MdxDocument | null>
getMilestones(): Promise<MdxDocument[]>
getWhitepaper(lang: Locale): Promise<MdxDocument | null>
```

### `Figure`（`content/figures.json`，共 22 条：main 7 / bench 3 / stage2 10 / mgd 2）
```ts
{ id: string; group: 'main'|'bench'|'stage2'|'mgd';
  title: {zh,en}; caption: {zh,en}; alt: {zh,en};   // alt 是真正的图像描述（很长，可直接用作 aria-label）
  src: string;        // '/figures/<group>/<name>.png'
  pdf?: string;       // '/figures/<group>/<name>.pdf'
  source: {zh,en} | string;   // 现为 {zh,en}，如 'resolve 主论文 图 1' / 'resolve main paper Fig. 1'
  relatedClaims: string[] }   // 可为空：没有对应 claim 的图，图注 n / 统计量留空，不硬凑
```
id 形如 `main-fig01-four-reversals`（**不是** `fig01_four_reversals`）。实际文件名见 `public/figures/manifest.json`。
图注三行（n / 统计量 / 口径）由 `app/(site)/figures/_components/figureMeta.ts` 从 `relatedClaims`（及少量 `N_CLAIM_OVERRIDES`）推导；派生表行数只显示在数据表卡片上，不再冒充 n。

### `Reversal`（`content/reversals.json`，4 条）
```ts
{ id: 'r1'|'r2'|'r3'|'r4'; code: 'P1'|'P2'|'P3'|'P4';
  title: {zh,en}; precondition: {zh,en};
  naiveConclusion: {zh,en};     // 读者会得出的结论
  auditedConclusion: {zh,en};   // 检查前置条件后的结论
  evidence: { label: {zh,en}; value: string; unit: {zh,en}; note?: {zh,en} }[];
  scope: {zh,en};               // 验证范围（诚实标注"全六模型"或"部分检查点"）
  source: string; relatedClaims: string[];
  interactive?: {...} }
```
`evidence[].value` 是**已格式化字符串**（如 `"1–20"`、`"89–100%"`、`"91 种答案 / 众数 34.7%"`），直接渲染即可，**不要再包 `formatClaim`**。

### `Site`（`content/site.json`）
```ts
{ version: '0.1.0'; title: {zh,en}; description: {zh,en};
  project: { name:{zh,en}; nameEn; type; period:{zh,en}; status:{zh,en} };
  lead: { name:'黄宇普'; nameEn:'Koshun Huang'; orcid:'0009-0006-1226-8145'; affiliation:{zh,en} };
  advisors: { name; title; affiliation:{zh,en}; focus:{zh,en} }[];   // 李杨教授、吴艳副教授
  nav: { href: string; label: {zh,en} }[];                            // 12 项
  social: { kind:'github'|'doi'|'orcid'; href: string; label: string }[];
  repos: { name; license; version; href: string|null; doi: string|null; note:{zh,en} }[];  // 4 个（三个论文工程 + 本站源码 CSITP2027-Web）
  license: { code:'MIT'; fonts:'SIL OFL-1.1' };
  updatedAt: '2026-12-15' }   // 内容更新时间；项目状态已加「截至 2026-12-07」时点限定
```

## 4. 数字口径守卫（`lib/claims`）

```ts
import { getClaim, formatClaim, claimContext, expandClaimPlaceholders, listClaims, type ClaimId, type Claim } from '@/lib/claims';
getClaim(id: ClaimId, lang: Locale): Claim
formatClaim(id, lang): string        // "270,324 次"
claimContext(id, lang): string       // 带口径短语的完整句
expandClaimPlaceholders(md: string, lang): string
listClaims(): Claim[]
// Claim: { id; value: number|string; display: string; unit: string; unitLabel:{zh,en}; label:{zh,en}; context:{zh,en}; source: string; forbidden: string[] }
// ClaimId 是 lib/claims/ids.ts 的字面量联合类型（233 条），写错 id 编译期报错
```

**占位符语法**：`{{claim:id}}` → 数字+单位；`{{claim:id|context}}` → 带口径完整句。`content/news/*.mdx`、`content/milestones/*.mdx`、`content/whitepaper/{zh,en}.mdx` 正文**都用了占位符**，渲染路径**必须**调 `expandClaimPlaceholders(body, locale)`，否则露出原始占位符。

**`scripts/check-claims.ts` 会扫描 `app/**` 与 `components/**` 里的裸数字**（270324 / 275218 / 326830 / 351329 / 33177 / 32184 / 9400 / 9600 / 0.8257 / 0.619 等），以及 `content/`、`messages/` 里的禁写模式（arXiv 编号、临床准入、9 类故障、旧测试数等）与 claims 的 `forbidden` 关键词，命中即 **fail build**。数值一律从 props 或 `getClaim(id).value` 来。唯一放行的 arXiv 编号是已核实的外部预印本 `arXiv:2611.04099`（`ms-03` 的竞品引用，NLP / DocRE，非本站论文）。

## 5. i18n（`lib/i18n`）

```ts
// Server Component
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
const locale = await getLocale();               // 读 cookie 'csitp-lang'，默认 'zh'
const t = await getServerDictionary();          // Dictionary（= typeof messages/zh.json）
t['home.hero.title']                            // 扁平 key，共 402 个（zh/en 逐键一致）
// Client Component
import { useI18n } from '@/lib/i18n/provider';  // { locale, t, setLocale }
import { LOCALES, LOCALE_COOKIE, DEFAULT_LOCALE, LOCALE_TAGS, parseLocaleCookie, serializeLocaleCookie, isLocale, type Locale } from '@/lib/i18n/config';
```

`messages/zh.json` 前缀分布：nav 16 / common 47 / a11y 11 / theme 3 / lang 3 / home 38 / research 17 / reversals 15 / figures 19 / datasets 10 / artifacts 14 / verify 19 / pulse 11 / milestones 13 / team 11 / news 9 / guestbook 32 / admin 40 / compliance 14 / footer 8 / error 9 / folio 9 / relation 4 / seal 5 / lightbox 12 / onboarding 12 / filter 1。**必须用 `t['...']`，不要硬编码文案。**

## 6. 组件库（`components/`，90 个文件）

> **没有 barrel**：`components/*/index.ts` 已全部移除，全站一律深导入（`@/components/dossier/DossierCover`）。
> 原因：barrel 会把整包（如 HeroLightbox / PathFinder / CompareFilm）拖进每个路由的 chunk；
> 实测每页因此多 26 KB（dossier）、~10 KB（viz）。新增组件请直接深导入，不要再建 barrel。

### `components/motion`
`MotionProvider`（含 `useMotionBudget()` / `useIsLowPower()` / `MOTION_BUDGET`）、`useCanvasLoop`、`Reveal`、`Stagger`/`StaggerItem`、`CountUp`、`Magnetic`、`Spotlight`、`PageTransition`（reduced-motion 由 `app/globals.css` 的 `data-motion-*` 兜底）

**动效预算**：`MotionProvider` 用 ref 计数（不触发重渲染）限制同时最多 1 Canvas + 1 WebGL。`acquire(kind)` 返回带 `granted` 标记的释放函数，超预算返回 `granted: false` 的 noop，调用方据此降级。缺 Provider 时兜底为"不限制"。

### `components/ui`
`cn` `Button`（variant: primary/secondary/ghost/outline/danger/link；size: sm/md/lg/icon；`asChild`）`Card`/`CardHeader`/`CardTitle`/`CardDescription`/`CardContent`/`CardFooter` `Badge`（default/brand/accent/ok/warn/danger/outline/mono）`Input` `Textarea` `Label` `Dialog`/`DialogRoot`/`DialogTrigger`/`DialogContent`/`DialogTitle`/`DialogDescription`/`DialogClose`/`DialogOverlay` `Tabs`/`TabsList`/`TabsTrigger`/`TabsContent` `TooltipProvider`/`TooltipRoot`/`TooltipTrigger`/`TooltipContent` `Separator` `Skeleton` `Progress`/`ProgressRing` `Switch`/`SwitchRoot`/`SwitchThumb` `Kbd` `CopyButton` `EmptyState` `FilterGroup`（`role=group` + `aria-pressed`，**不是** Tabs）`ScrollHint`（窄屏横滑提示）

注意：`DialogContent` 强制 `title`；`description` 省略时复用 title（保证 `aria-describedby` 恒有指向）。

### `components/layout`
`Container`（size sm/md/lg/xl/full）`Section`（eyebrow/title/description/align/titleAs/index/id）`SiteHeader`（props `{ nav: SiteHeaderNavItem[], githubHref?: string }`）`SiteFooter`（props `{ site: FooterSite, disclaimer }`）`ThemeToggle`（三态 light/dark/system，cookie `csitp-theme` + localStorage `csitp-theme`）`LanguageToggle` `Breadcrumbs`（async server component，默认 `aria-label` 走字典）`SkipLink`（聚焦 `main#main-content`）

### `components/art`
`GridBackdrop` `GlowOrb`（tone brand/accent/ok/warn）`Scanline` `Ruler`（props `{marks: RulerMark[], min, max, cursor?}`，12px 标签）`LogoMark` `readToken`（Canvas 取色，按 `<html>` class 缓存）+ 12 个 glyph（`DenominatorGlyph` `NullModelGlyph` `OperatingPointGlyph` `ContractGlyph` `SegmentGlyph` `QwkGlyph` `BootstrapGlyph` `ReversalGlyph` `CensusGlyph` `SilentFailureGlyph` `ConformalGlyph` `LedgerGlyph`）+ glyph 索引 `components/art/glyphs/index.ts`

### `components/viz`（纯 props，零数据源依赖）
`BarCompare`（data: `{label,value,tone?}[]`）`Waterfall`（steps: `{label,value,delta?,note?,unit?}[]`，`descriptionTemplate` 占位符字符串）`RiskCoverage`（series + riskBudget + highlightCoverage）`DenominatorCensus`（total/uniform/nonUniform）`FlipMatrix`（items + activeIndex + onSelect）`QwkCeiling`（ceilings + range + decimals）`Sparkline`（data: number[]）`ScatterPlot`（series + referenceLines + `xScale` / `xNote` / `quadrant` / `showPointLabels` / `valueLabel` / `yDomain`）`DataTable`（columns + rows + highlightRow + onRowClick + `wrap` 列级换行）`CsvViewer`（file + columns + title，**深导入 + next/dynamic**）`MetricTile`（label/value/unit/note/tone/trend/icon）`formatNumber` `interpolateAt` `TONE_VAR`（`type VizTone`）

约定：图表用 `viewBox + w-full h-auto` 自适应（零 JS）；除 `Sparkline`（空数据返回 `null`）外空数据渲染 `EmptyState`。

### `components/sections`
`ReversalCard`（code/title/naive/audited/scope/evidence/tone/index/labels）`PreconditionGrid`（items/onSelect）`FigureCard`（src/alt/title/caption/source/pdfHref/dataHref/metrics/onOpen/blurDataURL）`GuestbookCard`（id/name/affiliation/message/createdAt/reactions/onReact/isRead）

### `components/dossier`（卷宗骨架与首屏交互）
`AmbientStage` `CompareFilm` `DossierCover`（`titleTakenByFirstSection?` / `compact?`）`FilmStrip` `FolioLayout` `HeroLightbox`（程序绘制胸腔示意图，可调窗/十字游标）`IndexCard`（`volumeLabel?`）`Marginalia` `MarginalNote` `NegativePlate` `Onboarding`（`OPEN_ONBOARDING_EVENT`）`OnboardingTrigger` `PathFinder` `ScrollRuler` `SealRail`（卷脊 + 12 格移动底栏 + 全站地图 Dialog）`Stamp` `Trace` `VernierSlider`

### `components/markdown` / `components/media`
`MarkdownTable`（GFM 表格外壳：可聚焦横滑容器 + 窄屏提示）；`ThemedImage`（按 `<html class="dark">` 在亮/暗两版图之间切换）+ `darkFigureSrc()`。

**依赖**：`SiteHeader` / `LanguageToggle` / `GuestbookCard` 依赖 `I18nProvider`（`useI18n`）；`GuestbookCard` 固定按 `Asia/Shanghai` 格式化以避免 hydration mismatch。

## 7. 数据层（`lib/server`，已完成，勿改）

```ts
// lib/shared
import { ok, err, ERROR_STATUS, type Result, type ErrorCode } from '@/lib/shared/result';
import { ... } from '@/lib/shared/constants';   // SESSION_COOKIE='csitp_session'、限流参数、枚举
import { ... } from '@/lib/shared/types';
// lib/server
import { getDb, closeDb } from '@/lib/server/db';
import { createDatabase, resolveDatabasePath } from '@/lib/server/db-core';
import { runMigrations, getPendingMigrations } from '@/lib/server/migrations';
import { createSessionToken, verifySessionToken, authorizeAdminToken, isSessionConfigured, SESSION_COOKIE, SESSION_MAX_AGE } from '@/lib/server/session';
import { hashPassword, verifyPassword, getAdminPasswordHash, requireAdmin } from '@/lib/server/auth';
import { checkRateLimit, resetRateLimit } from '@/lib/server/rate-limit';
import { getClientIp, hashIp, getRequestMeta } from '@/lib/server/request';   // getRequestMeta → {ip, ipHash, country, region, device, referrer}
import { backupDatabase, pruneBackups, resolveBackupDir } from '@/lib/server/backup-core';
// repositories（全部函数末尾带可选 database 参数，默认 getDb()）
import { listContents, getContentBySlug, getContentById, upsertContent, setContentStatus, listRevisions, restoreRevision, listMedia, addMedia } from '@/lib/server/repositories/content';
import { createGuestbookEntry, listGuestbook, moderateGuestbook, markGuestbookRead, deleteGuestbook, getReactionSummary, toggleReaction } from '@/lib/server/repositories/guestbook';
import { recordEvent, getOverview, getContentHeat, getRecentEvents, pruneOldEvents, exportCsv } from '@/lib/server/repositories/analytics';
import { touchPresence, countActive, listActive, removePresence, clearStale } from '@/lib/server/repositories/presence';
import { writeAuditLog, listAuditLog } from '@/lib/server/repositories/audit';
// services
import { publishContent, saveDraft, archiveContent, restoreContentVersion } from '@/lib/server/services/content-service';
import { submitEntry } from '@/lib/server/services/guestbook-service';
import { toggle } from '@/lib/server/services/reaction-service';
import { track } from '@/lib/server/services/analytics-service';
import { login, logout } from '@/lib/server/services/auth-service';
```

`listGuestbook` 返回 `{items, total}`，条目含 `reactionCount`。
埋点路径白名单：`/`（仅根路径）、`/research`、`/reversals`、`/figures`、`/artifacts`、`/verify`、`/pulse`、`/milestones`、`/team`、`/news`、`/guestbook`、`/compliance`（整段前缀匹配）。
`touchPresence` 有可选 `now` 参数供测试确定性使用。

> **后台数据源**：`/admin/content` 的发布/归档/版本回溯只写 SQLite 的 `contents` / `content_revisions`；前台页面一律由 `content/*.json` + MDX 驱动，**两者没有桥接**——后台操作不会出现在前台，重新构建也不会（后台页面已如实说明）。

## 8. 数据库（`db/migrations/0001-0003.sql`，已完成）

表：`contents`（UNIQUE(kind,slug,lang)）`content_revisions` `media` `guestbook` `reactions`（UNIQUE(target_type,target_id,emoji,ip_hash)）`events` `daily_stats` `presence` `audit_log` `schema_migrations`。
WAL 模式；IP 一律 `sha256(ip + IP_SALT)` 不落明文。

## 9. 素材（`public/`，已落地 145 个文件）

- `public/figures/{main,bench,stage2,mgd}/`：`<name>.png` + `<name>.pdf` + `<name>.thumb.png`（宽 480）
- `public/figures/manifest.json`：`{id, group, src, thumb, pdf, width, height, bytes, sha256}`，**sha256 是源文件哈希**
- `public/data/csv/*.csv`（16 个）+ `public/data/manifest.json`
- `public/data/{images,gland_masks,eyelid_masks}/`：6 例 MGD 影像三层 + `.thumb.*`；**`public/data/manifest.json` 里影像的 sha256 记录的是落地文件哈希（JPG 被重编码过），与源文件哈希不同** —— UI 上必须说明这个区别
- `public/papers/resolve_v9.pdf` `benchmark_v3.pdf` `mgd_v3_zh.pdf`
- 图标：`app/icon.svg`（朱砂印 + 靶心 + 十字游标），`app/manifest.ts` 的 `icons` 指向 `/icon.svg`；**没有** PNG 图标（`public/icons/` 不存在）

## 10. 脚本与命令

```powershell
pnpm typecheck        # next typegen && tsc --noEmit
pnpm lint             # eslint --max-warnings 0
pnpm test:components  # vitest run（40 个组件测试 / 13 个文件）
pnpm test:server      # node --test tests/（63 个测试）
pnpm check:boot       # 启动链 / 全局样式守卫
pnpm check:claims     # 裸数字 + 禁写模式 + claims forbidden 扫描，fail build
pnpm check:content    # content zod 校验 + 素材存在性
pnpm check:actions    # 'use server' 文件导出约束（只许 async 函数与类型）
pnpm check:fonts      # 字体子集与文案漂移
pnpm assets:check     # 素材 sha256 复核
pnpm db:migrate / db:backup / db:restore / db:prune
pnpm build / pnpm start / pnpm dev
pnpm verify      # typecheck && lint && test:components && test:server && check:boot && check:content && check:claims && check:actions && check:fonts && assets:check（十项）
```

## 11. 口径红线（`01_申报书事实核验表.md` 第 415–460 行）

- 三篇论文**无 DOI、无 arXiv 编号、尚未投稿、0 篇已发表/已录用**。唯一安全表述："未发表手稿、尚未投稿、尚无平台编号"；只有取得平台回执或编号之后，才可以写"已提交、审核中"。`content/` 里唯一允许出现的 arXiv 编号是外部竞品 `arXiv:2611.04099`（`ms-03`，NLP / DocRE，非医学影像）；`check-claims` 仅放行这一条
- 指导教师**李杨教授、吴艳副教授**，绝不写"魏小琴"
- 6 人团队全为医学影像（4）+ 临床医学（2），不得声称有计算机/统计专业成员
- 软著 0 项、专利 0 项、竞赛 0 项
- 唯一可引用 DOI 是**软件工件** Zenodo：`10.5281/zenodo.24483387`（version）/ `10.5281/zenodo.24483386`（concept）
- `xianeryijian.icu` 2026-11-30 实测连续 502，不得声称"平台已上线"
- 调用数口径严格分列：270,324（六模型主矩阵交付 cell）/ 275,218（benchmark 篇 harness）/ 275,618（含第七模型）/ 284,695（41 阶段普查）/ 326,830（全臂唯一 cell）/ 351,329（已知请求下界）/ 32,184（跨模态本地臂）/ 9,400（中继臂）/ 9,600（几何 sweep）/ 33,277（MGD 扰动试验）。**禁止混用**
- "10 类故障注入"（不是 9 类）；"4 个非均匀，其中一个含 1,522 个重复键"（不是"4+1"）；"512: 0.625 vs 0.293；2,048: 0.248 vs 0.443"（不是 1024）；"100 epoch、单卡 32 GB，40 次合计 32.7 小时"（不是 9 小时 / 8 GB）
- **阴性结果必须展示**：选择性信任框架未通过验证（5% 风险预算覆盖率最高 9.3%）；MGD 预注册 C1 FAIL / C2 PASS / C3 FAIL，"H0 不被拒绝"；架构比较只写"未检测到显著增益"（SegResNet +0.0056，p = 1.00；AttentionUNet +0.0168，p = 0.432），不得写"没有差异"或"QWK 全面提升"
- 反转验证范围："两项全六模型验证，两项部分检查点验证"（不得声称四项全部复制）
- 不得写"临床准入已具备/已验证"，要写"临床转化**前**的评测可信性门槛（不涉及准入与临床结局）"
- 不得写"三篇论文已预注册"，要写"MGD 篇做了判据层面预注册；主论文为非预注册的描述性分析"
- Meiboscore 是"数据集自带的 6 轮专家分级参考标准"
- 伦理："前期为公开去标识数据、无需伦理审批；回顾性影像将按流程申请"
- 硬件只写"64 GB DDR5-6000；RTX 4080 SUPER 32 GB（32760 MiB）；Core Ultra 7 270K Plus"
- 目标刊是"拟投目标刊（计划）"
- 软著不在《管理办法》第十六条结题条件内，**不能单独结题**
