# 本地验证清单

> 本地**不挂 pm2**。这里只验证构建产物与运行行为；pm2 与 Caddy 配置见 `docs/DEPLOY.md`。

---

## 一、一次性准备

```powershell
cd D:\CSITP2027\09_Web

# 装包（本机需要走 17890 代理）
$env:HTTPS_PROXY='http://127.0.0.1:17890'; $env:HTTP_PROXY=$env:HTTPS_PROXY
pnpm install
Remove-Item Env:HTTPS_PROXY, Env:HTTP_PROXY

# 环境变量
Copy-Item .env.example .env.local
# 然后编辑 .env.local，至少填 SESSION_SECRET / ADMIN_PASSWORD / IP_SALT / NEXT_PUBLIC_SITE_URL
# 生成密钥：node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 数据库
pnpm db:migrate
```

预期：迁移输出 `Applied migrations: 0001_content, 0002_guestbook, 0003_analytics`；再跑一次输出 `No pending migrations.`。

---

## 二、静态关

```powershell
pnpm verify
```

`verify` = `typecheck && lint && test:components && test:server && check:boot && check:content && check:claims && check:actions && check:fonts && assets:check`，**十项全绿**才算过。逐项含义：

| 命令 | 拦什么 |
|---|---|
| `typecheck` | 类型错误（含 `noUncheckedIndexedAccess`） |
| `lint` | 裸色值、`framer-motion`、`dangerouslySetInnerHTML`、未用变量；`--max-warnings 0` |
| `test:components` | 组件测试 40 个、13 个文件（Vitest：复制播报、计数动画、筛选组、reduced-motion、反转卡、SealRail、SkipLink、Waterfall、时间元素、哈希验证器、内容管理台等回归守卫） |
| `test:server` | 数据层与接口测试 63 个（`node --test`：迁移/会话/鉴权/限流/仓储/在线/内容服务/安全跳转/校验器匹配/Server Action 守卫/质量守卫） |
| `check:boot` | **启动链**：根布局是否 import `globals.css`、`globals.css` 是否消费 Tailwind 4、构建产物里是否有含 token 的 CSS。漏了全局样式时页面仍返回 200，只有这一项能拦住 |
| `check:content` | content JSON 的 zod 校验、MDX frontmatter、素材存在性、claim 引用完整性 |
| `check:claims` | **裸数字字面量**、禁写模式（arXiv 编号、临床准入、9 类故障、旧测试数等）与 claims 的 `forbidden` 关键词，命中即失败（已核实的外部预印本 `arXiv:2611.04099` 是唯一例外） |
| `check:actions` | **`'use server'` 导出约束**：`app/actions/**` 下带该指令的文件只许导出 async 函数与类型，防止「静态门禁全绿、一调用 Server Action 就 500」复发 |
| `check:fonts` | **字体字符集 / 分块与文案漂移**：内容字符不在 sans 块覆盖内、块归属或 `fonts.css`↔清单↔woff2 不一致、运行时触发兜底块、MDX 标题字符不在 serif 可用块内，均失败。见 `docs/FONTS.md` |
| `assets:check` | 素材 SHA-256 与 manifest 一致、CSV 表头与声明列匹配、影像三层 stem 对齐 |

> ⚠️ **样式没生效的症状**：`pnpm dev` 后页面能看到文字，但布局全丢——导航竖排、卡片没圆角没阴影、图片按原始尺寸撑开。这不是"没渲染"，是全局 CSS 没被引入。先跑 `pnpm check:boot` 定位。

---

## 三、动态关

```powershell
pnpm dev     # http://localhost:3000
```

> ⚠️ **必须用 `http://localhost:3000`，不要用 `http://127.0.0.1:3000`。**
> Next 16 默认把 `127.0.0.1` 与 `localhost` 视为不同 origin，会以 cross-origin 为由拦掉
> `/_next/webpack-hmr`；HMR 通道一断，客户端不水合，而首屏组件在入场动画里等挂载，
> 页面就是**整片空白**（控制台只有一条不显眼的 WebSocket 报错）。
> 已在 `next.config.ts` 的 `allowedDevOrigins` 里放行 `127.0.0.1` / `localhost` / 局域网 IP，
> 但仍建议统一用 `localhost`，避免与生产行为产生差异。

逐页过一遍。**重点验交互**：

| 页面 | 要验的行为 |
|---|---|
| `/` | Hero 文字先绘、WebGL 不阻塞首屏；「分母透视」五个刻度悬停显示口径与禁止用法 |
| `/reversals` | **四个滑块/开关拖动时不掉帧**（`useMotionValue`，零 React 重渲染）；R1 方格网格随滑块点亮且颜色只有少数几种；R2 阈值竖线移动；R3 双面板游标同步；R4 切换时双环跳变 |
| `/figures` | 22 张图分组筛选、搜索、图/数据视图切换、灯箱放大、PNG/PDF 下载 |
| `/artifacts` | DOI 一键复制、包结构树逐层展开、三个 PDF 可下载 |
| `/verify` | 拖文件算 SHA-256 并逐行打勾；「用示例清单试跑」可跑通；标注区分「源文件哈希」与「落地文件哈希」 |
| `/pulse` | SSE 在线数实时；断开后显示「实时连接不可用」+ 重试按钮；数据库未初始化时降级为空态 |
| `/guestbook` | 提交后进入待审核；连续 6 次提交第 6 次应被限流提示；表情回应乐观更新 |
| `/research/a-line` `/research/b-line` | B 线影像三层叠加对比器的图层滑块与三态切换 |
| `/compliance` | 19 条禁写清单表格完整 |
| `/admin` | 未登录跳 `/login`；登录后四个后台页可用；内容发布/归档/版本回溯（只写 SQLite，不与前台 `content/` 桥接）；留言审核；看板出数 |

**还要验**：
- 亮/暗主题切换（右上角），全站无色块错乱
- 系统开启「减少动态效果」后动效退化、Canvas 停帧
- 浏览器控制台无报错

---

## 四、生产关

```powershell
pnpm build
pnpm start    # http://localhost:3000
```

预期 `build` 输出 **31 个 app path** 全部编译通过（以 `.next/app-path-routes-manifest.json` 为准：19 个页面、4 个 API、6 个元数据/图标路由（sitemap / robots / manifest / icon.svg / favicon.ico / apple-icon.png）、2 个错误边界）。生产模式下额外检查：

- `/sitemap.xml`、`/robots.txt`、`/manifest.webmanifest` 可访问
- `/api/og?title=测试` 返回 1200×630 图片
- `/api/health` 返回 200 与 `{"status":"ok","db":"ok",...}`
- 页面源码里 JSON-LD 存在且合法：全站基础块为 `WebSite` / `Organization` / `Person`，子页加 `BreadcrumbList`，`/team` 加 `ItemList`，新闻详情加 `NewsArticle`；不含 `ScholarlyArticle`、`datePublished`/DOI/期刊名
- Server Actions 正常（留言提交、表情回应、后台操作）

---

## 五、已知降级与限制

| 项 | 说明 |
|---|---|
| 中文字体 | 站点用本地字体（`app/fonts/`，构建不依赖外网）：sans / serif 按 `unicode-range` 分块（`scripts/split-fonts.mjs` 生成 `app/fonts/fonts.css` 与块文件）；mono 是单文件拉丁（JetBrains Mono），同样在 `fonts.css` 里手动 `@font-face`（全站已无 `next/font` 调用；三族 fallback 中 sans/serif 用 Arial + size-adjust，mono 用本地等宽 Consolas 等，见 `docs/FONTS.md` §四）。新增中文文案（尤其标题/引文）后要重跑字体管线，否则新字会静默回退到系统字体；命令、前置与守卫见 `docs/FONTS.md` |
| 站点图标 | `app/icon.svg`（Next 注入 `<link rel="icon">` 与 manifest `icons`）、`app/favicon.ico`（16+32 两帧，`/favicon.ico` 200）、`app/apple-icon.png`（180×180）。新增图标路由后 app path 计数 +2（→ 31）。若还要 PNG 图标，放入 `public/icons/` 并同步更新 `app/manifest.ts` |
| 影像哈希 | `public/data/manifest.json` 里影像的 SHA-256 记录的是**落地文件**（JPG 被重编码），与源文件哈希不同；图表与 CSV 的哈希等于源文件哈希。`/verify` 页已区分标注 |
| 团队仓库链接 | 四个仓库链接均已填：`cxr-selective-trust`、`MGD_Project`、`Xian-Er-Yi-Jian-Web`（2026-12-16 核实）、`CSITP2027-Web`（本站源码） |
| 数据库未初始化 | `/pulse`、`/guestbook`、后台各页都会降级为空态而非 500 |

---

## 六、上传服务器前的检查

```powershell
pnpm verify          # 十项全绿
pnpm build           # 31 个 app path 编译通过（以 .next/app-path-routes-manifest.json 为准）
git status           # 确认没有把 .env.local / *.db 带进提交
```

然后按 `docs/DEPLOY.md` 第四节首次部署。
