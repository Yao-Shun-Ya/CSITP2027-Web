# 内容维护指南

> 站点内容分两层：**文件驱动**（前台一律由 `content/*.json` 与 `content/**/*.mdx` 驱动，改完重新部署即可）与**数据库驱动**（后台 `/admin/content` 只写 SQLite `contents` 表）。
> 两者目前**没有桥接**：后台发布/归档不会出现在前台，重新构建也不会；后台页面已如实说明这一点。
> 两者都不允许在组件里直接写数字——数字只属于 `content/claims.json`。

---

## 一、层次与边界

| 层 | 位置 | 谁读它 | 改完怎么办 |
|---|---|---|---|
| 数字 | `content/claims.json` | `lib/claims` | 重新部署（构建期校验） |
| 站点信息 / 导航 / 团队 / 时间线 / 口径 | `content/*.json` | `lib/content` | 重新部署 |
| 新闻 / 里程碑 / 白皮书 | `content/**/*.mdx` | `lib/content` | 重新部署 |
| 图表与数据表元数据 | `content/figures.json` `content/datasets.json` | `lib/content` | 重新部署 |
| 素材文件 | `public/figures/**` `public/data/**` `public/papers/**` | 浏览器 | `pnpm assets:copy --apply` 后重新部署 |
| UI 文案 | `messages/{zh,en}.json` | `lib/i18n` | 重新部署 |
| 后台内容（paper/figure/milestone/news） | SQLite `contents` 表 | `lib/server/repositories/content` | 只写数据库；**不驱动前台**，与 `content/` 无桥接 |

> 后台管理页（`/admin/content`）目前只做 SQLite 的读写与版本记录，前台不读 `contents` 表；改前台内容请改 `content/` 并重新部署。

**解耦红线**：`app/` 只在 Server Component / Action 内 import `lib/server/*`；`components/viz` 与 `components/art` 纯 props、零数据源依赖；`content/` 只被 `lib/content` 与 `lib/claims` 读取。

---

## 二、改数字（最常见也最危险）

**永远只改 `content/claims.json` 一处。**

```json
{
  "id": "calls.six_model_matrix",
  "value": 270324,
  "display": "270,324",
  "unit": "calls",
  "unitLabel": { "zh": "次", "en": "calls" },
  "label":   { "zh": "六模型主矩阵交付 cell", "en": "..." },
  "context": { "zh": "六模型主矩阵完成 270,324 次调用", "en": "..." },
  "source":  "resolve 摘要 / §3.2 / Table 23-24",
  "forbidden": ["全部调用", "含第七模型"]
}
```

改完必须：

1. **同步 `lib/claims/ids.ts`** —— 它是 `ClaimId` 字面量联合类型的唯一来源，与 `claims.json` 双向校验，漏改会抛错。
2. 跑 `pnpm check:claims` —— 确认没有组件写死旧数字。
3. 跑 `pnpm check:content` —— 确认 schema 通过。

**新增 claim**：在 `claims.json` 追加一条，同时在 `ids.ts` 追加同名 id。`forbidden` 里写清这个数字**不能怎么用**，这是防漂移的关键。

**正文里引用数字**用占位符，渲染时由 `expandClaimPlaceholders` 替换：

- `{{claim:calls.six_model_matrix}}` → 「270,324 次」
- `{{claim:calls.six_model_matrix|context}}` → 带口径的完整句

> `content/news/*.mdx`、`content/milestones/*.mdx`、`content/whitepaper/{zh,en}.mdx` **都用了占位符**，渲染路径必须调 `expandClaimPlaceholders`，否则会露出原始占位符。

---

## 三、加一篇新闻

在 `content/news/` 新建 `<YYYY-MM-DD>-<slug>.mdx`：

```markdown
---
title: 标题
date: 2026-12-07
summary: 一句话摘要，用于列表页与 OG 图
category: 研究
lang: zh
status: published
tags:
  - 标签一
  - 标签二
---

正文用 Markdown，不要写 HTML 标签。

数字用占位符：{{claim:calls.delivered_cells|context}}
```

`status: published` 才会进入列表与 `generateStaticParams`。`date` 是**站点发布日**，不是论文发表日。

---

## 四、加一张图

1. 把文件放进 `public/figures/<group>/`（`group` ∈ `main` / `bench` / `stage2` / `mgd`），命名 `<name>.png` 与 `<name>.pdf`。
2. 在 `content/figures.json` 追加一条，`src` 必须与实际路径一致；`alt` 必须是**真正的图像描述**（会被用作 `aria-label`）。
3. 跑 `pnpm assets:copy --apply` 生成缩略图与 `public/figures/manifest.json`（含 SHA-256）。
4. 跑 `pnpm assets:check` 与 `pnpm check:content`。

> **`public/figures/` 与 `public/data/` 的文件名不能改**：`content/figures.json` 与 `content/datasets.json` 按路径引用它们。

---

## 五、加一张数据表

1. CSV 放进 `public/data/csv/`。
2. 在 `content/datasets.json` 追加一条，`columns[].key` 必须能在 CSV 表头里找到（`pnpm assets:check` 会逐列核对）。
3. 跑 `pnpm assets:copy --apply` 与 `pnpm assets:check`。

---

## 六、改 UI 文案

`messages/zh.json` 与 `messages/en.json` 是扁平 key（如 `home.hero.title`），**两文件必须逐键对应**，键集合不一致由 `pnpm check:content` 拦住。

> 白皮书与新闻的正文属于**内容**，不放进 `messages/`：内容与文案分离，改一处数字不用改四份 TSX。

---

## 七、改口径或状态（最严肃）

任何涉及「已发表 / 已录用 / 已提交 arXiv / 临床准入 / 预注册 / 伦理批准 / 团队专业构成」的改动：

1. **先读** `D:\CSITP2027\01_Research_Foundation\03_Claim_Audit\01_申报书事实核验表.md` 的统一口径表与 19 条禁写清单。
2. 更新 `content/compliance.json` 的 `statements` 与 `forbidden`。
3. 更新 `docs/COMPLIANCE.md`。
4. 跑 `pnpm check:claims` 确认没有引入禁写表述。

**不要**为了页面好看而放宽口径：口径合规是本项目的最高风险项。

---

## 八、改完后的检查

```powershell
pnpm verify     # typecheck + lint + test:components + test:server + check:boot + check:content + check:claims + check:actions + check:fonts + assets:check（十项）
pnpm build      # 31 个 app path 必须全部编译通过（以 .next/app-path-routes-manifest.json 为准）
```

两项都过再提交。
