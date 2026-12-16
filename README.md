<div align="center">

<img src="docs/assets/screenshots/home-light.webp" alt="CSITP2027 网站首页（亮色）" width="900" />

<h1>CSITP2027 · 契约化审计与决策对齐</h1>

<p><b>医学影像人工智能临床准入前契约化审计与决策对齐训练研究 —— 项目展示与可复现验证网站</b></p>

<p>
  <a href="https://github.com/Yao-Shun-Ya/CSITP2027-Web"><img src="https://img.shields.io/badge/GitHub-CSITP2027--Web-181717?style=flat-square&logo=github" alt="GitHub" /></a>
  <img src="https://img.shields.io/badge/Next.js-16.2.3-black?style=flat-square&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19.2.4-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.1-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A524-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/pnpm-11.7-F69220?style=flat-square&logo=pnpm&logoColor=white" alt="pnpm" />
  <img src="https://img.shields.io/badge/License-MIT-yellow?style=flat-square" alt="MIT" />
  <img src="https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-%E4%B8%AD%E6%96%87%20%2F%20English-0f766e?style=flat-square" alt="中文 / English" />
</p>

<p><a href="README.en.md"><b>English README →</b></a></p>

</div>

---

## 目录

- [一、这是什么](#一这是什么)
- [二、设计立场：把口径摆上桌面](#二设计立场把口径摆上桌面)
- [三、十二卷地图](#三十二卷地图)
- [四、界面一览](#四界面一览)
- [五、技术栈](#五技术栈)
- [六、系统架构](#六系统架构)
- [七、仓库结构](#七仓库结构)
- [八、内容与数字口径系统](#八内容与数字口径系统)
- [九、设计系统](#九设计系统)
- [十、字体管线（unicode-range 分块）](#十字体管线unicode-range-分块)
- [十一、无障碍](#十一无障碍)
- [十二、性能](#十二性能)
- [十三、SEO 与元数据](#十三seo-与元数据)
- [十四、安全与隐私](#十四安全与隐私)
- [十五、可复现验证](#十五可复现验证)
- [十六、快速开始](#十六快速开始)
- [十七、环境变量](#十七环境变量)
- [十八、全量脚本](#十八全量脚本)
- [十九、部署与运维](#十九部署与运维)
- [二十、文档索引](#二十文档索引)
- [二十一、已知限制与路线图](#二十一已知限制与路线图)
- [二十二、维护手册（改一个数字 / 一张图 / 一篇动态）](#二十二维护手册改一个数字--一张图--一篇动态)
- [二十三、许可、引用与致谢](#二十三许可引用与致谢)

---

## 一、这是什么

这是 **CSITP2027** 大创项目（*医学影像人工智能临床准入前契约化审计与决策对齐训练研究*）的官方网站与可复现验证入口。它**不是**一个"项目宣传页"：整个站点只做三件事——

1. **把结论的门槛说清楚**：每条结论都跟着它的前提、口径、适用范围与"不能怎么说"；四组"反转"（改分母、改对照、改操作点、改输出契约，结论就翻转）被做成可以亲手拨动的实验台。
2. **让关键数字可追溯**：页面上的关键数字全部来自 `content/claims.json`（233 条 claim，每条带口径与来源），由 `lib/claims` 统一格式化；构建期守卫会拦截裸数字字面量与 369 个禁写关键词。
3. **让第三方能自己验**：在浏览器里拖动/选择站内素材，用 WebCrypto 现场算 SHA-256，与站内素材清单（56 条）逐字节比对——文件不离开本机；发布包的 218 条 `SHA256SUMS` 则在本地用 `sha256sum -c` 校验。

> **边界先说在前面**：项目**不涉及临床准入与临床结局**；三篇论文是**未发表手稿、尚未投稿、尚无平台编号**；四项反转中**两项全模型验证、两项部分检查点验证**，不得说"四项全部复制"；选择性信任框架**未通过验证**（5% 风险预算下可用覆盖率最高 9.3%）；MGD 预注册判据为 **C1 FAIL / C2 PASS / C3 FAIL**（H0 不被拒绝）。这些边界不只写在文字里，还被写成了站内 19 条禁写清单与自动扫描规则。详见 [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md) 与站内 `/compliance`。

| 项 | 信息 |
|---|---|
| 项目全称 | 医学影像人工智能临床准入前契约化审计与决策对齐训练研究 |
| 项目类型 | 创新训练项目（大学生创新创业训练计划） |
| 负责人 | 黄宇普（Kosun Huang） · [ORCID 0009-0006-1226-8145](https://orcid.org/0009-0006-1226-8145) |
| 指导教师 | 李杨 教授、吴艳 副教授 |
| 执行周期 | 2027-01-01 — 2028-12-31（24 个月） |
| 申报状态 | 网上申报 2026-11-24 提交成功；截至 2026-12-07 处于院系遴选公示阶段 |
| 当前版本 | `0.1.0`（内容更新于 2026-12-16） |
| 相关仓库 | [`cxr-selective-trust`](https://github.com/Yao-Shun-Ya/cxr-selective-trust)（CPU-only 审计工具包，Zenodo DOI `10.5281/zenodo.24483387`） · [`MGD_Project`](https://github.com/Yao-Shun-Ya/MGD_Project)（睑板腺分割与量化平台，Apache-2.0） |
| 本站源码 | `CSITP2027-Web`（本仓库，MIT） |

> 站点**尚未部署公网**：仓库里 `NEXT_PUBLIC_SITE_URL` 的默认值是本地预览地址，上线需要设置真实域名并重新构建（见 [§十九 部署](#十九部署与运维)）。所有截图都是本地生产构建的真实渲染。

---

## 二、设计立场：把口径摆上桌面

网站以「**阅片灯箱 × 契约档案**」为视觉隐喻：深色像阅片室的灯箱，米白像归档的纸卷；12 个「卷宗」各自独立（每卷封面写明"这一卷回答什么 / 适合谁 / 大概需要多久 / 相关卷宗"），不是一篇连续长文。它贯彻三条原则：

| 原则 | 在代码里的落点 |
|---|---|
| **数字只有一个来源** | `content/claims.json` → `lib/claims`（`formatClaim` / `getClaim` / `claimContext`）→ 页面；`scripts/check-claims.ts` 禁止组件写裸数字（如 `270324`）并扫描 369 个禁写关键词。 |
| **口径跟着数字走** | 每个 claim 带 `context`（含「口径：…」括注）与 `forbidden`；`/compliance` 把 19 条「禁止说法 → 原因 → 可替代说法」列成表；图注的 *n / 统计量 / 口径* 三行从 `relatedClaims` 推导，不另写第二套事实。 |
| **可证伪、可自验** | `/verify` 在浏览器内算哈希；`/figures` 每张图可复制图注、跳到派生表；`/artifacts` 把"包结构 / 两份清单 / 校验和"讲清楚；`/pulse` 记录每次口径变化。 |

**诚实是产品的一部分**：负性结果（选择性信任框架未通过验证、MGD 预注册 C1/C3 未通过）、待复核项（MGD 测试数 `541 + 3` 与记录的 `543` 相差 1）、做不出的结论（架构比较只写"未检测到显著增益"，不写"没有差异"）都在站内显著位置展示，而不是只留正面结果。

---

## 三、十二卷地图

| 卷 | 路由 | 这一卷回答什么 | 主要能力 |
|---|---|---|---|
| 00 | `/` | 总目：这是一份什么样的档案？ | 首屏「灯箱」（程序绘制的胸腔示意图，可调窗宽窗位、拖动十字游标）、三句话结论条、三个关键数字、右栏边注 |
| 01 | `/research` · `/research/a-line` · `/research/b-line` | 两条研究线、四项前置条件、调用台账与四个反转 | 阅读路径、链条卡片、调用数口径分列（270,324 / 326,830 等）、A 线静默失败散点（对数轴 + 静默失败象限）、B 线结论 |
| 02 | `/reversals` | 为什么同一个数换一个口径就翻转？ | R1–R4 四组交互实验台（滑块、开关、即时读数，键盘可操作，读屏可播报） |
| 03 | `/figures` | 每个结论背后的图和派生表在哪？ | 22 张图（主论文 7 / benchmark 3 / 第二阶段 10 / 睑板腺 2）、分组筛选与搜索、图/数据双视图、亮/暗两版图版、复制图注、派生表、图注缺字段不猜 |
| 04 | `/artifacts` | 哪些东西可以被第三方逐项核对？ | 复现三步（下载 → 校验 → 跑命令）、两份清单（站内素材 56 条 / 发布包 `SHA256SUMS` 218 条）、包结构树、模块清单、论文 PDF、许可与 DOI 表（4 个仓库） |
| 05 | `/verify` | 不安装任何东西，能不能当场自证？ | 拖入/选择文件 → 浏览器内 SHA-256 → 与站内 56 条素材清单比对；示例清单试跑；"以上十条"原则；明确说明它核对的是站内素材、不含 218 条发布包清单 |
| 06 | `/pulse` | 最近发生了什么、现在有多少人在看？ | 活动时间线（内容事件 + 下一步节点）、SSE 实时"在阅"（presence）、数据口径变更记录 |
| 07 | `/milestones` | 项目走到哪一步、接下来交付什么？ | 四个里程碑（MDX）、投稿排期表、中期检查与结题标准 |
| 08 | `/team` | 谁在做、分工是什么？ | 负责人、指导教师、成员与分工（学号已脱敏为 `***`） |
| 09 | `/news` · `/news/[slug]` | 过程记录与公告 | 6 篇双语动态（中英各 6 篇 MDX）、Markdown 表格与代码、草稿/归档不公开 |
| 10 | `/guestbook` | 访客反馈 | 留言（审核制，5 条/10 分钟/人）、表情回应、已审核留言展示 |
| 11 | `/compliance` | 哪些话不能说、依据是什么？ | 19 条禁写清单表（禁止说法 / 原因 / 可替代说法）、引用格式（BibTeX/纯文本可复制）、许可与数据边界 |
| — | `/login` · `/admin` · `/admin/content` · `/admin/feedback` · `/admin/analytics` | 管理后台 | 口令登录（5 次/15 分钟）、总览、内容草稿（新建/编辑/发布/归档/回滚版本）、留言审核、访问统计导出 |

> 全站双语：中文为默认语言，右上角切换 English（`csitp-lang` cookie）；页面文案在 `messages/{zh,en}.json`（402 键，中英一致性由 `check:content` 强制），内容型文案在 `content/**` 的 `{zh,en}` 字段或 `.en.mdx` 中。英文页不残留中文（14/14 路由实测 0 残留），只有语言切换器上的"中文"与数据引文原文例外。

---

## 四、界面一览

| 首页（亮色） | 首页（暗色） |
|---|---|
| ![首页亮色](docs/assets/screenshots/home-light.webp) | ![首页暗色](docs/assets/screenshots/home-dark.webp) |

| 图表库 | A 线：静默失败散点 |
|---|---|
| ![图表库](docs/assets/screenshots/figures.webp) | ![静默失败散点](docs/assets/screenshots/research-a-line.webp) |

| 可复现性验证器（拖入真实素材后的结果） | 口径与声明：19 条禁写清单 |
|---|---|
| ![验证器](docs/assets/screenshots/verify.webp) | ![禁写清单](docs/assets/screenshots/compliance.webp) |

| 工件与工程 | 四个反转实验台 |
|---|---|
| ![工件与工程](docs/assets/screenshots/artifacts.webp) | ![反转实验台](docs/assets/screenshots/reversals.webp) |

| 动态（双语） | 手机 390 宽 |
|---|---|
| ![动态](docs/assets/screenshots/news.webp) | ![手机首页](docs/assets/screenshots/mobile-home.webp) |

| 后台内容管理（新建草稿 + 内容清单 + 行内编辑） |
|---|
| ![后台内容管理](docs/assets/screenshots/admin-content.webp) |

全部截图均为本地生产构建（`pnpm start`）在 1440×900 / 390×844 下的真实渲染，文件在 [`docs/assets/screenshots/`](docs/assets/screenshots/)。

---

## 五、技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| 框架 | **Next.js 16.2.3**（App Router · Turbopack） | 页面全部为 Server Component + 少量 Client 交互岛；`proxy.ts` 是 Next 16 的中间件（Node.js 运行时） |
| UI | **React 19.2.4** · **TypeScript 5.9** | 严格类型；`next typegen` + `tsc --noEmit` |
| 样式 | **Tailwind CSS 4.1**（`@theme` + `@utility`） | 语义 token 全在 `app/globals.css`；ESLint 禁止组件里写裸色值；无 CSS-in-JS |
| 动效 | **motion**（`motion/react`） | 入场/滚动揭示/页面过渡；`MotionProvider` 做动效预算；`prefers-reduced-motion` 有 CSS + JS 双兜底 |
| 字体 | **自托管子集**：Noto Sans SC / Noto Serif SC / JetBrains Mono | 按 `unicode-range` 分成 54 块 + mono；`fontTools` 生成；**无外链字体 CDN** |
| 图表 | 手写 SVG（`components/viz`） | 零图表库依赖、无 JS 运行时开销；仅少量交互（hover、键盘滑块）用客户端 JS |
| 数据库 | **better-sqlite3 12**（WAL） | 留言、回应、访问事件、在线状态、内容草稿/修订、审计日志；迁移在 `db/migrations/0001–0003` |
| 校验 | **Zod 4**（`z.strictObject`） | 所有 `content/**` JSON 与 MDX frontmatter 严格校验（未知字段直接报错） |
| Markdown | **react-markdown 10** + `remark-gfm` + `rehype-sanitize` | 动态/里程碑/白皮书；表格由 `MarkdownTable` 包成可聚焦横滚容器 |
| 安全 | 自有 HMAC 会话 + CSP nonce + 限流 + scrypt 口令 | 见 [§十四](#十四安全与隐私) |
| 测试 | **Vitest 5**（组件，jsdom + RTL）· **node:test**（服务端/守卫） | 40 + 63 个用例；见 [§十五](#十五可复现验证) |
| 部署 | **PM2**（1 实例）+ **Caddy**（TLS/反代） | 应用只绑 `127.0.0.1:3000`；见 [`docs/DEPLOY.md`](docs/DEPLOY.md) |

**没有的东西**（同样是设计决定）：没有 CSS 框架以外的 UI 库、没有图表库、没有 ORM、没有外部分析/统计脚本、没有 Google Fonts、没有第三方图片 CDN、没有 `dangerouslySetInnerHTML`（ESLint 强制）。

---

## 六、系统架构

```mermaid
flowchart TB
  subgraph 访客["访客浏览器"]
    B[页面 / 客户端交互岛]
    W[Web Worker<br/>SHA-256]
  end

  C["Caddy<br/>TLS · 反代 · 缓存头"] --> P["proxy.ts<br/>逐请求 CSP nonce · /admin 会话验签"]
  P --> N["Next.js 16 App Router<br/>127.0.0.1:3000"]

  N -->|"RSC 渲染"| S["Server Components"]
  S --> CC["lib/content<br/>zod 严格校验 · React.cache"]
  S --> CL["lib/claims<br/>formatClaim / 口径 / 禁止用法"]
  CC --> F[("content/*.json + MDX")]
  CL --> F

  N --> API["/api/track · /api/presence (SSE) · /api/og · /api/health"]
  API --> DB[("SQLite · WAL<br/>better-sqlite3")]
  N --> ADM["/admin/* 后台<br/>留言审核 · 内容草稿 · 访问统计"]
  ADM --> DB

  B -->|"POST 埋点 / SSE 在阅"| API
  B -->|"本地选文件"| W
  W -->|"哈希比对"| M[("public/data/manifest.json<br/>站内素材 56 条")]
```

**三条数据路径清楚地分开**：

1. **公开页面**：只读 `content/`（JSON + MDX）与 `public/`（图、CSV、PDF）→ 静态内容、可审计；不依赖数据库。数据库不可用时公开页照常工作。
2. **动态功能**：`/api/track`（访问事件）、`/api/presence`（SSE 在线）、留言板与回应、后台 → 读写 SQLite。后台内容草稿**只写数据库，不驱动前台**（`docs/CONTENT_GUIDE.md` 有说明，页面上也写明）；前台内容以仓库文件为准。
3. **验证**：`/verify` 完全在浏览器内完成（Web Worker + WebCrypto），站内素材清单 `public/data/manifest.json` 是唯一比对源；发布包 218 条校验和在 `public/data/SHA256SUMS` 一类清单中，由本地 `sha256sum -c` 核对（见 `/artifacts`）。

**请求链路里的三处关键守卫**：

- `proxy.ts`：每个页面请求生成 nonce，写入请求头（Next 据此给自身脚本补 nonce）与响应头（CSP）；`/admin` 请求在渲染**之前**验 HMAC 会话，伪造 cookie 直接 307，不流出后台 HTML。
- 页面渲染：所有内容先过 Zod（`strictObject`），未知字段会构建失败；数字必须经 `lib/claims`。
- 构建门禁：`pnpm verify` 十步（见 [§十五](#十五可复现验证)）。

---

## 七、仓库结构

```text
CSITP2027-Web/
├── app/                         # Next.js App Router
│   ├── (site)/                  # 12 卷 + 登录（公开站）
│   │   ├── page.tsx             # 00 总目
│   │   ├── research/            # 01 研究总览 + [line] A/B 线
│   │   ├── reversals/           # 02 反转实验台
│   │   ├── figures/             # 03 图表库（图注推导在 _components/figureMeta.ts）
│   │   ├── artifacts/           # 04 工件与工程
│   │   ├── verify/              # 05 验证器（HashVerifier）
│   │   ├── pulse/               # 06 活动脉搏（SSE 客户端在 _components/）
│   │   ├── milestones/ · team/ · news/ · guestbook/ · compliance/
│   │   └── _components/         # 站点级组件（HomeCopy、SiteSearch、DenominatorLens、NotFoundView…）
│   ├── (admin)/admin/           # 后台：总览 / content / feedback / analytics
│   ├── actions/                 # Server Actions（登录、留言、回应、后台内容/留言/统计）
│   ├── api/                     # health / og / presence / track
│   ├── fonts/                   # 自托管字体：chunks/*.woff2 + fonts.css（生成物）+ 字符集
│   ├── layout.tsx               # 根布局：主题初始化、JSON-LD、字体变量、nonce 内联脚本
│   ├── globals.css              # 设计 token / 语义主题 / reduced-motion 兜底 / 焦点环
│   ├── manifest.ts · robots.ts · sitemap.ts · icon.svg · favicon.ico · apple-icon.png
│   └── login/ · error.tsx · not-found.tsx
├── components/
│   ├── dossier/                 # 卷宗骨架：FolioLayout、SealRail（骑缝章+底栏+地图）、HeroLightbox、Onboarding…
│   ├── viz/                     # 手写 SVG 图表：Waterfall、ScatterPlot、DataTable、RiskCoverage、FlipMatrix…
│   ├── art/                     # LogoMark、GridBackdrop、GlowOrb、Ruler、12 个 glyph
│   ├── layout/ · sections/ · media/ · markdown/ · motion/ · ui/
├── content/                     # 内容唯一来源（见 §八）
│   ├── claims.json (233) · compliance.json (19 条禁写) · figures.json (22) · datasets.json (16)
│   ├── reversals.json (4) · site.json · team.json · timeline.json
│   ├── news/*.mdx (12：6 中 + 6 英) · milestones/*.mdx (8) · whitepaper/{zh,en}.mdx
├── lib/
│   ├── claims/                  # 数字格式化与口径（schema + formatClaim/claimContext）
│   ├── content/                 # zod schema、loader（JSON/MDX，含 .en.mdx 选择）
│   ├── folio/                   # 12 卷元数据（编号、标题、封面四问）
│   ├── i18n/                    # locale cookie、字典、I18nProvider
│   ├── security/                # sanitizeNext（登录回跳白名单）
│   ├── seo/ · verify/ · shared/
│   └── server/                  # 仅服务端：db、migrations、repositories、services、auth、session、rate-limit
├── db/migrations/               # 0001–0003 SQL 迁移
├── public/                      # 图表 PNG/PDF/暗色版、派生 CSV、掩膜、清单、论文 PDF（约 14 MB）
├── messages/                    # zh.json / en.json（402 键，中英一致性受检）
├── scripts/                     # 生成/校验脚本（字体管线、资产复制、清单、守卫、迁移、备份/恢复）
├── tests/                       # tests/*.test.ts（node:test，13 文件 63 例）
│   └── components/              # Vitest + RTL（40 例，含 content-editor/manager、seal-rail、hash-verifier…）
├── docs/                        # 技术文档（见 §二十）+ reports/ 工程记录 + assets/ 截图 + licenses/
├── deploy.sh · ecosystem.config.cjs · Caddyfile   # 发布 / PM2 / Caddy
├── README.md · README.en.md · LICENSE · CITATION.cff · SECURITY.md
├── .env.example · .gitattributes · .gitignore · next.config.ts · proxy.ts · vitest.config.mts · eslint.config.mjs
```

> 没有 `components/*/index.ts`（barrel）：全站一律深导入，避免把首屏不需要的组件拖进路由 chunk。

---

## 八、内容与数字口径系统

### 8.1 数据文件

| 文件 | 条数 | 内容 |
|---|---|---|
| `content/claims.json` | **233** claims | 每个关键数字：`label` / `display`（可带 `displayEn`）/ `value` / `unit` / `unitLabel{zh,en}` / `context{zh,en}`（含"口径：…"）/ `source` / `forbidden` |
| `content/compliance.json` | 19 条禁写 + 声明 | 禁止说法 / 原因 / 可替代说法（中英）、引用（BibTeX）、许可与数据边界、依据编号 |
| `content/figures.json` | 22 张 | 图标题/图注/来源/alt/`relatedClaims`（图注三行由此推导） |
| `content/datasets.json` | 16 张 | 派生数据表：列定义、行数、文件、来源 |
| `content/reversals.json` | 4 组 | R1–R4 实验台参数与读数 |
| `content/site.json` | 1 | 站点信息、导航、社交链接、4 个仓库、许可、内容更新时间 |
| `content/team.json` · `timeline.json` | — | 团队（学号已脱敏）、活动时间线 |
| `content/news/*.mdx` · `milestones/*.mdx` | 12 + 8 | 动态与里程碑（中文 `x.mdx` + 英文 `x.en.mdx`） |
| `content/whitepaper/{zh,en}.mdx` | 2 | 技术白皮书 |
| `messages/{zh,en}.json` | 402 键 | 界面文案（`nav`、`common`、`home`、`figures`、`verify`、`admin`…）；中英键集合必须一致 |

### 8.2 数字怎么进页面

```ts
// 错误：页面/组件里写裸数字（check:claims 会拦）
<p>270,324 次</p>

// 正确：由 claim id 取数并带口径
import { formatClaim, claimContext } from '@/lib/claims';
formatClaim('calls.six_model_delivered', locale);   // 按 locale 与口径格式化
claimContext('calls.six_model_delivered', locale);  // 口径括注
```

- `scripts/check-claims.ts` 扫描 `content/**`、`messages/*.json`、`lib/**`、`app/**`、`components/**`：
  - **裸数字**（如 `270324`、`326830`、`0.8257` 等）出现在非 claims 文件即失败；
  - **禁写模式**（如「已发表/已录用」「已提交 arXiv」「临床准入已验证」「9 类故障」「535 项测试」「三篇论文已预注册」…）；
  - 每个 claim 的 `forbidden` 关键词；第三方 arXiv 编号采用白名单（仅 `arXiv:2611.04099` 这一条已核实的外部引用可写，其余 `arXiv:N` 一律拒绝）。
- `scripts/check-content.ts`：Zod 严格校验 + 中英键一致 + MDX 数量 + `relatedClaims` 不悬空 + `figures`/`datasets` 交叉引用。
- `/compliance` 的 19 条禁写清单与 `content/compliance.json` 同源；`/figures` 图注的 `n / 统计量 / 口径` 由 `figureMeta.ts` 从 `relatedClaims` 推导（取不到就显示"未在图注中单列"，不猜）。

### 8.3 口径红线（公开摘要）

完整版见 [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md) 与 `/compliance`；这里列出最容易被写错、也被自动守卫覆盖的几条：

- 三篇论文：**未发表手稿、尚未投稿、尚无平台编号**；不得写"已发表/已录用/已提交 arXiv"。
- 四项反转：**两项全六模型验证、两项部分检查点验证**；不得声称"四项全部复制"。
- 选择性信任框架：**未通过验证**（5% 风险预算下覆盖率最高 9.3%）；阴性结果必须与四个反转一起展示。
- MGD 预注册：**C1 FAIL / C2 PASS / C3 FAIL，H0 不被拒绝**；架构比较只写"未检测到显著增益"（SegResNet、AttentionUNet），不得写"没有差异"或"QWK 全面提升"。
- 临床边界：**不涉及临床准入与临床结局**；不得写"临床准入已具备/已验证"。
- 调用数口径：270,324（六模型主矩阵交付）/ 326,830（全臂唯一 cell）/ 351,329（已知请求下界）等**严格分列，禁止混用**。
- 数据边界：MGD-1K 影像/权重不重分发；CAMG 仅公开样例；公开数据集按原始许可。

### 8.4 中英双语

- 界面：`messages/{zh,en}.json`；`/api` 与 `lib/i18n` 通过 `csitp-lang` cookie 决定 locale；`<html lang>` 随之切换。
- 内容：`content/**` 的 `{zh,en}` 字段；MDX 用 `x.mdx` + `x.en.mdx`。英文缺稿时回退中文原文，并在 `<article lang="zh-CN">` 上标注语言 + 给出提示 + 该页 `noindex`（不冒充英文稿）。
- 英文站要求：正文 / 标题 / 描述 / OG 不残留中文（语言切换器的"中文"与数据引文原文除外）；实测 14/14 路由 0 残留。

---

## 九、设计系统

- **语义 token**：颜色、圆角、阴影、动效时长、字体全部在 `app/globals.css` 声明（`@theme` + CSS 变量）；组件只用 `bg-surface` / `text-fg-muted` / `border-line` / `text-brand` 等语义类。ESLint 禁止 `app/**`、`components/**` 里出现裸 `#hex` / `rgb()`（`app/manifest.ts` 的 PWA 色值除外）。
- **两套主题**：亮色 `:root`（纸白 + 墨黑）、暗色 `.dark`（灯箱深灰蓝）；`<html class="dark">` 由首帧前内联脚本设置（localStorage `csitp-theme` 优先，其次 cookie / `prefers-color-scheme`），无闪白。`THEME_COLORS` 与 `app/manifest.ts`、`viewport.themeColor` 三处镜像。
- **字体与排版**：正文 Noto Sans SC；标题/引文/图注 Noto Serif SC；数字与编号 JetBrains Mono（`label-num` + `tabular`，保证 270,324 这类数字等宽对齐）。字号有固定级差（H1 56 / H2 40 / H3 24 等），全站无小于 12px 的文字（SVG 刻度也 12px）。
- **图版**：22 张亮色图 + 22 张暗色版（`*_dark.webp`，由 `scripts/build-dark-figures.py` 按背景亮度自适应变换生成：白底图反相并压暗、深底图做高光软压缩并设 `>200` 亮像素 ≤10% 的硬阈值），`ThemedImage` 按 `<html class="dark">` 切换（纯 CSS 入场动画，不依赖 `onLoad`，缓存命中也不会隐身）。
- **动效**：`MotionProvider` 限制同时最多 1 个 Canvas + 1 个 WebGL；`Reveal` / `Stagger` / `Waterfall` / `PageTransition` 在 `prefers-reduced-motion: reduce` 下由 CSS 兜底为终态（`opacity:1; transform:none`），`Progress`/`ProgressRing` 有 JS 降级分支；不做无限循环的装饰动画。
- **组件**：`components/ui`（Button/Card/Badge/Dialog/Tabs/Tooltip/Switch/Progress/CopyButton/FilterGroup/ScrollHint…）、`components/dossier`（卷宗骨架与首屏交互）、`components/viz`（纯 props 图表与 `DataTable`，支持列级换行 `wrap`）、`components/art`（Logo、背景、Ruler、12 个 glyph）、`components/motion`。全站无 barrel，深导入。

---

## 十、字体管线（unicode-range 分块）

中文字体是这类站点最大的传输项。本站的做法：**把字符集按「每个字只归一个块」切开，用 `unicode-range` 让浏览器只下载当前页面实际用到的块**；三族字体全部自托管（无外链 CDN）。

| 指标 | 数值 |
|---|---|
| 字体文件 | **55 个 woff2** = 54 块（sans 29 + serif 25）+ 1 个 mono；共约 749 KB（页面只下 10–17 块） |
| `@font-face` | `app/fonts/fonts.css` 共 **58 条** = 54 块 + 1 mono + 3 个 fallback 面 |
| 字符集 | sans 覆盖 1365 字（`app/fonts/charset.txt` 1367 字符）；serif 覆盖 972 字（`charset-serif.txt`）；`rest`/`heading` 安全网零触发 |
| 路由数据 | `app/fonts/route-charset.json`：**50 条路由×语言**（25 路由 × 中英；含 4 个 admin 页，采集脚本会登录后访问） |
| 首页字体 | **311.7 KB / 10 文件**（zh，4G 冷缓存实测）；en 首页 100.1 KB |
| 公开页字体 | zh 394–446 KB；en 79–82 KB |
| 后台字体 | 399–459 KB（`/admin` 398.8、`/admin/content` 401.2、`/admin/feedback` 415.6、`/admin/analytics` 459.4） |
| 回退字体 | 加载期 fallback：sans `Calibri→Segoe UI→Helvetica Neue→Arial` @ `size-adjust 113.7%`；serif `Georgia→Cambria→Times New Roman→Arial` @ `110%`；mono `Consolas→Menlo→DejaVu Sans Mono→Courier New` @ `109.13%`（与 Noto/JetBrains 的宽度谱对齐，换字不折行） |
| 系统字体回退 | 公开页 + admin 逐节点扫描 **0 SimSun/NSimSun**；平台字体只有 Noto Sans/Serif SC、JetBrains Mono（fallback 期出现 Calibri/Georgia/Consolas） |
| CLS（4G 冷缓存） | `zh /` **0.0002**、`/research/a-line` **0.0000**、`en /research` **0.0000**、`/figures` 0.0012、`en /reversals` 0.0604（基线 0.0648） |

**什么时候要重跑字体管线**（改了文案之后）：

```bash
# 首次/全量（正文 + 标题 + 弹窗全都要）：
pnpm fonts:charset     # 扫全部源码 → app/fonts/charset.txt
pnpm fonts:serif       # 需要站点在跑 + Edge CDP（默认 9222，可设 CDP_PORT）→ 采集实际 serif 用字 + route-charset.json
pnpm fonts:split       # 分块、生成 fonts.css + font-chunks.json + chars chunks/*.txt
pnpm fonts:subset      # fontTools 生成各块 woff2（需要 Python + fonttools；PYTHON_BIN 可指定）
# 只改正文（没有新标题/引文/图注）：fonts:charset → fonts:split → fonts:subset 即可
```

`pnpm check:fonts`（在 `verify` 里）守 6 件事：静态字符覆盖、每字恰属一块、`fonts.css`↔清单↔字符集↔woff2 一致、MDX 标题字必在 serif 可用块、运行时 50 路由一致性、`globals.css` 变量接线。细节、块表、采集脚本的经验（如已登录时 `/login` 会 302 到 `/admin`、`/admin` 组名避免与兜底块重名）见 [`docs/FONTS.md`](docs/FONTS.md)。

---

## 十一、无障碍

目标：**WCAG 2.1 A/AA**，并把 axe 查不到的键盘/动效/触控问题也作为验收项。

| 项 | 状态 |
|---|---|
| axe-core（16 条路由：公开页 + 登录 + 404） | **0 violations / 0 nodes** |
| 键盘 | 所有交互可 Tab 到达；滑块 `Home/End/方向键` 更新 `aria-valuenow`/`aria-valuetext` 并播报；SkipLink 聚焦 `main#main-content`；对话框 Esc 关闭并回焦触发按钮；地图 → 导览嵌套弹层逐层 Esc 关闭并还原焦点（实测） |
| 焦点可见 | 全局 `:focus-visible` outline 2px（亮/暗实测对比 5.6–8:1）；`forced-colors: active` 用系统 `Highlight` 兜底；全站无 `focus-visible:outline-none` |
| 动效 | `prefers-reduced-motion: reduce` 下 Reveal/Stagger/Waterfall/PageTransition 直接终态（5/5 行可见）、Progress 不循环；正常模式下动画保留 |
| 触控 | 移动底栏 12 格粗指针 `min-h-11`（44px）；关键按钮 ≥44px；320 宽不横滚 |
| 语义 | 每个 `main` 有 `id`；页面层级 h1→h2→h3 无跳级；表格有 `caption`/`scope`；图表有 `role="img"` + `<title>/<desc>`（随 locale 输出，英文页无中文标点残留）；日期用 `<time dateTime>`；动态状态用 `role="status"` |
| 表单 | 错误聚焦到错误摘要；提交中 `aria-disabled` + `aria-busy`（不用原生 `disabled` 掉焦点）；同名字段带上下文 `aria-label` |
| 窄屏 | 390 / 320 宽 14 条路由（首页、研究、反转、图表、工件、验证、脉搏、口径、里程碑、团队、动态、留言、404…）**0 横向溢出**；宽表/代码块有"← 左右滑动查看完整表格/代码 →"提示（≥640px 隐藏） |
| 未做 | 未做真实读屏（NVDA/VoiceOver）人工听感验收；未测 Safari/Firefox（只在 Chromium/Edge 实测） |

---

## 十二、性能

测量方法：本地生产构建（`pnpm start`）、Chromium 无头、`Network.setCacheDisabled(true)`、4G 模拟（1.6 Mbps 下行 / 750 kbps 上行 / 150 ms RTT）、1440×900；字体字节为页面内 `performance.getEntriesByType('resource')` 中 `.woff2` 的 `transferSize` 之和（含传输开销）。

| 指标（首页 zh） | 数值 |
|---|---|
| 字体传输 | **311.7 KB** / 10 文件（分块前 653.4 KB / 3 文件 → −52%） |
| 传输总量 | **642 KB**（字体 312 / JS 280 / CSS 21 / 其余 ~29） |
| 请求数 | 51 |
| TTFB | 152 ms |
| LCP | 984 ms（FCP = LCP；LCP 元素为 H1；字体不阻塞首屏） |
| CLS | **0.00018**（首页；`/figures` 0.0012、`/research/a-line` 0.0000、`en /research` 0.0000） |

做过的优化：

1. **字体分块**（最大头，见 §十）：首页字体 −52%，英文页 −85%；`mono` fallback 改 Consolas 消除品牌/卷号位移（`/research/a-line` CLS 0.0130 → 0.0000）。
2. **拆除全部 barrel**：25 处 `@/components/dossier|viz` 桶导入改深导入；首页 JS 从 406 KB → 280 KB 量级（此前每页被拖入未用组件 26 + 10 KB）。
3. **按需加载重组件**：`CsvViewer`（CSV 解析 + 整表）、首屏 WebGL/Canvas 场景、图表只在实际出现的页面引入；`next/dynamic` 用于大块交互。
4. **代理与缓存**：`/_next/static/*` 一年 immutable；`/figures/*`、`/data/*` 7 天 + ETag/Last-Modified；两个 manifest `no-cache`；`/papers/*` 1 天 + `noindex`；`/api/og` 1h 浏览器 / 24h 共享缓存 + IP 限流。
5. **手写 SVG 图表**：无图表库运行时；静态图表零 JS。
6. **图像**：论文原图保留 PNG（可下载、可校验），展示走 `next/image` 按需转 WebP/AVIF + 响应式尺寸；暗色版是预生成的 `_dark.webp`。

已知：`en /reversals` CLS 0.0604（粗体 serif 标题 fallback 宽度差导致一次折行，不劣于 0.0648 基线）；`/admin/analytics` 0.0149（后台图表页）。

---

## 十三、SEO 与元数据

- **31 个 app path**（19 页面 + 4 API + 6 元数据/图标路由 + 2 错误边界）。
- `sitemap.xml`：20 条全绝对 URL（`lib/seo/site-url.ts` 单一来源，读 `NEXT_PUBLIC_SITE_URL`）；`robots.txt` 放行公开页与 `/api/og`，禁止 `/admin`、`/login`、`/api`，带绝对 Sitemap。
- 每页 `generateMetadata`：title 模板、description、canonical、`og:type/locale/alternateLocale/siteName/url/title/description/images`、twitter card；openGraph 图走 `/api/og`（1200×630，按 locale 出品牌与页脚，自动字号与换行，不再截断 `…`）。
- 结构化数据：`WebSite`、`Organization`、`Person`、`BreadcrumbList`、`ItemList`、`NewsArticle`（JSON-LD，带 CSP nonce）。
- 404：真 HTTP 404 + 单条 `<meta name="robots" content="noindex">`（根布局不再写 `robots`，避免双 meta）；动态路由 `dynamicParams=false`，草稿/归档新闻 → 404 不泄露；`/login` `noindex, nofollow`。
- 动态页带 `NewsArticle`；英文页 `<html lang="en-US">`，中文 `<html lang="zh-CN">`；`alternates.languages` 声明中英。
- 站点图标：`app/icon.svg`、`app/favicon.ico`（16+32 帧）、`app/apple-icon.png`（180×180）、`app/manifest.ts`。
- 上线前务必设置真实 `NEXT_PUBLIC_SITE_URL` 并重建，否则 sitemap / canonical / OG / BibTeX 都会指向 `localhost:3000`。

---

## 十四、安全与隐私

| 面 | 做法 |
|---|---|
| 后台鉴权 | `/admin` 在 `proxy.ts` 里**先验会话再渲染**：`csitp_session` = HMAC-SHA256 签名 token（含过期时间）；伪造/过期 → 307 `/login?next=…`，后台 HTML 不流出；无 cookie → 307；登录页 `next` 参数走白名单（拒控制字符、反斜杠、`//`、外链，≤512 字符） |
| 口令 | 环境变量 `ADMIN_PASSWORD`（或 `ADMIN_PASSWORD_HASH`）→ `scrypt` 现场派生 + `timingSafeEqual` 比较；登录限流 **5 次 / 15 分钟** |
| 会话 | 8 小时；`HttpOnly`、`SameSite=Lax`、生产环境 `Secure` |
| CSP | 逐请求 nonce（`proxy.ts` 生成）：生产 `script-src 'self' 'nonce-…'`，**无 `unsafe-inline` / `unsafe-eval`**；`style-src 'self' 'unsafe-inline'`（React/motion 内联样式需要）；`img-src 'self' data: blob:`；`font-src 'self'`；`object-src 'none'`；`frame-ancestors 'none'`；`base-uri 'self'`；`form-action 'self'`。内联脚本只允许带 nonce 的 `THEME_INIT` 与 3 段 JSON-LD；`suppressHydrationWarning` 处理 dev 下浏览器隐藏 nonce 属性的噪声 |
| 其它响应头 | `X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy: camera=(), microphone=(), geolocation=()`、HSTS（生产 TLS） |
| 请求体 | `/api/track`、`/api/presence` 最多 **8 KB**（Content-Length 预检 + 流式兜底），超限 413；先限流后解析 |
| 限流 | 登录 5/15min；留言 5/10min；回应 30/min；埋点 60/min；presence 心跳令牌桶（容量 10 / 60s）；`/api/og` 60 突发、1 次/秒；`/api/presence` 最多 50 个 SSE 连接 |
| IP 与隐私 | 不存原始 IP：事件表只存 `sha256(ip + IP_SALT)`；不引入任何第三方分析、广告、外部字体/脚本/CDN；`TRUST_PROXY` 默认关（不信任 `X-Forwarded-For`），只有生产在 Caddy 后面才设 `=1` 并按最后一段取真实对端 |
| 内容安全 | Markdown 走 `rehype-sanitize`（默认 schema）；ESLint 禁止 `dangerouslySetInnerHTML`；留言/摘要/正文有长度上限；留言**先审后显**；`/admin` 操作写审计日志 |
| 数据 | SQLite 文件在 `data/`（已 gitignore）；备份/恢复脚本带完整性校验；发布脚本带 DB 路径预检、健康检查、失败自动回滚 |
| 运维 | 应用只绑 `127.0.0.1:3000`；`/api/health` 校验读、`quick_check`、写锁、目录可写、`release`；`deploy.sh` 发布失败自动回滚并把失败目录改名 `.failed` |

漏洞报告方式见 [`SECURITY.md`](SECURITY.md)（GitHub 私密 Security Advisory）。

---

## 十五、可复现验证

### 15.1 `pnpm verify`（十步，全绿才算通过）

| # | 步骤 | 检查什么 | 结果 |
|---|---|---|---|
| 1 | `typecheck` | `next typegen` + `tsc --noEmit` | 0 错误 |
| 2 | `lint` | ESLint 9（`--max-warnings 0`；禁裸色值、禁 `dangerouslySetInnerHTML`、禁 `framer-motion`、禁 `db.exec` 等硬规则） | 0 警告 |
| 3 | `test:components` | Vitest + RTL：**40 例 / 13 文件**（复制播报、计数动画、筛选组、reduced-motion、反转卡、SealRail、SkipLink、Waterfall、时间元素、哈希验证器、内容编辑器/管理器…） | 40 pass |
| 4 | `test:server` | node:test：**63 例**（迁移、会话、鉴权、限流、内容/留言/统计/在线仓储、内容服务、安全跳转、`'use server'` 守卫、验证器匹配、质量守卫） | 63 pass |
| 5 | `check:boot` | 启动/依赖/环境关键项自检 | 通过 |
| 6 | `check:content` | 8 个 JSON + 22 篇 MDX 的 Zod 严格校验；233 claims / 22 figures / 16 datasets / 4 reversals / 402 键中英一致 | 通过 |
| 7 | `check:claims` | 245+ 文件扫描：裸数字、369 个禁写关键词、19 条禁写清单、`forbidden` 词、arXiv 白名单 | 通过 |
| 8 | `check:actions` | AST 扫描 `app/actions/**`：`'use server'` 文件只允许导出 async function / type / interface（防「Server Action 一调用就 500」复发） | 通过 |
| 9 | `check:fonts` | 字体字符集、分块、`fonts.css`↔清单↔woff2、MDX 标题、50 路由运行时一致性、fallback 指标（6 组守卫） | 通过 |
| 10 | `assets:check` | `public/` 资产与清单：**140 项 OK**（图可解码、尺寸/哈希/CSV 行列/PDF 魔数一致） | 140 OK / 0 WARN / 0 ERROR |

```bash
pnpm install
cp .env.example .env.local   # 至少填 SESSION_SECRET / ADMIN_PASSWORD / IP_SALT
pnpm db:migrate              # 本地 SQLite 迁移（创建 data/csitp2027.db）
pnpm verify                  # 十步全绿
```

### 15.2 浏览器级验收（开发期实测；脚本保存在本地审查目录，不随仓库发布）

| 项 | 结果 |
|---|---|
| axe-core WCAG 2.1 A/AA + best-practice（16 条路由） | **0 violations / 0 nodes** |
| 英文站中文残留（14 条路由正文/标题/描述/OG） | **0 / 14** |
| 390 / 320 宽横向溢出（14 条路由） | **0** |
| `prefers-reduced-motion`（`/research/a-line`） | Waterfall 5/5 行可见、`filter/transform: none` |
| SkipLink | Enter 后焦点到 `main#main-content` |
| 全站地图 → 导览嵌套弹层 | 打开 1 个 dialog；Esc 逐层关闭并把焦点还给触发按钮 |
| `/verify` 真实素材拖入（含同 basename 的 gland/eyelid 掩膜） | 2/2 判"一致"；同 basename 按哈希各归各位 |
| 登录 → 后台 → 新建草稿（v1）→ 编辑（v2）→ 删除测试行 | 通过（E2E，测试数据已清） |
| 字体回退扫描（公开页 + admin + 交互态） | 0 SimSun/NSimSun |
| CSP 注入测试（内联 script / onclick / eval） | 内联与 onclick 被拦；主题/对话框/路由正常；生产控制台 0 CSP violation / 0 hydration error |

> 这些浏览器验收是开发期用 CDP 脚本实测的（脚本与证据在开发者的本地 `_review_20261214/`，未入库，见 [`docs/reports/README.md`](docs/reports/README.md)）。在干净 clone 里可复跑的是 `pnpm verify` 与 `docs/LOCAL_VERIFY.md` 的手工步骤。

---

## 十六、快速开始

**前置要求**

- **Node.js ≥ 24**（实测 24.19.0）与 **pnpm 11**（`packageManager: pnpm@11.7.0`；`corepack enable` 或全局安装）。
- 仅字体管线需要：**Python 3 + fontTools**（`fonts:subset` 默认用一个可配置的 `PYTHON_BIN`，见 `scripts/ts-resolve.mjs` / `docs/FONTS.md`）。
- 仅 `fonts:serif` 采集与浏览器审计需要：**Edge/Chromium + CDP**（默认端口 9222，可用 `CDP_PORT` 覆盖）。
- 无外网依赖：字体、图、CSV、PDF 全部在仓库内；`pnpm install` 之后构建不访问外网（`sharp`、`better-sqlite3` 为原生依赖）。

**本地运行**

```bash
git clone https://github.com/Yao-Shun-Ya/CSITP2027-Web.git
cd CSITP2027-Web
pnpm install
cp .env.example .env.local        # 填 SESSION_SECRET（64 hex）、ADMIN_PASSWORD、IP_SALT（64 hex）等
pnpm db:migrate                   # 初始化 data/csitp2027.db（SQLite，WAL）
pnpm dev                          # http://localhost:3000（开发）
# 或生产模式：
pnpm build && pnpm start          # http://127.0.0.1:3000
```

打开 `/login` 用 `.env.local` 的 `ADMIN_PASSWORD` 登录后台（本地开发建议只在本机监听；`pnpm start` 默认绑 `127.0.0.1`）。

**常用命令**

| 命令 | 作用 |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | 开发 / 生产构建 / 生产启动（`127.0.0.1:3000`） |
| `pnpm verify` | 十步全量门禁 |
| `pnpm test` | `test:server` + `test:components` |
| `pnpm db:migrate` · `db:backup` · `db:restore -- --file <path> --yes` · `db:prune` | 数据库迁移 / 备份 / 恢复 / 清理过期事件（默认保留 90 天） |
| `pnpm assets:copy` · `pnpm assets:check` | 从源工程复制素材并重建清单 / 校验 `public/` 资产（需源工程路径，见 `scripts/copy-assets.ts`） |
| `pnpm fonts:charset` · `fonts:serif` · `fonts:split` · `fonts:subset` | 字体管线（见 §十） |
| `pnpm check:content` · `check:claims` · `check:actions` · `check:fonts` · `check:boot` | 单项守卫（已包含在 verify 里） |

---

## 十七、环境变量

由 `.env.example` 定义（`.env.local` 不入库）：

| 变量 | 必填 | 说明 |
|---|---|---|
| `SESSION_SECRET` | 是 | 64 位 hex；会话令牌 HMAC 密钥。生产必须换新值；轮换会使现有会话全部失效 |
| `ADMIN_PASSWORD` | 是* | 后台口令（与 `ADMIN_PASSWORD_HASH` 二选一；`_HASH` 优先，适合不想把明文写进环境的情况） |
| `IP_SALT` | 是 | 64 位 hex；IP 哈希盐。更换会使既有事件无法再按 IP 聚合 |
| `NEXT_PUBLIC_SITE_URL` | 生产必填 | 站点公开地址（如 `https://example.org`），用于 sitemap / robots / canonical / OG / BibTeX；**必须重建**后生效；未设为回退 `http://localhost:3000` |
| `DATABASE_PATH` | 否 | SQLite 文件路径（默认 `data/csitp2027.db`；生产要求**绝对路径**且不在发布目录内） |
| `DB_BACKUP_DIR` | 否 | 备份目录（`db:backup` / `db:restore` 的安全备份；生产要求绝对路径） |
| `TRUST_PROXY` | 生产建议 `1` | 仅当确实在可信反代（Caddy）之后才设 `1`：按 `X-Forwarded-For` 最后一段识别客户端 IP；未设则忽略转发头（防伪造绕过限流，但所有来源共享限流桶） |
| `PORT` | 否 | 默认 3000（`start` 固定 `-H 127.0.0.1 -p 3000`） |
| `EVENT_RETENTION_DAYS` | 否 | 访问事件保留天数（默认 90） |
| `PYTHON_BIN` | 否 | 字体子集化调用的 Python（venv 或系统 Python，需含 fontTools） |
| `APP_RELEASE` | 否（由 deploy 注入） | 当前发布目录标识；`/api/health` 返回它，发布脚本用它判断「新进程是否真的跑在新 release 上」 |

> `ADMIN_PASSWORD` 与 `ADMIN_PASSWORD_HASH` 都留空时无法登录后台；生产不要使用示例值。`.env.local`、`data/*.db`、备份、`_review_*` 均在 `.gitignore` 中。

---

## 十八、全量脚本

`package.json` 的 `scripts` 一览（`verify` 由下列守卫组成）：

- **开发/构建**：`dev`、`build`、`start`、`typegen`、`typecheck`、`lint`
- **测试**：`test`、`test:server`、`test:components`
- **内容/口径守卫**：`check:content`、`check:claims`、`check:actions`、`check:boot`、`check:fonts`、`assets:check`
- **字体**：`fonts:charset`、`fonts:serif`、`fonts:split`、`fonts:subset`
- **资产**：`assets:copy`（从只读源工程复制图表/CSV/掩膜/PDF，重建 `public/data/manifest.json`；对 `harness_faults.csv` 做本机路径脱敏；不再生成 `.gitkeep`）
- **数据**：`db:migrate`、`db:backup`、`db:restore`、`db:prune`
- **辅助脚本**：`scripts/build-dark-figures.py`（暗色图版生成，含亮像素硬阈值）、`scripts/strip-comments.ts`、`scripts/ts-resolve.mjs`（脚本内路径别名解析）

---

## 十九、部署与运维

生产拓扑：**Caddy（TLS/80/443）→ Next.js（PM2 单实例，127.0.0.1:3000）→ SQLite（WAL）**。完整手册见 [`docs/DEPLOY.md`](docs/DEPLOY.md)（36 KB，含发布、回滚、DB 恢复、健康检查、CSP、缓存、Caddy、首跑清单与演练记录）。

**发布前必做**

1. `NEXT_PUBLIC_SITE_URL` 设为真实域名；`TRUST_PROXY=1`；`DATABASE_PATH` / `DB_BACKUP_DIR` 用绝对路径（放在 `shared/` 下，不在 `releases/` 内）。
2. `shared/.env.local` 配好 `SESSION_SECRET`、`ADMIN_PASSWORD`、`IP_SALT`。
3. 按 `docs/DEPLOY.md` 第十节在预发机预演：首次发布、更新发布（确认 `/api/health` 的 `release` 变了）、回滚、健康失败自动回滚、`db:restore`。

**发布脚本**（`deploy.sh`）做了什么：

- 拉取/构建新 release（`releases/<ts>/`）→ 切换 `current` 软链；
- `pm2 delete` + `APP_RELEASE=<release> pm2 start current/ecosystem.config.cjs`（实测证明仅 `pm2 reload`/`startOrReload` 不会让 PM2 重新解析 `cwd`，旧进程会「报着新 release 实际跑旧代码」）；
- 轮询 `/api/health`，要求 `status=ok && db=ok && dbWritable=true && release === 本次 release`；
- 失败 → 失败目录改名 `<ts>.failed`（保留现场、不参与后续回滚与清理）→ 自动回滚到上一个健康 release → 退出码 1；
- `--rollback` 选择**严格早于当前**的最近健康 release（跳过 `.failed`）；清理只保留 N 个成功发布。

**运维要点**

- 健康检查：`GET /api/health` → `{status, db, dbWritable, checks:{read,integrity,writeLock,writeFile}, migrations, uptimeSeconds, version, release}`；任一失败 503 并写服务端日志。
- 数据库：`pnpm db:backup` 定时备份（cron）；`pnpm db:restore -- --file <backup> --yes` 先校验备份完整性、把旧库连同 `-wal`/`-shm` 一起移走、原子替换、恢复后再校验；若 pm2 正在跑会拒绝（需先 `pm2 stop`，`--allow-online` 可强制但不推荐）。
- 缓存：`/_next/static/*` immutable；`/figures/*`、`/data/*` 7 天 + Last-Modified（Next 对 public 静态文件只认 `If-Modified-Since`）；两个 `manifest.json` `no-cache`；`/api/og` 1h/24h；HTML 无缓存。Caddyfile 与 `next.config.ts` 的规则已对齐（避免二者叠加出 `immutable`）。
- 备份注意：`public/figures` / `data` 的**文件名不能改**（`content/*.json` 按路径引用；改名会让图表/数据表 404）。
- 已实测与未实测（诚实）：**已用真实 PM2 7.1.4 + 真实 Next 16.2.3 演练**发布/回滚/失败自动回滚/跨 `.failed` 回滚/迁移失败回滚/清理（Windows 临时目录 + junction + 等价命令）；**未在真实 Linux 服务器**跑过 `git fetch`/`pnpm install`/软链、`pm2 save`/`startup` 重启接管、Caddy/TLS、真实库迁移与 restore、备份 cron、首次发布失败分支。首跑清单见 DEPLOY §10.2。
- `next dev` 下 CSP 已实测（0 violation、HMR/主题/对话框/路由正常）；生产构建 0 CSP violation、0 hydration error。

---

## 二十、文档索引

| 文档 | 内容 |
|---|---|
| [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md) | 合规与口径红线：19 条禁写、许可与数据边界、技术上的不漂移机制 |
| [`docs/CONTENT_GUIDE.md`](docs/CONTENT_GUIDE.md) | 内容模型与编辑指南：改 claim/图/表/新闻/里程碑；**后台只写 DB、不驱动前台**的说明 |
| [`docs/INTERFACES.md`](docs/INTERFACES.md) | 接口速查：语义 token、ESLint 硬规则、内容层/claims/i18n 接口、组件库、数据层、数据库表、素材与脚本 |
| [`docs/FONTS.md`](docs/FONTS.md) | 字体管线：分块方案、块表、fallback 校准、CLS、守卫、采集经验与重跑时机 |
| [`docs/LOCAL_VERIFY.md`](docs/LOCAL_VERIFY.md) | 本地验证手册：`verify` 十步、手工/浏览器验收步骤、上传服务器前的检查、常见问题 |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | 部署与运维：发布/回滚/恢复/健康检查/缓存/CSP/首跑预演与实测记录 |
| [`docs/reports/`](docs/reports/) | 五份工程记录：第一轮审查与改造 → 第二轮 → 第三轮（深度体检）→ 第四轮（收口）+ 第五轮终审修复 |
| [`docs/licenses/`](docs/licenses/) | 第三方许可：SIL OFL 1.1 全文 + 字体/图版/数据声明 |
| [`SECURITY.md`](SECURITY.md) | 漏洞报告方式、范围、已知防护 |
| [`CITATION.cff`](CITATION.cff) | 引用本网站/源码的元数据 |

---

## 二十一、已知限制与路线图

**上线前待办（非代码缺陷）**

- [ ] 设 `NEXT_PUBLIC_SITE_URL` 为真实域名并重建；`TRUST_PROXY=1`；生产密钥与环境变量；在真实 Linux 走一遍 DEPLOY §10.2。
- [ ] 若需要把仓库公开审计脚本也随仓库发布，可把本地的 axe/CLS/i18n 脚本整理进 `scripts/audit/` 并接 CI。

**性能/体验长尾**

- `en /reversals` 粗体 serif 标题在一次换字时折行（CLS 0.0604，不劣于基线 0.0648）→ 可给粗体加独立 fallback 面。
- `en /login` 字体 218.7 KB（en 页面混入中文触发 `core` 块）；`/admin/analytics` CLS 0.0149（后台图表页）。
- 首页字体 311.7 KB 仍占传输 ~49%（`sans core` 126.7 + `serif core` 69.2）；继续细分的收益递减。

**内容/学术长尾**

- `main-fig01` 图注统计量最多列 3 条，R4（2.21× / 99.07%）未进复制图注（需放宽版式或单列）。
- `mgd-flip-curve` / `mgd-qualitative` 的统计量是相关量而非图内 per-case 值（材料不足，未改）。
- 8 张图的统计量留空（宁缺不错）；要填需先登记对应 claim。
- `stage2-fig10` 图内 "immediate human read" 溢出框属论文原图既有排版（未改位图以保持论文图版原貌）。
- MGD 测试数快照 `541 + 3` 与记录的 `543` 相差 1：站内如实标「待复核」。

**产品/功能可选**

- `/admin/content` 支持新建/编辑/发布/归档/回滚，但**没有删除**；后台写 SQLite、**不驱动前台**（架构如此，页面有说明）。
- PWA 图标只有 `/icon.svg`（无 192/512 PNG）；favicon.ico 与 apple-icon.png 已有。
- 没有顶栏全局搜索（`SiteSearch` 在 404 页，`/figures` 有筛选/搜索；导航靠 12 卷 + 全站地图 + 每卷目录）。

**验证盲区**

- 只在 Chromium/Edge 实测；Safari/Firefox 未测。
- 未做真实读屏（NVDA/VoiceOver）人工验收。
- 真实 Linux 首跑、`pm2 startup`、Caddy/TLS、域名下 HTTPS/CSP 未在本机覆盖。

---

## 二十二、维护手册（改一个数字 / 一张图 / 一篇动态）

**改一个数字**（最常见）

1. 在 `content/claims.json` 找到对应 claim，改 `value` / `display` / `context`（口径）/ `displayEn`（若 `display` 含中文文本）。
2. `pnpm check:claims && pnpm check:content` —— 若某页面写死了旧数字，`check:claims` 会报裸数字；若 `context` 与 `forbidden` 冲突，也会报。
3. 若该数字出现在 `/figures` 图注（`relatedClaims`）或 `/pulse` 时间线，确认展示位置。
4. 改了标题/引文/图注（serif）→ 重跑字体管线：`pnpm fonts:charset && pnpm fonts:serif && pnpm fonts:split && pnpm fonts:subset && pnpm verify`（只改正文可省 `fonts:serif`）。
5. `pnpm build` 后按 DEPLOY 发布。

**加一张图 / 换一张图**

1. 图版与派生表在只读源工程里；`pnpm assets:copy` 会按 `scripts/copy-assets.ts` 的映射复制并生成 `public/data/manifest.json`（需要源工程路径，见脚本顶部）。
2. `pnpm assets:copy`（干跑看清单）→ `--apply`（真写）→ 暗色版 `python scripts/build-dark-figures.py`（可带 `--only <path>`）。
3. 更新 `content/figures.json`（标题/图注/alt/`relatedClaims`）与 `content/datasets.json`。
4. `pnpm assets:check && pnpm check:content && pnpm check:fonts`（新图注有新的 serif 字就要重跑字体）。
5. 图注三行（n/统计量/口径）自动从 `relatedClaims` 推导；**不要**为了填满三行而编数字，缺就显示"未在图注中单列"。

**加一篇动态 / 里程碑**

- 中文 `content/news/<slug>.mdx`，英文同名 `content/news/<slug>.en.mdx`（frontmatter 见 `lib/content/schema.ts` 的 `mdxFrontmatterSchema`，`.strictObject` 会拒绝未知字段）；`draft: true` 或归档状态不公开（404）。
- `pnpm check:content` 会校验 MDX 数量与 frontmatter；标题若含新汉字 → 重跑 `fonts:charset + fonts:serif + fonts:split + fonts:subset`（`check:fonts` 会直接报缺字）。
- 表格用 GFM 语法即可（`remark-gfm` + `MarkdownTable` 自动包可横滚容器）。

**加一条禁写 / 改合规表述**

- `content/compliance.json` 的 `forbidden` 数组（19 条，`forbidden/reason/replacement` 中英）；`check:claims` 会把 `forbidden.zh` 的中文原文当禁写词扫描（声明区本身不扫）；`/compliance` 表格与数量自动更新（文案里 count 用 `fill()`）。
- 改完跑 `pnpm check:content && pnpm check:claims`。

**改后台 / 数据库**

- 迁移放 `db/migrations/000N-*.sql`，`pnpm db:migrate` 应用；测试里 `tests/migrations.test.ts` 覆盖迁移链。
- 后台页面只读服务端 repository；不要在 `app/**` 里 `db.exec`（ESLint 禁止）。

**发布与回滚**：见 [§十九](#十九部署与运维) 与 [`docs/DEPLOY.md`](docs/DEPLOY.md)。

---

## 二十三、许可、引用与致谢

- **代码许可**：[MIT](LICENSE)（© 2026 黄宇普 / Kosun Huang）。
- **字体**：Noto Sans SC、Noto Serif SC、JetBrains Mono —— **SIL OFL 1.1**；子集文件在 `app/fonts/`；许可全文与声明见 [`docs/licenses/`](docs/licenses/)。
- **图版、派生表、掩膜、论文 PDF**：来自项目的研究工件，按站内 `/compliance` 与 [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md) 的边界使用；**不在 MIT 许可范围内**，也未在此重新分发原始数据集。
- **引用**：见 [`CITATION.cff`](CITATION.cff)；站点本身不产生论文 DOI。相关软件/数据工件：`cxr-selective-trust`（Zenodo DOI `10.5281/zenodo.24483387`）、`MGD_Project`（Apache-2.0，DOI 待补）。
- **致谢**：指导教师李杨教授、吴艳副教授；公开数据集与工具的作者（NIH ChestX-ray14、PadChest、Open-i、CAMG 等，详见 `/compliance`）；上游开源项目：Next.js、React、Tailwind CSS、motion、better-sqlite3、Zod、react-markdown、Vitest、fontTools、Noto CJK、JetBrains Mono。

---

<div align="center">

**CSITP2027** · 契约化审计与决策对齐 · 2026

<a href="README.en.md">English README</a> · <a href="docs/reports/">工程记录</a> · <a href="docs/DEPLOY.md">部署手册</a>

</div>
