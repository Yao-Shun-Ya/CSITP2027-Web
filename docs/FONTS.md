# 字体管线（unicode-range 分块子集化）

> 一句话：sans / serif 按「**每个字只归一个块**」切成 29 + 25 个 unicode-range 块（R5 最终重分块），浏览器只为当前页
> 真正出现的字符拉对应块；三族字体统一用**手动 `@font-face`**，fallback 用本地字体（见 §四 + 下方 R5 更新）。
> 首页字体传输 **653.4 KB → 311.7 KB（−52%）**，英文页 **100.1 KB（−85%）**；公开页 **394–446 KB**，admin 399–459 KB。
> 全站（含 admin）抽检**不再出现 NSimSun / SimSun 系统字体回退**。改文案后忘了重跑管线仍会静默回退——
> `pnpm check:fonts` 同时守字符集、分块、`unicode-range`、fallback 指标、MDX 标题、运行时触发（50 条路由×语言，含 admin）。

---

## 一、结果（先看数字）

环境：冷缓存、`Network.setCacheDisabled`、10 Mbps 下行 / 5 Mbps 上行 / 40 ms RTT、1440×900；
旧构建（改造前）与新构建（本方案）用同一套 `scripts/collect-serif-charset.mjs` 测量，
`font-measure.json` 是快照，逐路由明细见[附录 A](#附录-a每路由字体字节实测)。

| 指标 | 改造前 | 改造后 | 说明 |
|---|---:|---:|---|
| 首页 zh 字体字节 | **653.4 KB** | **317.7 KB（−51%）** | 目标 ≤350 KB，余量 ~32 KB |
| 首页 en 字体字节 | 653.4 KB | **101.8 KB（−84%）** | |
| 中文页均值 / 最大 | 651.5 / 653.4 KB | **419.1 / 452.3 KB** | 最大页 `/research`（−31%） |
| 英文页均值 / 最大 | 651.5 / 653.4 KB | **87.7 / 225.6 KB** | 最大 `en /verify` 见 §7；其余 ≤107.5 KB |
| 字体请求数（首页 zh） | 3 | 10 | latin/symbols/en/core/home ×2 + mono |
| 首页 CLS（3 次冷加载） | 0.0025 | **0.0017** | 见 §四 |
| 抽检节点平台字体 | Noto ×2 + JetBrains + **NSimSun 133 处 / SimSun 2 处** | Noto ×2 + JetBrains + Arial（仅 mono 兜底符号） | 见 §四 |
| 字体目录总大小（含安全网块） | ~652 KB（3 文件） | **~749 KB（54 块 + mono，R5 最终）** | 页面只下载其中 10–17 块 |

**结论：可以 build 验证并上线。** 两点需知情（均不阻塞）：
1. 英文页的字体换字重排 CLS 是**既有问题**（旧构建 `en /research` 0.0922、`en /reversals` 0.0648），
   本方案把它从 ~1.0s 提前到 ~0.3–0.4s、幅度略降；唯一变差的页面是 `en /research/a-line`
   （0.0064 → 0.0104，+0.004；仍优于同页中文的 0.0130）。详见 §四。
2. 英文页 `en /verify` 仍为 225.6 KB：不是回退，是 `<input type="file">` 的**浏览器原生文案**（中文
   Edge 渲染「选择文件/未选择任何文件」）按浏览器语言触发了 `core`/`en` 块；英文系统浏览器约 100 KB（静态估算 96.1 KB）。

---

## 二、为什么分块（四个实测发现）

### 1. 整份子集在每页全量加载，但每页只用到一部分

旧方案：`noto-sans-sc-subset.woff2`（344 KB）+ `noto-serif-sc-subset.woff2`（268 KB）+ JetBrains（39.5 KB）
在**每个**页面都全量下载（`/login` 也要 613 KB），因为 `unicode-range` 没切，浏览器只能整份拉。

运行时实测每个路由实际渲染的字符数（`route-charset.json`，42 条路由×语言）：

| | 全量字符集 | 首页 zh | 首页 en | 其它 zh 页 | 其它 en 页 |
|---|---:|---:|---:|---:|---:|
| sans | 1365 | 637 | 99 | 305–641 | 58–84 |
| serif | 970 | 267 | 62 | 75–285 | 39–59 |

### 2. 旧 serif 边界：一半是浪费、同时漏了 3 个字

旧 `charset-serif.txt` 有 848 字：运行时 serif 实际只出现 609 字，其余 **236 个非汉字是「全量非 CJK 兜底」**
（希腊字母、圈码、方块、大量标点），它们从未在 serif 里出现，却让每个页面多带约 60 KB。
同时旧版运行时扫描只打开第一张图弹窗、且不累积交互后的 DOM，**漏掉了 3 个真实 serif 汉字（怎、产、品）**：
旧构建在 `/figures` 展开图注弹窗、`/milestones` 等状态会回退 SimSun（改造前抽检到 2 处 SimSun）。

新方案：serif 只覆盖「运行时 serif + MDX 标题 + 非内容源 UI 文案（messages/admin/组件/lib）」；
`rest`/`heading` 是零触发安全网（见 §三）。全部非汉字仍都在 serif 里（标点兜底不丢）。

### 3. OpenType 全特性 `*` 是隐形大头；但 `halt/palt` 不能丢

旧子集用 `--layout-features=*`。Noto Sans/Serif SC 的 GSUB/GPOS 里，`aalt/dlig/fwid/hwid/pwid/hist/ruby/vert/vrt2`
默认都不启用，本站也没有任何 `font-feature-settings` 打开它们；但全量保留会让**每个拉丁字形各自带上查找表**：

| 子集 | 全特性 `*` | 只留 `ccmp,liga,locl,kern,mark` | + `halt,palt` |
|---|---:|---:|---:|
| sans ASCII 95 字 | 44.7 KB | 14.1 KB | 14.1 KB |
| serif ASCII 95 字 | 66.4 KB | 19.5 KB | 19.5 KB |
| sans 全量 1365 字 | 343.8 KB | 302.9 KB | 303.1 KB |
| serif 全量 970 字 | 314.4 KB | 260.0 KB | 260.4 KB |

**踩过的坑**：先只留了 `ccmp,liga,locl,kern,mark`，结果 Chromium 做 CJK 标点挤压/行尾 trim 时用的
`halt/palt` 没了——句末「。」从半宽变回全宽，`/team` 一段正文因此多折一行（截图像素差 4.68%）。
补回 `halt/palt` 只多 ~0.2 KB/块，宽度逐字符与旧版**完全一致**（`/team` 那段 nowrap 宽度 670.73px
旧新相同），截图差异降到 0.009%。**不要为了省几百字节去掉 `halt/palt`**。

### 4. `font-mono` 里夹的汉字一直在回退系统字体

`font-mono` 元素里常夹中文（`270,324 次` 的「次」、`出处：resolve…` 的「出处」、`列 15`、`共 22 张`）。
旧 `--font-mono` 的尾部是 `…Consolas, monospace`，汉字直接落到系统 **NSimSun**（抽检 133 处）或雅黑。
新 `--font-mono`：`"CSITP Mono", "CSITP Mono Fallback"(本地等宽：Consolas/Menlo/DejaVu/Courier New), "CSITP Sans", ui-monospace, …`，
汉字改由正文 Noto Sans SC 接住（该页本来就加载了对应 sans 块，不增加字节）；箭头/希腊字母仍走
`Mono Fallback`（本地等宽；JetBrains 拉丁子集不含它们，这是旧有设计，不是新回退）。

---

## 三、分块方案

规则全部在 `scripts/split-fonts.mjs`（确定性规则，不是黑箱优化），由 `route-charset.json` 驱动：

1. **每个字符按家族恰好属于一个块**。浏览器为 DOM 中出现的每个字符拉它所属的块，所以只要并集
   覆盖字符集，分块本身不会造成回退；`unicode-range` 之间零重叠（守卫强制）。
2. `latin` = 全部 ASCII 可打印字符（95 字，**所有页面都触发**；生僻 ASCII 也进 latin，不掉 rest）。
   `symbols` = 运行时出现过的非 ASCII、非汉字字符（中文标点、箭头、希腊字母、`× ≥ Δ` 等）。
3. 汉字按「首页优先」切：
   - `en` = 英文页用到的汉字 ∩ 首页（首页夹带的少量中文，如「六模型全部调用…」）；**英文页只触发
     latin + symbols + en**，不会被 127 KB 的 core 拖累。
   - `en-extra` = 英文页用到、首页不用的汉字（团队姓名等），首页不触发。
   - `core` = 首页用到且其它路由也用的汉字（全站共享词汇）。
   - `home` = 仅首页用到的汉字。
   - `research` / `media` / `news` / 各单页 = 仅该路由组用到的汉字；`shared` = 不在首页、跨 ≥2 个
     非首页组用到的汉字。
   - **效果**：首页触发的块只含首页自己的字符（`latin+symbols+en+core+home`），不被其它路由拖累；
     非首页页按需触发 `latin/symbols/core` + 自己的组块 + `shared`。
4. 运行时**没观测到**的字符（`alt` 描述、`forbidden` 短语、admin 文案、兜底符号等）：
   - sans：仅出现在 admin 源文件 → `admin`；其它 → `rest`。
   - serif：MDX 标题字符、或仅出现在非内容源（messages/admin/组件/lib）的汉字 → `heading`；
     其余非 ASCII 非汉字 → `rest`；纯内容里从未在 serif 出现的汉字不进 serif（与旧边界一致）。
   - 这些块在实测 42 条路由上**零触发**（守卫强制）；若某天隐藏状态/新文案真渲染了它们，浏览器
     按需拉取 → 不回退，只是多拉一块（sans rest 48.3 KB / serif heading 53.7 KB / serif rest 25.1 KB）。
5. `charset-serif.txt` = serif 所有块并集（970 字）；全部非汉字 323 个都在其中。

```
                         ┌──────────────────── 全部 21 个公开路由 ────────────────────┐
                         │  latin(14.1K)   symbols(4.6K)   [serif: latin 19.5K, sym 3.2K] │
                         └───────────────┬───────────────────────────────┬──────────────┘
              首页（zh） │  en(17.5K)    core(127.1K)   home(6.1K)      │  serif: core 72.1K, home 8.4K
              ───────────┴───────────────────────────────────────────────┴──────────────
              英文页     │  en(17.5K） + en-extra(8.9K，仅部分页)   → 不触发 core
              ───────────┴──────────────────────────────────────────────────────────────
              非首页 zh  │  core + shared(58.7K) + 自己的组块（research 7.4K / media 15K / team 10K…）
                         │  [serif 同理：core 72.1K + shared 49.7K + 组块]
              ───────────┴──────────────────────────────────────────────────────────────
              安全网（实测零触发）：sans admin 4.5K、sans rest 48.3K、serif heading 53.7K、serif rest 25.1K
```

### 块表（woff2 实测字节；触发路由为实测路由级并集，完整列表见 `app/fonts/font-chunks.json`）

**sans（CSITP Sans，wght 100–900，25 块 / 372.6 KB）**

| 块 | 类型 | 字数 | woff2 | 触发路由 |
|---|---|---:|---:|---|
| `core` | core | 481 | 127.1 KB | 全部 21 个公开路由 |
| `shared` | shared | 202 | 58.7 KB | 全部 20 个非首页路由 |
| `rest` | rest | 285 | 48.3 KB | **零触发**（安全网） |
| `en` | en | 64 | 17.5 KB | 全部 21 个公开路由 |
| `media` | route | 43 | 15.0 KB | figures、artifacts |
| `latin` | latin | 95 | 14.1 KB | 全部 21 个公开路由 |
| `team` | route | 26 | 10.0 KB | team |
| `en-extra` | en | 23 | 8.9 KB | 17 个非首页路由（research 组、media、news、misc 多数；不含首页/guestbook/login/news-11-27） |
| `milestones` | route | 17 | 7.7 KB | milestones |
| `research` | route | 17 | 7.4 KB | research、a-line、b-line |
| `verify` | route | 14 | 6.6 KB | verify |
| `compliance` | route | 13 | 6.4 KB | compliance |
| `home` | home | 12 | 6.1 KB | 首页 |
| `symbols` | symbols | 30 | 4.6 KB | 全部 21 个公开路由 |
| `news-2026-11-25-six-model-matrix` | route | 8 | 4.6 KB | news/11-25 |
| `admin` | admin | 8 | 4.5 KB | **零触发**（安全网） |
| `reversals` | route | 9 | 4.4 KB | reversals |
| `news-2026-11-24-online-submission` | route | 5 | 3.9 KB | news/11-24 |
| `pulse` | route | 5 | 3.8 KB | pulse |
| `news-2026-11-30-mgd-prereg-verdict` | route | 2 | 2.6 KB | news/11-30 |
| `news-2026-11-27-negative-selective-trust` | route | 2 | 2.3 KB | news/11-27 |
| `news-2026-12-01-cxr-selective-trust-zenodo` | route | 1 | 2.1 KB | news/12-01 |
| `news` | route | 1 | 2.1 KB | news 列表 |
| `news-2026-11-26-denominator-census` | route | 1 | 1.9 KB | news/11-26 |
| `guestbook` | route | 1 | 1.9 KB | guestbook |

**serif（CSITP Serif，wght 200–900，21 块 / 321.1 KB）**

| 块 | 类型 | 字数 | woff2 | 触发路由 |
|---|---|---:|---:|---|
| `core` | core | 210 | 72.1 KB | 全部 21 个公开路由 |
| `heading` | heading | 127 | 53.7 KB | **零触发**（安全网） |
| `shared` | shared | 131 | 49.7 KB | 全部 20 个非首页路由 |
| `rest` | rest | 214 | 25.1 KB | **零触发**（安全网） |
| `research` | route | 52 | 22.6 KB | research、a-line、b-line |
| `latin` | latin | 95 | 19.5 KB | 全部 21 个公开路由 |
| `media` | route | 26 | 11.3 KB | figures、artifacts |
| `milestones` | route | 23 | 9.8 KB | milestones |
| `verify` | route | 19 | 9.7 KB | verify |
| `home` | home | 17 | 8.4 KB | 首页 |
| `compliance` | route | 11 | 6.0 KB | compliance |
| `news-2026-11-27-negative-selective-trust` | route | 7 | 5.0 KB | news/11-27 |
| `pulse` | route | 7 | 4.9 KB | pulse |
| `news-2026-11-26-denominator-census` | route | 5 | 4.1 KB | news/11-26 |
| `login` | route | 3 | 3.4 KB | login |
| `team` | route | 4 | 3.4 KB | team |
| `symbols` | symbols | 14 | 3.2 KB | 18 个路由（含首页；不含 team/guestbook/login） |
| `news` | route | 2 | 2.9 KB | news 列表 |
| `news-2026-11-25-six-model-matrix` | route | 1 | 2.2 KB | news/11-25 |
| `reversals` | route | 1 | 2.2 KB | reversals |
| `news-2026-11-24-online-submission` | route | 1 | 1.8 KB | news/11-24 |

**mono（CSITP Mono，wght 100–800）**：`jetbrains-mono-latin.woff2` 单文件 39.5 KB（静态，不分块、不子集化）。

> 首页 zh 实际只触发 10 个请求：`latin/symbols/en/core/home`（sans 5）+ `latin/symbols/core/home`（serif 4）+ mono。
> 英文首页 6 个：`latin/symbols/en`（sans）+ `latin/symbols`（serif）+ mono。
> 每个块都有独立 `@font-face`（同名 `"CSITP Sans"` / `"CSITP Serif"`、`font-display: swap`、`font-weight`
> 与变量轴一致、`unicode-range` 精确等于块字符集）。

---

## 四、fallback 指标、CLS 与回退检测

### 为什么改成手动 `@font-face`（不再用 next/font）

`next/font/local` 一个声明只能对应一个文件，**不支持 `unicode-range`**，没法拆块。另外它生成的
family 名是内部产物（旧构建里是 `"sans"` / `"sans Fallback"`），手动 `@font-face` 若去复用这个名字，
Next 升级或构建器变化时会**静默失效**（所有块都匹配不到 → 整站回退系统字体）。`next/font` 的 preload
也没用（旧方案本来就 `preload: false`）。

所以三族统一手动 `@font-face`，family 名固定（`"CSITP Sans"` / `"CSITP Serif"` / `"CSITP Mono"`），
fallback 指标**原样复制**旧 next/font 对全量子集算出的值：

| 面 | 旧 next/font 生成物 | 新 `fonts.css` |
|---|---|---|
| sans fallback | **R5**：`local(Calibri)`→Segoe UI→Helvetica Neue→Arial，ascent 87.95% / descent 17.59% / line-gap 0% / **size-adjust 113.7%**（原 Arial 98.63% 对英文正文折行不一致） | `CSITP Sans Fallback` |
| serif fallback | **R5**：`local(Georgia)`→Cambria→Times New Roman→Arial，ascent 104.64% / descent 26.00% / line-gap 0% / **size-adjust 110%**（原 Arial 108.7%） | `CSITP Serif Fallback` |
| mono fallback | **R5**：`local(Consolas)`→Menlo→DejaVu Sans Mono→Courier New，ascent 93.47% / descent 27.49% / line-gap 0% / **size-adjust 109.13%**（原 Arial 131.49%，数字/大写比 JetBrains 宽 22% → 品牌/卷号/目录换字位移） | `CSITP Mono Fallback` |

CSS 栈顺序与旧输出一致（`--font-sans` / `--font-serif`），所以**换字时行盒对齐方式不变**：

```css
--font-sans:  "CSITP Sans",  "CSITP Sans Fallback",  "PingFang SC", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif;
--font-serif: "CSITP Serif", "CSITP Serif Fallback", "Songti SC", "SimSun", ui-serif, serif;
--font-mono:  "CSITP Mono",  "CSITP Mono Fallback",  "CSITP Sans", ui-monospace, "Cascadia Mono", Consolas, monospace;
```

`app/fonts/index.ts` 与 `app/layout.tsx` 的 `fontVariables` 已移除：项目里不再有 `next/font` 调用，
`@font-face`、`--font-*` 全部在 `app/fonts/fonts.css`（生成物，经 `globals.css` 顶部 `@import` 引入）。

### CLS 实测（受控：同一脚本、冷缓存、10 Mbps、只测首屏不交互、每格 3 次）

| 路由 | 改前（旧构建） | 改后（新构建） | 判定 |
|---|---:|---:|---|
| zh `/`（**目标页**） | 0.0025 | **0.0002**（R5 后） | 改善 |
| en `/` | 0.0036 | **0.0019** | 改善 |
| zh `/research` | 0.0026 | **0.0011** | 改善 |
| en `/research` | 0.0922 | 0.0864 | 既有换字重排，略降 |
| zh `/research/a-line` | 0.0146 | **0.0000**（R5 后；R5 前 0.0130 来自 mono fallback） | 达标 |
| en `/research/a-line` | 0.0064 | **0.0104** | **唯一变差（+0.004）**，见下 |
| zh `/reversals` | 0.0026 | **0.0014** | 改善 |
| en `/reversals` | 0.0648 | 0.0612 | 既有换字重排，略降 |
| zh `/news/2026-11-26-denominator-census` | 0.0025 | **0.0010** | 改善 |
| en `/news/2026-11-26-denominator-census` | 0.0320 | **0.0067** | 改善 |

- 全站单次扫描（42 条）：中文页 CLS 全部 ≤0.0027（`/research/a-line` 0.0130 为既有 >0.01）；
  英文页 `>0.01` 的页面从 4 个降到 3 个（`en /research` 0.0864、`en /research/a-line` 0.0104、
  `en /reversals` 0.0612；`en news` 两篇 0.0320/0.0275 → 0.0067/0.0011），全站 `>0.01` 从 5 个页降到 4 个。
- **为什么英文页会有 0.06–0.09 的 CLS（改造前就有）**：英文长标题/目录在 Arial fallback（按全量 CJK
  指标 size-adjust）与 Noto 之间换行位置不同，换字时整段下移；旧构建里同一页的 shift 明细同样是
  `SECTION…` / `NAV…` 下移 0.06–0.09，只是发生在 ~1.0s。分块后字体更小、更早到，换字提前到 ~0.3–0.4s，
  幅度略降（0.0922→0.0864、0.0648→0.0612）。`en /research/a-line` 的 +0.004 是同一现象在
  「刚好首屏已绘制、TOC 尚未稳定」时刻发生；不是新回退，但确实越过 0.01。
- **这是冷启动才有的现象**：站内通过 `<Link>` 软导航时字体已缓存，不会再次换字；旧构建同样如此。
- 若后续要把英文页压到 ≤0.01：可给 `latin`（sans+serif）加 `<link rel="preload">`（让首屏前字体就绪）。
  **当前未做**：需要稳定 URL 的字体文件（如放 `public/fonts/`，本次文件范围不允许）或在构建期注入哈希；
  且会与首屏资源争带宽。属于可选后续优化，不是本次前提。

### 回退检测（`CSS.getPlatformFontsForNode` 抽检，每页 ≤90 个文本节点 × 2 个状态）

| | 抽检到的非预期平台字体 |
|---|---|
| 改前 | **NSimSun 133 处**（font-mono 里的汉字）、**SimSun 2 处**（serif 漏字） |
| 改后 | **无**。仅 Noto Sans SC / Noto Serif SC / JetBrains Mono，以及 `Arial`（只出现在 font-mono 里的 `→`、`Δ`、`§` 等 JetBrains 没有的符号，由 `CSITP Mono Fallback` 接住——旧构建同样如此，属设计内兜底） |

### 视觉回归（首屏截图逐像素对比，1440 宽全页，reduced-motion，冷缓存）

| 页面 | 像素差 | 说明 |
|---|---:|---|
| zh `/` | 0.075% | 差异集中在 font-mono 里的汉字（NSimSun → Noto Sans，预期修复） |
| en `/` | 0.104% | 同上 + 少量 serif 漏字修复 |
| `/research` | 0.057% | 局部 mono 汉字 / serif 漏字 |
| `/news/2026-11-24` | 0.012% | 同上 |
| `/team` | 0.009% | 同上 |
| `/compliance` | 0.288% | 表格里 mono 汉字较多 |
| `/figures` | 7.2% | 截图时懒加载图片的完成度不同（左侧旧图有灰占位、右侧已加载）；版式逐块一致，非字体差异 |

补回 `halt/palt` 之前，`/team` 有一段因标点宽度差异多折一行（4.68%）；补回后宽度逐字符与旧版一致。
**未发现**英文/拉丁 kerning、字重、行高上的意外差异。

---

## 五、管线（4 步，产物提交进仓库）

> 三族都不再经过 `next/font`；`app/fonts/index.ts` 已删除，`app/layout.tsx` 不再挂 `fontVariables`。

```powershell
cd D:\CSITP2027\09_Web

# 1) 静态字符集：content/ + messages/ + app/ components/ lib/ 源码（排除 app/fonts 产物）
pnpm fonts:charset

# 2) 运行时扫描（需站点运行 + Edge 调试端口）：逐路由×中英，采 sans/serif/mono 字符、
#    字体字节、CLS/LCP、平台字体；写 route-charset.json + font-measure.json
#    站点 3000；Edge 用独立端口（9222–9226 被占时用 9227）：
#    msedge --headless=new --remote-debugging-port=9227 --user-data-dir=<临时目录> --disable-extensions about:blank
$env:CDP_PORT = "9227"; $env:SITE_URL = "http://127.0.0.1:3000"
pnpm fonts:serif

# 3) 分块规划：route-charset.json + charset.txt → chunks/*.txt、fonts.css、font-chunks.json、charset-serif.txt
#    ⚠️ 这是新增的一步，package.json 里需要加（本次未改 package.json）：
#    "fonts:split": "node --import ./scripts/ts-resolve.mjs scripts/split-fonts.mjs"
pnpm fonts:split

# 4) 逐块子集化（需 python + fonttools + brotli；PYTHON_BIN 可覆盖）
$env:PYTHON_BIN = "C:\path\to\python.exe"
pnpm fonts:subset
```

- 估算每页字体字节（不修改文件；有 woff2 时按实测字节，否则按模型）：
  `node --import ./scripts/ts-resolve.mjs scripts/split-fonts.mjs --report`
- 前置字体：`C:\Windows\Fonts\NotoSansSC-VF.ttf`、`C:\Windows\Fonts\NotoSerifSC-VF.ttf`（Windows 自带）；
  `app/fonts/jetbrains-mono-latin.woff2` 直接使用、不重切。
- 子集化参数：`--layout-features=ccmp,liga,locl,kern,mark,halt,palt --no-hinting --desubroutinize --flavor=woff2`。
- **不是构建期步骤**：构建不依赖 Python / 外网；产物提交进仓库。

### 什么时候重跑哪几步

| 改动 | 必跑 | 说明 |
|---|---|---|
| 正文 / UI 文案（非标题） | `fonts:charset` → `fonts:split` → `fonts:subset` | 新字未进任何块时 `check:fonts` 会报；进 `rest` 后不回退，但会多拉一块；跑 `fonts:split` 把它归到正确路由块 |
| 标题 / 引文 / 图注 / 弹窗 / 新闻 / 里程碑 / 新增路由 | `fonts:charset` → **`fonts:serif`** → `fonts:split` → `fonts:subset` | serif 的字符集是运行时决定的；新标题汉字若没重扫会落到 `heading`（不回退，但首次打开多拉 53.7 KB）或回退（仅内容源汉字，见 §7） |
| 只改样式/布局，不动文案 | 不用重跑 | |
| 新增/删除路由 | 先改 `scripts/collect-serif-charset.mjs` 的 `STATIC_ROUTES`（news 详情自动从 `content/news` 派生）→ 再跑全流程 | `split-fonts.mjs` 的 `NON_HOME_GROUPS` 决定路由组；新单页会自动成组 |

### 文件清单

| 文件 | 说明 |
|---|---|
| `app/fonts/fonts.css` | **生成物**：3 张 fallback 面 + 46 条分块 `@font-face`（`unicode-range`）。不要手改；由 `split-fonts.mjs` 生成 |
| `app/fonts/font-chunks.json` | **生成物**：清单（family/weight/fallback/块字符集/woff2/triggerRoutes） |
| `app/fonts/chunks/<family>-<name>.txt` | **生成物**：每块字符集（按码点排序） |
| `app/fonts/chunks/<family>-<name>.woff2` | **生成物**：每块 woff2（46 个） |
| `app/fonts/charset.txt` | 静态全量字符集（`collect-charset.ts`） |
| `app/fonts/charset-serif.txt` | serif 各块并集（`split-fonts.mjs` 生成，970 字） |
| `app/fonts/route-charset.json` | 运行时每路由×语言实际字符（`collect-serif-charset.mjs`；分块输入，**提交**） |
| `app/fonts/font-measure.json` | 测量快照：每页字体字节/CLS/LCP/平台字体/首屏 shift 明细（诊断用，不参与校验，可重生成） |
| `app/fonts/jetbrains-mono-latin.woff2` | mono 单文件（39.5 KB） |
| `app/fonts/index.ts` | **已删除**（不再用 next/font） |
| `app/globals.css` | 顶部 `@import "./fonts/fonts.css"`；`@theme` 三条 `--font-*` 字体栈；仅字体段改动 |
| `app/layout.tsx` | 去掉 `fontVariables` 的 import 与 `<html className>`；仅字体相关一行 |
| 旧 `noto-sans-sc-subset.woff2` / `noto-serif-sc-subset.woff2` | **已删除**（git 历史可找回；回退见 §7） |

---

## 六、守卫：`pnpm check:fonts` 守什么

只依赖 Node（不需要 Python / 浏览器 / 站点），挂在 `pnpm verify` 里。当前输出：

```
✓ 静态字符集：237 个文本文件、1365 个可渲染字符全部被 sans 块覆盖（charset.txt 1367 字符）
✓ 分块完整性：sans 25 块覆盖 1365 字；serif 21 块覆盖 970 字（每字恰属一块；非汉字 323 个全在 serif）
✓ fonts.css ↔ 清单 ↔ 字符集 ↔ woff2 一致：50 条 @font-face；fallback size-adjust 98.63% / 108.7% / 131.49%（Arial）
✓ MDX 标题：261 个标题字符都在 serif 的可用块里（不在 rest/heading 之外的兜底）
✓ 运行时一致性：42 条路由×语言；sans 1055 / serif 609 字全在已用块；admin/rest/heading 零触发
✓ globals.css：@import fonts.css；--font-sans/serif/mono 引用 CSITP 字体 + Fallback；mono 栈里 CSITP Sans 接住汉字
```

具体不变量（失败即退出码 1 + 出处/修法）：

- **A 静态覆盖**：`content/messages/app/components/lib` 每个字符都在 `charset.txt`，且 `charset.txt` 每个可渲染字符
  都落在某个 sans 块里；缺字列出「字 + 文件:行」。
- **B 分块完整性**：每字（按家族）恰属一块（零重叠）；块字符集文件字数 = 清单 `count`；woff2 存在且非空。
- **C `fonts.css` ↔ 清单 ↔ 字符集**：每块恰好一条 `@font-face`，family / weight / `font-display: swap` / `src` /
  `unicode-range` 全对；`unicode-range` 解码后与块字符集**逐字相等**；没有多余/缺失的 `@font-face`；mono 单文件规则。
- **D fallback 指标**：三张 `* Fallback` 面（Arial + 各自 size-adjust/ascent/descent/line-gap）必须等于清单值；
  被改掉/删掉直接失败（CLS 全靠它）。
- **E serif 边界**：`charset-serif.txt` = serif 块并集；全部非汉字都在 serif；MDX 标题的**每个字符**（不只汉字）
  都在 serif 可用块里（不能在 `rest`）；运行时 serif 字符不在 `rest`/`heading`。
- **F 运行时一致性**：`route-charset.json` 的 sans/serif 字符全在已用块；`admin`/`rest`/`heading` 在这些路由上
  **零触发**；清单 `triggerRoutes` 与 route-charset 重算一致（改了 route-charset 忘跑 `fonts:split` 会失败）。
- **G `globals.css`**：`@import "./fonts/fonts.css"`；`--font-sans/serif/mono` 引用 `"CSITP …" + Fallback`；mono 栈含 `"CSITP Sans"`。

**负向自测**（改坏 → 确认失败 → 恢复，均实测）：把 fallback `size-adjust: 98.63%` 改成 `99.99%`、给 `sans-latin`
的 `unicode-range` 多塞一个 `U+4E00`、删掉 `sans-core.txt` 一个字、把 `sans/home` 的 `triggerRoutes` 清空、删掉
`sans-home.woff2` —— 五种情况 `check-fonts` 都以退出码 1 失败并指出对应不变量；恢复后重新全绿。
`app/fonts` 已从 `collect-charset.ts` 与 `check-fonts.ts` 的静态扫描中排除——字体产物（charset/route-charset/
font-chunks/fonts.css）不是文案，不能再被当源字符扫进去（曾把 `route-charset.json` 里的临时字「亦」报成缺字）。

---

## 七、边界、风险与回退

### 已知边界

1. **serif 的内容源边界（与旧管线一致）**：serif 覆盖「运行时 serif + MDX 标题 + 非内容 UI 文案（messages/
   admin/组件/lib）+ 全部非汉字」。纯内容里从未在任何公开页 serif 出现的汉字（如 `alt` 描述、`forbidden`
   短语、whitepaper 正文）不进 serif。若 admin 未登录页的标题用到这种「只在内容里出现、公开页 serif 从没用过」
   的汉字，仍可能回退（旧管线同样如此；admin 不登录无法运行时扫描）。普通中文标题/图注/新闻由 `fonts:serif` 覆盖。
2. **浏览器原生控件文案**：`<input type="file">` 的「选择文件 / 未选择任何文件」、`select` 选项等由**浏览器语言**
   渲染，走当前元素的字体栈。中文 Edge 访问英文 `/verify` 时原生「选择文件」会触发 `core`+`en`
   （实测 225.6 KB）；英文系统浏览器约 100 KB（静态估算 96.1 KB）。不是回退，也不是分块漏字。
3. **动画/水合瞬态文案**：首页 `HeroLightbox` 的「宽窗：只剩轮廓，细节被压平」只在 develop 动画前 ~200 ms 渲染，
   但浏览器照样为它拉块——旧测量因此漏了它，使 `rest`/`shared` 被白拉 109 KB。现在 `collect-serif-charset.mjs`
   从导航起 0–2.4 s 每 100 ms 采一次 DOM 并跨快照取并集（`/figures` 全弹窗、数据视图、Onboarding 等也覆盖）。
   若将来有更短暂/随机的 UI 状态漏采：那些字落在 `rest`/`heading`，**不会回退**，只是首次触发时多拉
   48.3 KB（sans）或 53.7 KB（serif）；重跑 `fonts:serif` 即可归位。`route-charset.json` 是并集快照，
   重跑时个别瞬态字可能在「路由块 ↔ rest/heading」间移动（本次最终扫描比提交快照少 2 个字，仍被提交快照覆盖）。
4. **跨块 kerning**：两个字符若被分到不同块，字体内部的 GPOS kerning 无法跨块生效（浏览器按 face 排字）。
   `latin` 整块保留了拉丁 kern/liga；`halt/palt` 保留 CJK 标点 trim；截图对比（0.009%–0.29%）未见 kerning 差异。
5. **请求数从 3 增到 4–14**：HTTP/2 下无碍；本地 `next start`（HTTP/1.1）10 Mbps 实测首页 LCP 中位数
   244 ms → 284 ms（+40 ms，同时新构建还含其它代理的代码改动）；字体总量下降 335 KB 是主收益。
   如线上是 HTTP/1.1 或想进一步压 LCP，可考虑 preload `latin`（见 §四）。
6. **旧 `charset-serif.txt`（848 字）已换新语义（970 字 = serif 块并集）**；旧 `noto-*-subset.woff2` 已删。
7. **`app/fonts/font-measure.json` 是测量快照**（约 118 KB，含 shift 明细），`check:fonts` 不读它；
   不想入库可删，下次 `fonts:serif` 会重新生成。

### 回退方案

改动集中在 7 个路径：`app/fonts/**`、`app/globals.css`（字体段）、`app/layout.tsx`（一行）、
`scripts/collect-serif-charset.mjs`、`scripts/collect-charset.ts`、`scripts/split-fonts.mjs`、
`scripts/subset-fonts.ts`、`scripts/check-fonts.ts`、`docs/FONTS.md`（+ 删除 `app/fonts/index.ts`）。
这些文件与其它功能无耦合，回退步骤：

```powershell
# 1) 恢复旧文件（旧 noto-*-subset.woff2 与旧 app/fonts/index.ts 都在 git 历史里）
git checkout -- app/fonts app/globals.css app/layout.tsx scripts/collect-charset.ts `
  scripts/collect-serif-charset.mjs scripts/subset-fonts.ts scripts/check-fonts.ts docs/FONTS.md
git clean -fd app/fonts/chunks   # 清掉新分块产物（先确认没有要保留的文件）
# 2) 按旧 docs/FONTS.md 重跑 fonts:charset / fonts:serif / fonts:subset，再 build
```

**紧急止血**（不推荐，字形会不一致）：把 `app/globals.css` 的 `@import "./fonts/fonts.css"` 与三条
`--font-*` 改回系统字体栈，可立即不依赖任何字体文件；但中文会回到 PingFang/雅黑/宋体，与设计稿不符。

---

## 八、许可

- Noto Sans SC / Noto Serif SC：**SIL Open Font License 1.1**（可自托管、可子集化、可商用）
- JetBrains Mono：**SIL Open Font License 1.1**

站内 `/compliance` 页与页脚已声明字体许可，改字体时别忘了同步那两处（本次未改许可文本）。

---

## 附录 A：每路由字体字节（实测）

测量口径：冷缓存、10 Mbps、1440×900、每页初始加载（交互前）实际下载的 woff2 字节，含 HTTP 传输开销；
`scripts/collect-serif-charset.mjs`。**改前**=旧构建（3 个整子集），**改后**=本方案构建。
「静态估算」= 按块 woff2 文件大小与 route-charset 模拟的触发集合（不含传输开销，故通常比实测低 3–7 KB；
`/login` 因静态快照含更多字符而偏高）。**单位 KB**。

| 路由 | 改前实测 | 改后实测 | 降幅 | 改后静态估算 |
|---|---:|---:|---:|---:|
| **zh `/`** | 653.4 | **317.7** | **−51%** | 313.0 |
| zh `/research` | 653.4 | 452.3 | −31% | 445.9 |
| zh `/research/a-line` | 653.4 | 452.3 | −31% | 445.9 |
| zh `/research/b-line` | 653.4 | 452.3 | −31% | 445.9 |
| zh `/reversals` | 653.4 | 428.9 | −34% | 422.4 |
| zh `/figures` | 653.4 | 448.6 | −31% | 442.1 |
| zh `/artifacts` | 653.4 | 448.6 | −31% | 442.1 |
| zh `/verify` | 653.4 | 438.6 | −33% | 432.1 |
| zh `/pulse` | 653.4 | 431.0 | −34% | 424.5 |
| zh `/compliance` | 653.4 | 434.7 | −33% | 428.3 |
| zh `/milestones` | 653.4 | 439.7 | −33% | 433.3 |
| zh `/team` | 653.4 | 411.8 | −37% | 406.5 |
| zh `/news` | 653.4 | 427.3 | −35% | 420.8 |
| zh `/guestbook` | 653.4 | 399.8 | −39% | 386.1 |
| zh `/login` | 613.3 | 264.3 | −57% | 301.3 |
| zh `/news/2026-11-24-online-submission` | 653.4 | 428.1 | −34% | 421.6 |
| zh `/news/2026-11-25-six-model-matrix` | 653.4 | 429.1 | −34% | 422.7 |
| zh `/news/2026-11-26-denominator-census` | 653.4 | 428.4 | −34% | 421.9 |
| zh `/news/2026-11-27-negative-selective-trust` | 653.4 | 420.0 | −36% | 414.1 |
| zh `/news/2026-11-30-mgd-prereg-verdict` | 653.4 | 424.3 | −35% | 418.5 |
| zh `/news/2026-12-01-cxr-selective-trust-zenodo` | 653.4 | 423.8 | −35% | 418.0 |
| **en `/`** | 653.4 | **101.8** | **−84%** | 99.3 |
| en `/research` | 653.4 | 83.7 | −87% | 99.3 |
| en `/research/a-line` | 653.4 | 79.9 | −88% | 96.1 |
| en `/research/b-line` | 653.4 | 79.9 | −88% | 96.1 |
| en `/reversals` | 653.4 | 79.9 | −88% | 96.1 |
| en `/figures` | 653.4 | 79.9 | −88% | 96.1 |
| en `/artifacts` | 653.4 | 83.7 | −87% | 99.3 |
| en `/verify` | 653.4 | 225.6 | −65% | 96.1 |
| en `/pulse` | 653.4 | 79.9 | −88% | 96.1 |
| en `/compliance` | 653.4 | 107.5 | −84% | 105.0 |
| en `/milestones` | 653.4 | 79.9 | −88% | 96.1 |
| en `/team` | 653.4 | 107.5 | −84% | 105.0 |
| en `/news` | 653.4 | 78.5 | −88% | 94.7 |
| en `/guestbook` | 653.4 | 74.8 | −89% | 91.5 |
| en `/login` | 613.3 | 39.9 | −93% | 78.6 |
| en `/news/2026-11-24-online-submission` | 653.4 | 74.8 | −89% | 91.5 |
| en `/news/2026-11-25-six-model-matrix` | 653.4 | 79.9 | −88% | 96.1 |
| en `/news/2026-11-26-denominator-census` | 653.4 | 74.8 | −89% | 91.5 |
| en `/news/2026-11-27-negative-selective-trust` | 653.4 | 74.8 | −89% | 91.5 |
| en `/news/2026-11-30-mgd-prereg-verdict` | 653.4 | 79.9 | −88% | 96.1 |
| en `/news/2026-12-01-cxr-selective-trust-zenodo` | 653.4 | 74.8 | −89% | 91.5 |

- 交互后（打开图弹窗/展开数据视图等）会按需再拉对应块（`font-measure.json` 的 `full` 字段）：
  例如 `/figures` 初始 448.6 KB → 交互后 459.1 KB；`/research` 初始 452.3 → 交互后 452.3（无新增）。
- 全站均值：zh 651.5 → **419.1 KB**；en 651.5 → **87.7 KB**。
- `en /verify` 225.6 KB 的原因见 §七.2（浏览器原生「选择文件」文案按浏览器语言触发 core/en）。
- 初始加载后 `font-measure.json` 里 `platform` 只有 `Noto Sans SC / Noto Serif SC / JetBrains Mono / Arial`。

## 附录 B：复现与证据

本地验证在**临时副本**（`D:\CSITP2027\_font-verify\site`，不改 3000 上旧构建、不占端口）完成：
`next build`（Turbopack）+ `next start -p 3100`，用独立 Edge CDP 9227 采集。

证据文件（`D:\CSITP2027\_font-verify\`，不在仓库内）：

| 文件 | 内容 |
|---|---|
| `current-metrics.json` | 改前（旧构建 3000）逐路由字体字节/CLS/平台字体快照 |
| `final2-metrics.json` / 仓库 `app/fonts/font-measure.json` | 改后逐路由快照 |
| `cls-before.json` / `cls-after2.json`、`cls-*.log` | 受控 CLS/LCP 对比（每格 3 次） |
| `shots/before-*.png` / `after-*.png`、`overview-figures.png`、`crop-*.png` | 首屏截图与差异裁切 |
| `split-run*.log` / `subset-run*.log` / `final2-run.log` | 管线与扫描日志 |
| `build4.log` | 临时副本 Turbopack 构建日志（R5 前 46 块 + mono；最终 54 块 + mono） |

复现命令（在新构建的临时副本上）：

```powershell
$env:CDP_PORT="9227"; $env:SITE_URL="http://127.0.0.1:3100"; $env:THROTTLE_MBPS="10"
node scripts/collect-serif-charset.mjs --out=<tmp>/after-charset.json --metrics=<tmp>/after-metrics.json
node D:\CSITP2027\_font-verify\cls-probe.mjs --runs=3
```
