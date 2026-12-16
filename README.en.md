<div align="center">

<img src="docs/assets/screenshots/home-light.webp" alt="CSITP2027 website home page (light theme)" width="900" />

<h1>CSITP2027 · Contractual Auditing &amp; Decision Alignment</h1>

<p><b>Project website and reproducibility gateway for “Contractual Auditing and Decision-Alignment Training for Medical Imaging AI Before Clinical Translation”</b></p>

<p>
  <a href="https://github.com/Yao-Shun-Ya/CSITP2027-Web"><img src="https://img.shields.io/badge/GitHub-CSITP2027--Web-181717?style=flat-square&logo=github" alt="GitHub" /></a>
  <img src="https://img.shields.io/badge/Next.js-16.2.3-black?style=flat-square&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19.2.4-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.1-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A524-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/pnpm-11.7-F69220?style=flat-square&logo=pnpm&logoColor=white" alt="pnpm" />
  <img src="https://img.shields.io/badge/License-MIT-yellow?style=flat-square" alt="MIT" />
  <img src="https://img.shields.io/badge/Language-%E4%B8%AD%E6%96%87%20%2F%20English-0f766e?style=flat-square" alt="中文 / English" />
</p>

<p><a href="README.md"><b>中文 README →</b></a></p>

</div>

---

> This is the English mirror of [`README.md`](README.md). The Chinese README is the primary
> document; numbers and commands are kept identical in both.

## 1. What this is

The official website and reproducibility gateway of the **CSITP2027** undergraduate
innovation project (*Contractual Auditing and Decision-Alignment Training for Medical
Imaging AI Before Clinical Translation*). It is **not** a promotional page. It does
three things:

1. **States the preconditions of every conclusion** — the denominator, the control, the
   operating point and the output contract. Four "reversals" (change one of those and the
   conclusion flips) are implemented as hands-on labs.
2. **Makes every key number traceable** — all key numbers on the site come from
   `content/claims.json` (233 claims, each with scope and source) and are rendered by
   `lib/claims`. Build-time guards reject bare numeric literals and 369 forbidden phrases.
3. **Lets a third party verify things locally** — `/verify` computes SHA-256 in the
   browser (WebCrypto in a Web Worker) and compares against the 56-item on-site material
   manifest; files never leave the machine. The release package's 218 `SHA256SUMS`
   entries are checked locally with `sha256sum -c`.

> **Boundaries first**: this project does **not** involve clinical clearance or clinical
> outcomes; the three papers are **unpublished manuscripts, not yet submitted, with no
> preprint ID**; of the four reversals, **two are validated on all six models and two on a
> subset of checkpoints**; the selective-trust framework **failed validation** (max 9.3%
> coverage under a 5% risk budget); the MGD pre-registered criteria are **C1 FAIL / C2
> PASS / C3 FAIL (H0 not rejected)**. See `/compliance` and
> [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md).

| Item | Value |
|---|---|
| Project | Contractual Auditing and Decision-Alignment Training for Medical Imaging AI Before Clinical Translation |
| Type | Undergraduate Innovation Training Program (China) |
| Lead | Kosun Huang (黄宇普) · [ORCID 0009-0006-1226-8145](https://orcid.org/0009-0006-1226-8145) |
| Advisors | Prof. Li Yang, Assoc. Prof. Wu Yan |
| Period | 2027-01-01 — 2028-12-31 (24 months) |
| Application | Online submission 2026-11-24; as of 2026-12-07 in departmental selection / public-notice stage |
| Version | `0.1.0` (content updated 2026-12-16) |
| Related repos | [`cxr-selective-trust`](https://github.com/Yao-Shun-Ya/cxr-selective-trust) (CPU-only audit toolkit; Zenodo DOI `10.5281/zenodo.24483387`) · [`MGD_Project`](https://github.com/Yao-Shun-Ya/MGD_Project) (meibomian-gland segmentation platform; Apache-2.0) |
| This repo | `CSITP2027-Web` (MIT) |

> The site is **not yet deployed publicly**; `NEXT_PUBLIC_SITE_URL` defaults to a local
> preview URL. Set a real domain and rebuild before release (see §11 / `docs/DEPLOY.md`).
> Screenshots in this README are real renders of the local production build.

## 2. Design stance: put the scope on the table

The visual metaphor is **“reading lightbox × contract dossier”**: dark surfaces like a
viewing room, warm paper for archived volumes. Twelve independent volumes (each cover says
what it answers, who it suits, how long it takes, and which volumes relate) instead of one
long page. Three rules, enforced in code:

| Rule | Where it lives |
|---|---|
| One source for numbers | `content/claims.json` → `lib/claims` (`formatClaim` / `getClaim` / `claimContext`) → pages; `scripts/check-claims.ts` blocks bare numeric literals in components and scans 369 forbidden phrases. |
| Scope travels with the number | Every claim carries `context` (including a “scope: …” note) and `forbidden`; `/compliance` lists 19 forbidden statements with reasons and safe replacements; the three caption rows (*n / statistics / scope*) are derived from `relatedClaims`. |
| Falsifiable and self-verifiable | `/verify` computes hashes in-browser; `/figures` lets you copy a caption or jump to the derived table; `/artifacts` explains the release tree and the two manifests; `/pulse` records every scope change. |

**Honesty is a feature**: negative results (selective-trust failed; MGD pre-registered
criteria C1/C3 failed), pending items (MGD test count `541 + 3` vs recorded `543`, one
short, pending review), and things not claimed (architecture comparisons say “no
significant gain detected”, never “no difference”) are shown prominently.

## 3. The 12 volumes

| Vol. | Route | Question it answers | What you can do |
|---|---|---|---|
| 00 | `/` | Overview: what kind of dossier is this? | Window/level "lightbox" (a programmatically drawn chest schematic, **not** a patient image), crosshair, three-sentence conclusion strip, three key numbers, margin notes |
| 01 | `/research` · `/research/a-line` · `/research/b-line` | Two research lines, four preconditions, call ledger, four reversals | Reading path, chain cards, call-count accounting (270,324 / 326,830 …), silent-failure scatter (log axis + quadrant), B-line conclusion |
| 02 | `/reversals` | Why does one number flip when the scope changes? | Four interactive labs (R1–R4) with sliders/switches, live readouts, keyboard-operable and screen-reader announced |
| 03 | `/figures` | Where are the figures and derived tables behind each conclusion? | 22 figures (main 7 / benchmark 3 / stage2 10 / MGD 2), group filter + search, figure/data views, light/dark plates, copy caption, derived tables, never guessed missing fields |
| 04 | `/artifacts` | What can a third party check item by item? | Three-step reproduction (download → verify → run), two manifests (56 on-site assets / 218 release `SHA256SUMS`), release tree, module list, paper PDFs, licence & DOI table (4 repos) |
| 05 | `/verify` | Can I verify without installing anything? | Drag/select a file → SHA-256 in-browser → compare with the 56-item manifest; example run; "the ten rules above"; explicitly not the 218-entry release manifest |
| 06 | `/pulse` | What happened recently, and how many people are reading? | Activity timeline (content events + next steps), live "reading now" via SSE, scope-change log |
| 07 | `/milestones` | Where are we, what is next? | Four milestones (MDX), submission schedule table, mid-term and closure criteria |
| 08 | `/team` | Who is doing what? | Lead, advisors, members and roles (student IDs masked as `***`) |
| 09 | `/news` · `/news/[slug]` | Process notes and announcements | 6 bilingual stories (12 MDX), GFM tables/code, drafts/archived hidden |
| 10 | `/guestbook` | Visitor feedback | Moderate-before-publish messages (5 / 10 min per visitor), reactions, approved messages |
| 11 | `/compliance` | What must not be written, and why? | 19-row forbidden table (banned / reason / safe replacement), BibTeX & plain-text citations, licence and data boundaries |
| — | `/login` · `/admin` · `/admin/content` · `/admin/feedback` · `/admin/analytics` | Admin | Password login (5 / 15 min), overview, content drafts (create/edit/publish/archive/rollback), moderation queue, visit analytics |

Fully bilingual (Chinese default, English via `csitp-lang` cookie): UI strings in
`messages/{zh,en}.json` (402 keys, parity enforced), content in `{zh,en}` fields or
`.en.mdx`. English pages contain no Chinese residue (0/14 routes measured).

## 4. Screenshots

| Home (light) | Home (dark) |
|---|---|
| ![home light](docs/assets/screenshots/home-light.webp) | ![home dark](docs/assets/screenshots/home-dark.webp) |

| Figure library | A-line: silent-failure scatter |
|---|---|
| ![figures](docs/assets/screenshots/figures.webp) | ![scatter](docs/assets/screenshots/research-a-line.webp) |

| Verifier (after dropping a real asset) | Compliance: 19 forbidden statements |
|---|---|
| ![verify](docs/assets/screenshots/verify.webp) | ![compliance](docs/assets/screenshots/compliance.webp) |

| Artifacts & engineering | Reversal labs |
|---|---|
| ![artifacts](docs/assets/screenshots/artifacts.webp) | ![reversals](docs/assets/screenshots/reversals.webp) |

| News (bilingual) | Mobile (390 px) |
|---|---|
| ![news](docs/assets/screenshots/news.webp) | ![mobile home](docs/assets/screenshots/mobile-home.webp) |

| Admin content manager (new draft + list + inline edit) |
|---|
| ![admin content](docs/assets/screenshots/admin-content.webp) |

All screenshots are local production-build renders (1440×900 / 390×844); files live in
[`docs/assets/screenshots/`](docs/assets/screenshots/).

## 5. Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 16.2.3** (App Router, Turbopack) | Server Components + small client islands; `proxy.ts` is the Next 16 middleware (Node.js runtime) |
| UI | **React 19.2.4** · **TypeScript 5.9** | Strict types; `next typegen` + `tsc --noEmit` |
| Styling | **Tailwind CSS 4.1** (`@theme` + `@utility`) | All semantic tokens live in `app/globals.css`; ESLint forbids raw colour literals in components |
| Motion | **motion** (`motion/react`) | Reveal/stagger/page transition; motion budget; `prefers-reduced-motion` handled in CSS + JS |
| Fonts | Self-hosted subsets: Noto Sans SC, Noto Serif SC, JetBrains Mono | 54 `unicode-range` chunks + mono; built with fontTools; **no external font CDN** |
| Charts | Hand-written SVG (`components/viz`) | No chart library at runtime; only small hover/keyboard interactivity |
| Database | **better-sqlite3 12** (WAL) | Guestbook, reactions, visit events, presence, content drafts/revisions, audit log; migrations 0001–0003 |
| Validation | **Zod 4** (`z.strictObject`) | Strict validation for all `content/**` JSON and MDX frontmatter |
| Markdown | **react-markdown 10** + `remark-gfm` + `rehype-sanitize` | News/milestones/whitepaper; tables wrapped in a focusable scroll container |
| Security | Own HMAC sessions, per-request CSP nonce, rate limits, scrypt password | See §10 |
| Tests | **Vitest 5** (components, jsdom+RTL) · **node:test** (server/guards) | 40 + 63 tests; see §12 |
| Deployment | **PM2** (single instance) + **Caddy** (TLS/reverse proxy) | App binds `127.0.0.1:3000` only |

Deliberately absent: UI kit beyond our own primitives, chart library, ORM, third-party
analytics, Google Fonts, image CDN, `dangerouslySetInnerHTML` (ESLint-enforced).

## 6. Architecture

```mermaid
flowchart TB
  subgraph Visitor["Visitor browser"]
    B[Pages / client islands]
    W[Web Worker<br/>SHA-256]
  end
  C["Caddy<br/>TLS · reverse proxy · cache headers"] --> P["proxy.ts<br/>per-request CSP nonce · /admin session check"]
  P --> N["Next.js 16 App Router<br/>127.0.0.1:3000"]
  N -->|"RSC render"| S["Server Components"]
  S --> CC["lib/content<br/>Zod strict · React.cache"]
  S --> CL["lib/claims<br/>formatClaim / scope / forbidden"]
  CC --> F[("content/*.json + MDX")]
  CL --> F
  N --> API["/api/track · /api/presence (SSE) · /api/og · /api/health"]
  API --> DB[("SQLite · WAL<br/>better-sqlite3")]
  N --> ADM["/admin/*<br/>guestbook moderation · content drafts · analytics"]
  ADM --> DB
  B -->|"POST events / SSE presence"| API
  B -->|"local file"| W
  W -->|"hash compare"| M[("public/data/manifest.json<br/>56 on-site assets")]
```

Three separated data paths:

1. **Public pages** read only `content/` (JSON + MDX) and `public/` (figures, CSV, PDFs).
   They do not need the database and keep working when it is unavailable.
2. **Dynamic features** (`/api/track`, `/api/presence`, guestbook, reactions, admin) read
   and write SQLite. Admin content drafts **only write to the database and do not drive
   the public site** — public content is file-driven (documented in
   `docs/CONTENT_GUIDE.md` and on the admin page itself).
3. **Verification** happens entirely in the browser against
   `public/data/manifest.json`; the 218-entry release checksums are checked locally with
   `sha256sum -c` (see `/artifacts`).

Three key guards: `proxy.ts` verifies the admin session **before** rendering and injects
a per-request CSP nonce; page rendering validates content with Zod and formats numbers via
`lib/claims`; the `pnpm verify` gate (10 steps) runs typecheck, lint, 40 + 63 tests and six
content/guard checks.

## 7. Repository layout (abridged)

```text
app/            App Router: (site) 12 volumes · (admin) · actions · api · fonts · layout.tsx · globals.css · manifest/robots/sitemap · login
components/     dossier (folio skeleton, SealRail, HeroLightbox, Onboarding…) · viz (SVG charts, DataTable) · art · layout · sections · media · markdown · motion · ui
content/        claims.json (233) · compliance.json (19) · figures.json (22) · datasets.json (16) · reversals.json (4) · site/team/timeline · news (12 MDX) · milestones (8) · whitepaper
lib/            claims · content · folio · i18n · security · seo · verify · shared · server (db, repositories, services, auth, session, rate-limit)
db/migrations/  0001–0003 SQL
messages/       zh.json / en.json (402 keys, parity checked)
public/         figures (PNG/PDF/dark WebP) · derived CSVs · masks · manifests · paper PDFs (~14 MB)
scripts/        font pipeline, asset copy/check, claims/content/actions/boot guards, migrate/backup/restore/prune
tests/          13 server test files (63 tests) · components/ (40 tests)
docs/           COMPLIANCE · CONTENT_GUIDE · INTERFACES · FONTS · LOCAL_VERIFY · DEPLOY · reports/ · assets/ · licenses/
deploy.sh · ecosystem.config.cjs · Caddyfile · README.md · README.en.md · LICENSE · CITATION.cff · SECURITY.md
```

There are **no barrel `index.ts` files** under `components/`: everything is deep-imported
so a route never ships components it does not use.

## 8. Content and the number-scope system

| File | Count | Purpose |
|---|---|---|
| `content/claims.json` | **233** | Every key number: label, display (optional `displayEn`), value, unit, `unitLabel{zh,en}`, `context{zh,en}` (scope), source, forbidden |
| `content/compliance.json` | 19 forbidden + statements | Banned wording / reason / safe replacement, citations (BibTeX), licences, data boundaries |
| `content/figures.json` | 22 | Captions, sources, alt, `relatedClaims` (drives the three caption rows) |
| `content/datasets.json` | 16 | Derived tables: columns, row count, file, source |
| `content/reversals.json` | 4 | R1–R4 lab parameters and readouts |
| `content/news/*.mdx` · `milestones/*.mdx` · `whitepaper/` | 12 + 8 + 2 | Bilingual MDX (`x.mdx` + `x.en.mdx`) |
| `messages/{zh,en}.json` | 402 keys | UI copy; key parity enforced |

Numbers enter pages only through `lib/claims` (`formatClaim`, `claimContext`).
`scripts/check-claims.ts` rejects bare numeric literals in non-claim files, scans 369
forbidden phrases (e.g. "published", "submitted to arXiv", "clinical clearance
validated", "9 fault classes", "535 tests", "all three papers pre-registered"), checks each
claim's `forbidden` words, and enforces an allow-list for third-party arXiv IDs (only the
verified `arXiv:2611.04099`). `scripts/check-content.ts` runs Zod strict validation, key
parity, cross-references and counts.

**Scope red lines (summary)**: three papers unpublished / not submitted / no preprint ID;
two of four reversals fully replicated, two on a subset of checkpoints; selective-trust
failed (9.3% max coverage); MGD pre-registration C1 FAIL / C2 PASS / C3 FAIL, H0 not
rejected; architecture comparison says "no significant gain detected" for SegResNet and
AttentionUNet, never "no difference" or "QWK improved on every architecture"; no clinical
clearance or outcomes; call-count accounting strictly separated (270,324 / 326,830 /
351,329 …); MGD-1K images/weights not redistributed; CAMG public samples only.

## 9. Design system

- **Semantic tokens only**: colours, radii, shadows, motion durations and fonts are
  declared in `app/globals.css`; components use `bg-surface`, `text-fg-muted`,
  `border-line`, `text-brand`, … ESLint forbids `#hex`/`rgb()` in `app/**` and
  `components/**` (except `app/manifest.ts` PWA colours).
- **Two themes**: light (`:root`, paper + ink) and dark (`.dark`, viewing-room blue-grey);
  `<html class="dark">` is set by a pre-paint inline script (localStorage `csitp-theme`,
  then cookie, then `prefers-color-scheme`), no flash.
- **Type**: Noto Sans SC for body, Noto Serif SC for headings/quotes/captions, JetBrains
  Mono for numerals and folio labels (`label-num` + `tabular`); fixed type scale; no text
  under 12 px anywhere, including SVG ticks.
- **Plates**: 22 light figures + 22 dark variants (`*_dark.webp`, generated by
  `scripts/build-dark-figures.py`: background-aware inversion / highlight compression with
  a hard `>200`-bright-pixel ≤10% threshold); `ThemedImage` switches on `<html class="dark">`
  with a CSS-only reveal (no `onLoad` dependency).
- **Motion**: at most one canvas + one WebGL scene at a time; reduced-motion renders the
  final state directly; no infinite decorative loops.
- **Components**: `ui` primitives, `dossier` folio skeleton, `viz` prop-only charts and
  `DataTable` (per-column `wrap`), `art` logo/background/Ruler/glyphs, `motion`.
- **Design intent** is documented in the code comments and the `docs/reports/` engineering
  logs (Chinese).

## 10. Security and privacy

| Area | What the site does |
|---|---|
| Admin auth | `/admin` is gated in `proxy.ts` **before** rendering: the `csitp_session` token is HMAC-SHA256 signed and expiry-checked; forged/expired → 307 `/login?next=…`, no admin HTML streamed; `next` is validated against an allow-list (no control chars, backslashes, `//`, or external URLs; ≤512 chars) |
| Password | `ADMIN_PASSWORD` (or `ADMIN_PASSWORD_HASH`) → scrypt derivation with `timingSafeEqual`; login rate limit 5 / 15 min |
| Session | 8 hours; `HttpOnly`, `SameSite=Lax`, `Secure` in production |
| CSP | Per-request nonce: production `script-src 'self' 'nonce-…'` (no `unsafe-inline` / `unsafe-eval`); `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob:`; `font-src 'self'`; `object-src 'none'`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'`. Inline scripts only `THEME_INIT` + 3 JSON-LD blocks, all with the nonce |
| Headers | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, HSTS |
| Body limits | `/api/track`, `/api/presence` ≤ **8 KB** (Content-Length pre-check + streaming fallback), 413 otherwise; rate limit before parsing |
| Rate limits | login 5/15 min; guestbook 5/10 min; reactions 30/min; track 60/min; presence heartbeat token bucket (10 / 60 s); `/api/og` 60 burst / 1 per s; SSE max 50 connections |
| IPs & privacy | Raw IPs are never stored: events keep `sha256(ip + IP_SALT)`; no third-party analytics/ads/fonts/scripts/CDN. `TRUST_PROXY` is off by default (X-Forwarded-For ignored unless set to `1` behind Caddy) |
| Content safety | Markdown sanitized (`rehype-sanitize`); `dangerouslySetInnerHTML` forbidden; length caps; guestbook moderated before display; admin actions audited |
| Ops | App binds `127.0.0.1:3000`; `/api/health` checks read, `quick_check`, write lock, directory writability and `release`; `deploy.sh` auto-rolls back on failed health checks and renames failed releases to `*.failed` |

Report vulnerabilities privately via GitHub Security Advisories — see [`SECURITY.md`](SECURITY.md).

## 11. Verification, performance, accessibility, SEO

**`pnpm verify` — 10 steps, all green**: typecheck → lint → 40 component tests →
63 server tests → `check:boot` → `check:content` (Zod strict, 233/22/16/4/402) →
`check:claims` (245+ files, 369 forbidden keywords) → `check:actions` (AST guard on
`'use server'` exports) → `check:fonts` (6 guards) → `assets:check` (140 OK).

**Performance** (local production build, 4G emulation: 1.6 Mbps down / 750 kbps up /
150 ms RTT, cache disabled, 1440×900; font bytes = `.woff2` transferSize sum):

| Metric (home, zh) | Value |
|---|---|
| Font transfer | **311.7 KB** / 10 files (was 653.4 KB / 3 files → −52%) |
| Total transfer | **642 KB** (fonts 312 / JS 280 / CSS 21 / rest ~29) |
| Requests · TTFB | 51 · 152 ms |
| LCP · CLS | 984 ms (FCP = LCP; H1; fonts not blocking) · **0.00018** |

Per-route fonts: public zh 394–446 KB, en 79–82 KB; admin 399–459 KB. `zh /research/a-line`
CLS 0.0000, `en /research` 0.0000; `en /reversals` 0.0604 (baseline 0.0648). Details and the
chunk tables are in [`docs/FONTS.md`](docs/FONTS.md).

**Accessibility** (WCAG 2.1 A/AA target): axe-core **0 violations** on 16 routes; keyboard
operation for sliders/dialogs/menus; visible focus ring 5.6–8:1 plus `forced-colors`
fallback; reduced-motion renders final states; skip link focuses `main#main-content`;
44 px bottom-bar targets; `<time datetime>`; localized chart `<title>/<desc>`; 390/320 px
layouts have zero horizontal overflow on 14 routes. Not yet checked: real screen readers
(NVDA/VoiceOver) and Safari/Firefox.

**SEO**: 31 app paths; `sitemap.xml` 20 absolute URLs; robots; per-page `generateMetadata`
with full OpenGraph/Twitter fields; `/api/og` 1200×630 locale-aware cards; JSON-LD
(`WebSite`, `Organization`, `Person`, `BreadcrumbList`, `ItemList`, `NewsArticle`); real 404
with a single `noindex`; drafts/archived news return 404; icons `icon.svg`, `favicon.ico`
(16+32), `apple-icon.png` (180×180) and a web manifest.

## 12. Tests and reproducibility

- `tests/*.test.ts` (node:test, 13 files, **63 tests**): migrations, session, auth,
  rate-limit, content/guestbook/analytics/presence repositories, content service, safe
  redirects, `check-actions`, verify matching, quality guards.
- `tests/components/*.tsx` (Vitest + RTL, **40 tests**, 13 files): CopyButton live region,
  CountUp, FilterGroup, reduced-motion, ReversalCard, SealRail (single dialog, focus
  return), SkipLink, Waterfall, `<time>`, HashVerifier, ContentEditor/ContentManager.
- `tests/quality-guards.test.ts` locks in: verify chain contents, no `.gitkeep` under
  `public/`, CSV/manifest consistency, Permissions-Policy, icon formats, font chunk assets
  and copy-assets sanitisation.

Browser-level audits (axe, CLS, i18n, CSP, keyboard) were run during development with CDP
scripts kept in the maintainer's local `_review_20261214/` directory — not published (see
[`docs/reports/README.md`](docs/reports/README.md)); the results are recorded in the
reports and in `docs/`. A clean clone can reproduce `pnpm verify` and the manual steps in
[`docs/LOCAL_VERIFY.md`](docs/LOCAL_VERIFY.md).

## 13. Quick start

Requirements: **Node.js ≥ 24**, **pnpm 11**; Python 3 + fontTools only for `fonts:subset`;
Edge/Chromium + CDP only for `fonts:serif` collection and browser audits. Everything the
site needs (fonts, figures, CSVs, PDFs) is in the repo; after `pnpm install` no network is
needed for the build.

```bash
git clone https://github.com/Yao-Shun-Ya/CSITP2027-Web.git
cd CSITP2027-Web
pnpm install
cp .env.example .env.local     # fill SESSION_SECRET, ADMIN_PASSWORD, IP_SALT …
pnpm db:migrate
pnpm dev                       # http://localhost:3000 (dev)
pnpm build && pnpm start       # production on 127.0.0.1:3000
```

Log in at `/login` with `ADMIN_PASSWORD` for the admin area. Environment variables are
documented in §17 of the Chinese README and in `.env.example`:
`SESSION_SECRET`, `ADMIN_PASSWORD`, `IP_SALT`, `NEXT_PUBLIC_SITE_URL`, `DATABASE_PATH`,
`DB_BACKUP_DIR`, `TRUST_PROXY`, `PORT`, `EVENT_RETENTION_DAYS`, `PYTHON_BIN`, `APP_RELEASE`.

## 14. Deployment

Topology: **Caddy (TLS) → Next.js via PM2 (single instance, 127.0.0.1:3000) → SQLite
(WAL)**. Full runbook: [`docs/DEPLOY.md`](docs/DEPLOY.md).

- `deploy.sh`: builds a new release under `releases/<ts>/`, switches `current`, then
  `pm2 delete` + `APP_RELEASE=<release> pm2 start current/ecosystem.config.cjs` (a plain
  `pm2 reload`/`startOrReload` does **not** re-resolve `cwd` — the old process would keep
  running old code while reporting the new release), polls `/api/health` for
  `status=ok && db=ok && dbWritable=true && release === new release`, auto-rolls back on
  failure and keeps the failed release as `*.failed`; `--rollback` picks the nearest
  healthy release strictly older than the current one.
- Health: `GET /api/health` → `{status, db, dbWritable, checks:{read,integrity,writeLock,writeFile}, migrations, uptimeSeconds, version, release}`.
- DB: `pnpm db:backup`, `pnpm db:restore -- --file <backup> --yes` (validates the backup,
  moves the old DB with its `-wal`/`-shm` aside, atomic replace, post-check; refuses while
  PM2 is online unless `--allow-online`).
- Cache: `/_next/static/*` immutable; `/figures/*` and `/data/*` 7 days + Last-Modified;
  both manifests `no-cache`; `/api/og` 1 h / 24 h; HTML uncached. Caddyfile and
  `next.config.ts` aligned.
- Tested vs not tested: release/rollback/failed-release rollback were rehearsed with
  **real PM2 7.1.4 + real Next 16.2.3** in a temp directory on Windows (junction +
  equivalent commands); a **real Linux** first run (`git fetch`/install/build, symlinks,
  `pm2 save`/`startup`, Caddy/TLS, real DB migrate/restore, backup cron, first-release
  failure path) is still required — checklist in DEPLOY §10.2.
- `next dev` CSP was verified (0 violations, HMR/theme/dialog/routing work); the
  production build has 0 CSP violations and 0 hydration errors.

## 15. Known limitations

- Deployment: `NEXT_PUBLIC_SITE_URL` still defaults to localhost; set the real domain and
  rebuild; `TRUST_PROXY=1`; run the real Linux rehearsal.
- Performance: `en /reversals` CLS 0.0604 (bold serif heading fallback, not worse than the
  0.0648 baseline); `en /login` loads 218.7 KB of fonts (Chinese in the en shell triggers
  `core`); `/admin/analytics` CLS 0.0149; home fonts 311.7 KB (~49% of transfer).
- Content: `main-fig01` caption lists at most three statistics (R4 missing); two MGD
  figures carry related rather than in-figure statistics; eight figures have empty
  statistics (no claim registered); `stage2-fig10` contains an existing overflow in the
  original paper image (the image is not edited); MGD test count `541 + 3` vs `543` is
  marked pending review.
- Product: admin content has no delete; admin writes SQLite only and does not drive the
  public site; PWA icons are SVG-only (favicon.ico and apple-icon.png exist); no global
  header search (`SiteSearch` on the 404 page, `/figures` has filter/search).
- Verification blind spots: Chromium only; no real screen-reader listening test; no real
  Linux/domain/TLS run yet.

## 16. Maintenance (change a number / a figure / a news post)

1. **A number**: edit the claim in `content/claims.json` → `pnpm check:claims && pnpm check:content` → rebuild. If it appears in a figure caption (`relatedClaims`) or `/pulse`, check those; if you touched headings/quotes/captions, re-run the font pipeline (`fonts:charset → fonts:serif → fonts:split → fonts:subset`) — `check:fonts` tells you when.
2. **A figure**: run `pnpm assets:copy` (dry run) → `--apply` (needs the read-only source project paths, see `scripts/copy-assets.ts`); regenerate dark plates with `python scripts/build-dark-figures.py`; update `content/figures.json` / `datasets.json`; `pnpm assets:check && pnpm check:content`.
3. **A news post**: `content/news/<slug>.mdx` + `<slug>.en.mdx`; frontmatter is strict-validated; drafts (`draft: true`) and archived posts are 404; new heading characters require the font pipeline.
4. **A forbidden statement**: `content/compliance.json` `forbidden[]` (zh/en) → `pnpm check:content && pnpm check:claims`; `/compliance` count updates automatically.
5. **Schema/DB**: add `db/migrations/000N-*.sql`, run `pnpm db:migrate`; never `db.exec` inside `app/**` (ESLint).

## 17. Licence, citation, acknowledgements

- **Code**: [MIT](LICENSE) © 2026 Kosun Huang (黄宇普).
- **Fonts**: Noto Sans SC, Noto Serif SC, JetBrains Mono — **SIL OFL 1.1**; subsets under
  `app/fonts/`; full licence text and notices in [`docs/licenses/`](docs/licenses/).
- **Figures, derived tables, masks, paper PDFs**: research artifacts, subject to the
  boundaries in `/compliance` and [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md); **not** covered
  by the MIT licence and not a redistribution of the original datasets.
- **Citation**: [`CITATION.cff`](CITATION.cff). Related artifacts: `cxr-selective-trust`
  (Zenodo DOI `10.5281/zenodo.24483387`), `MGD_Project` (Apache-2.0, DOI pending).
- **Acknowledgements**: advisors Prof. Li Yang and Assoc. Prof. Wu Yan; the public
  datasets and tools referenced (NIH ChestX-ray14, PadChest, Open-i, CAMG); upstream
  projects Next.js, React, Tailwind CSS, motion, better-sqlite3, Zod, react-markdown,
  Vitest, fontTools, Noto CJK, JetBrains Mono.

---

<div align="center">

**CSITP2027** · Contractual Auditing &amp; Decision Alignment · 2026

<a href="README.md">中文 README</a> · <a href="docs/reports/">Engineering reports</a> · <a href="docs/DEPLOY.md">Deployment runbook</a>

</div>
