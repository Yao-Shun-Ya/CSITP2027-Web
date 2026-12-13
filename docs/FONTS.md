# 字体管线（CJK 子集化）

> 一句话：本站的中文字体是**按站点实际字符集裁过的本地文件**，不是 Google Fonts 的分片。
> 改文案之后如果忘了重跑管线，新字符会**静默回退到系统字体**（同段文字出现两种字形），
> 所以有一条自动检查 `pnpm check:fonts` 挂在 `pnpm verify` 里。

---

## 一、为什么不用 Google Fonts

早期实现用 `next/font/google` 拉 Noto Sans SC / Noto Serif SC。实测（4G 限速，首页）：

| 指标 | Google Fonts 分片 | 本地子集化 |
|---|---:|---:|
| 字体请求数 | **22 个 woff2** | **2 个 woff2**（+1 个等宽拉丁） |
| 字体传输量 | **1287 KB** | **约 867 KB** |
| 占整页传输量 | **83%** | 约 47% |
| 构建期是否依赖外网 | **是**（下载字体） | 否 |

根因不是"分片策略错"，而是**分片粒度和本站字符集不匹配**：
本站全部文案只有约 **1,500 个唯一字符（CJK 约 1,170）**，却被摊到二十多个 ~58 KB 的分片里，
每片只命中十几个字，剩下的都是白带的。

## 二、产出文件

| 文件 | 大小 | 用途 | 变量轴 |
|---|---:|---|---|
| `app/fonts/noto-sans-sc-subset.woff2` | ~376 KB | 正文（`--font-noto-sans`） | wght 100–900 |
| `app/fonts/noto-serif-sc-subset.woff2` | ~490 KB | 标题（`--font-noto-serif`） | wght **200–900** |
| `app/fonts/jetbrains-mono-latin.woff2` | ~40 KB | 数字/DOI/哈希/代码（`--font-jetbrains-mono`） | wght 100–800 |
| `app/fonts/charset.txt` | ~4 KB | 字符集清单（UTF-8 文本），管线与守卫的共同输入 | — |

三份字体都是 **variable font**，一份文件覆盖全部字重，所以不需要为 400/700 各出一份。

> ⚠️ Serif 的变量轴下界是 **200**（Noto Serif SC 本身没有 100 档）。
> `app/fonts/index.ts` 里的 `weight: '200 900'` 必须与之一致，否则 `next/font` 会报 weight 不匹配。

## 三、管线（两步）

```powershell
cd D:\CSITP2027\09_Web

# 1) 扫字符集：content/ + messages/ + app/ components/ lib/ 源码
pnpm fonts:charset

# 2) 子集化：需要 python + fonttools + brotli
#    python -m pip install fonttools brotli
$env:PYTHON_BIN = "C:\path\to\python.exe"   # 可选，默认 python
pnpm fonts:subset
```

**前置字体文件**（Windows 自带）：

- `C:\Windows\Fonts\NotoSansSC-VF.ttf`（16.9 MB）
- `C:\Windows\Fonts\NotoSerifSC-VF.ttf`（24 MB）

子集化后合计约 **867 KB**（原 40.9 MB 的 2.07%）。

**这不是构建期步骤。** 产出要提交进仓库，构建不依赖 Python、也不依赖外网。

## 四、什么时候必须重跑

满足任一条就要重跑（`pnpm check:fonts` 会替你把关）：

- 新增/修改了中文文案（`content/**`、`messages/**`、组件里的硬编码中文）
- 新增了字符（例如引入箭头 `→`、`≥`、`×` 这类符号）
- 改动了 `scripts/collect-charset.ts` 里的兜底字符集

不重跑的后果：**不会报错**。新字符在浏览器里回退到 `Microsoft YaHei` / `宋体`，
和相邻的 Noto 字形粗细、字面高度都不一样，在标题上尤其刺眼。

## 五、守卫

```powershell
pnpm check:fonts
```

逻辑：重新扫一遍内容里的所有字符，检查是否都在 `charset.txt` 里；有缺就列出
**缺哪个字 + 第一次出现在哪个文件第几行**，并以退出码 1 失败。

已挂进 `pnpm verify`（8 项之一）。

## 六、已知取舍

1. **不做 `unicode-range` 分片**：整份子集一个文件，小页面（如 `/login`）会多下载一些用不到的字节。
   实测首页/内容页收益远大于此；再切分会让 `@font-face` 变多、维护成本上升，暂不做。
2. **不做 preload**：单文件 376–490 KB，preload 会跟首屏抢带宽。
   靠 `display: swap` + `next/font` 自动生成的 `size-adjust` 回退字体控制 CLS
   （实测首页 CLS **0.002**）。
3. **兜底字符集只覆盖常见标点/符号/希腊字母**：如果以后要写甲骨文、生僻姓氏、emoji，
   需要在 `scripts/collect-charset.ts` 的 `FALLBACK` 里补，然后重跑。
   emoji 建议继续留给系统 emoji 字体，不要塞进 CJK 子集。

## 七、许可

- Noto Sans SC / Noto Serif SC：**SIL Open Font License 1.1**（可自托管、可子集化、可商用）
- JetBrains Mono：**SIL Open Font License 1.1**

站内 `/compliance` 页与页脚已声明字体许可，改字体时别忘了同步那两处。
