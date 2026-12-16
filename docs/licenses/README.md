# Third-party licences and notices

This repository bundles subset WOFF2 builds of three open-source fonts under
`app/fonts/` and copies of research artifacts (figures, derived tables, masks,
paper PDFs, CSVs) under `public/`. Neither group is relicensed by this
repository's MIT licence for source code.

## Fonts — SIL Open Font License 1.1

| Font | Used for | Upstream | Licence |
|---|---|---|---|
| **Noto Sans SC** (variable, wght 100–900) | body text, UI, Latin/CJK sans | <https://github.com/notofonts/noto-cjk> | SIL OFL 1.1 |
| **Noto Serif SC** (variable, wght 200–900) | headings, pull-quotes, captions | <https://github.com/notofonts/noto-cjk> | SIL OFL 1.1 |
| **JetBrains Mono** (Latin) | numerals, folio labels, code | <https://github.com/JetBrains/JetBrainsMono> | SIL OFL 1.1 |

- The full licence text is reproduced in [`OFL-1.1.txt`](./OFL-1.1.txt).
- Copyright notices are maintained by the upstream projects: Noto CJK fonts
  are developed by Adobe and Google and distributed under the SIL OFL 1.1;
  JetBrains Mono is Copyright 2020 The JetBrains Mono Project Authors.
- The files under `app/fonts/` are **subsets** produced by
  `scripts/subset-fonts.ts` (fontTools) from the upstream variable fonts, split
  by `scripts/split-fonts.mjs`. They remain under SIL OFL 1.1; the subset fonts
  are not sold and the reserved font names are not claimed.
- No font is fetched from a third-party CDN at runtime.

## Research artifacts (`public/`)

- Paper figures, the paper PDFs, derived CSV tables, demonstration masks and
  the release checksum manifests originate from the project's research
  artifacts (`cxr-selective-trust`, `MGD_Project`, Zenodo archive). Their
  licensing and redistribution boundaries are documented on the website's
  `/compliance` and `/artifacts` pages and in [`docs/COMPLIANCE.md`](../COMPLIANCE.md).
- Public datasets referenced or derived from (e.g. NIH ChestX-ray14, PadChest,
  Open-i, CAMG) remain under their original dataset licences and are **not**
  redistributed here beyond the small demonstration / derived samples described
  in `docs/COMPLIANCE.md`.

## This repository

- Website source code: **MIT** — see [`LICENSE`](../../LICENSE).
- Scope of the MIT licence: it covers the source code of this repository only.
  It does **not** relicense third-party fonts (SIL OFL 1.1, above) or the research
  artifacts under `public/` (figures, derived tables, masks, paper PDFs, release
  manifests), whose terms are described on the website's `/compliance` and
  `/artifacts` pages and in [`docs/COMPLIANCE.md`](../COMPLIANCE.md). Public
  datasets referenced or derived from (e.g. NIH ChestX-ray14, PadChest, Open-i,
  CAMG) remain under their original dataset licences.
