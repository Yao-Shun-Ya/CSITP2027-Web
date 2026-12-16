// /artifacts 自己新增的文案（中英双份）。
// 通用的「复制 DOI / 已复制 / 未发表手稿」等仍走 messages/*.json；这里只放这一页新增的键。
// 交付说明里会列出建议迁回 messages 的键名。
import type { Locale } from '@/lib/i18n/config';

/**
 * 「三步复现」的一步。
 * body 里可以有 {releaseEntries} / {siteEntries} / {siteFigures} / {siteCsvs} /
 * {siteDemoImages} / {siteMasks} 占位符，渲染时由页面用 claims 与清单里数出来
 * 的真实数字替换——这样文案不必硬编码 218 / 56 或站内素材的分项。
 */
export interface ArtifactsStep {
  title: string;
  body: string;
  cta: string;
  /** 可直接照着跑的本地命令；没有可照抄命令的步骤就不给这个字段。 */
  command?: string;
}

/** 两份清单的对照：站内素材清单（/verify）与发布包 SHA256SUMS（本地命令）。 */
export interface ManifestScopeCopy {
  heading: string;
  caption: string;
  headers: { manifest: string; entries: string; where: string };
  site: { manifest: string; where: string };
  release: { manifest: string; where: string };
}

export interface ArtifactsCopy {
  asideTitle: string;
  asideEvidence: string;
  asideKeyPoint: string;
  asideScope: string;

  stepsHeading: string;
  stepsIntro: string;
  steps: [ArtifactsStep, ArtifactsStep, ArtifactsStep];
  manifestScope: ManifestScopeCopy;

  tableCaption: string;
  tableTitle: string;
  tableHeaders: { artifact: string; version: string; license: string; doi: string; repository: string };

  doiTitle: string;
  checksumTitle: string;
  treeTitle: string;
  treeDescription: string;
  papersTitle: string;
  modulesTitle: string;

  doiSection: {
    versionTitle: string;
    versionBody: string;
    conceptTitle: string;
    conceptBody: string;
    openRecord: string;
  };

  checksum: {
    headline: string;
    rulerHint: string;
    ledgerHeading: string;
  };

  tree: {
    itemCount: string;
    totalCount: string;
    hint: string;
  };

  modules: {
    caption: string;
    sortHint: string;
    sortLabels: { asc: string; desc: string; toggle: string };
    columns: { module: string; path: string; duty: string };
  };

  papers: {
    description: string;
  };

  verify: {
    title: string;
    body: string;
    cta: string;
  };
}

export const ARTIFACTS_COPY: Record<Locale, ArtifactsCopy> = {
  zh: {
    asideTitle: '边注',
    asideEvidence: '校验结果、包结构与模块清单都在本页可查，不必相信这段文字。',
    asideKeyPoint: '唯一可引用 DOI 属于软件工件，不属于论文。',
    asideScope: '关键数字经 lib/claims 输出，带口径与禁止用法。',

    stepsHeading: '想复现？三步：下载 → 校验 → 跑命令',
    stepsIntro: '最短的复现路径只有三步。发布包在本地用一条命令核完；站内素材清单可以在浏览器里核，不必先装环境。',
    steps: [
      {
        title: '下载',
        body: '从 Zenodo 取 v9 归档包，或克隆仓库。',
        cta: '打开 Zenodo 记录',
      },
      {
        title: '校验',
        body: '解压 v9 归档包，在本地运行下面这条命令，逐行核对 {releaseEntries} 个条目；或从本站下载站内素材（{siteFigures} 张图 + {siteCsvs} 个 CSV + {siteDemoImages} 幅演示图与 {siteMasks} 张掩膜 = {siteEntries} 条），把下载的文件拖进验证器逐行比对。归档包只与这份清单重合 8 个 CSV，不含图表 PNG 与演示影像/掩膜；两份清单不同，验证器不覆盖发布包。',
        command: 'sha256sum -c SHA256SUMS.txt',
        cta: '打开验证器',
      },
      {
        title: '跑命令',
        body: '按包内 REPRODUCING.md 逐表重算；重算脚本在 program/scripts/（20 个），审计 CLI 在 audit/。环境依赖与确切命令以包内文档为准，本页不复述。',
        cta: '看包结构',
      },
    ],

    manifestScope: {
      heading: '两份清单，各归各的验证器',
      caption:
        '条目数由本站清单与 claims 现算，不在文案里写死。验证器按文件名匹配，只认站内素材；发布包要拿本地命令对着 SHA256SUMS.txt 逐行核。',
      headers: { manifest: '清单', entries: '条目数', where: '在哪验' },
      site: {
        manifest: '站内素材清单（图表 / CSV / 演示掩膜）',
        where: '本站验证器（浏览器端，按文件名匹配）',
      },
      release: {
        manifest: '发布包 SHA256SUMS（工件归档）',
        where: '本地运行 sha256sum -c SHA256SUMS.txt；Windows 没有该命令时用 Get-FileHash 逐个比对',
      },
    },

    tableCaption:
      '本页登记的全部工件：许可、版本与 DOI 状态。前三行是论文的三个开源工程；第四行是本站源码（CSITP2027-Web）。',
    tableTitle: '工件的许可与 DOI 状态',
    tableHeaders: { artifact: '工件', version: '版本', license: '许可', doi: 'DOI', repository: '仓库' },

    doiTitle: '两个 DOI：一个指向版本，一个指向概念',
    checksumTitle: '逐文件校验和',
    treeTitle: '发布包结构',
    treeDescription: '归档解压后为 cxr_trust_artifacts_v9/ 目录；包内不含影像与模型权重，其下为 program/、papers/、audit/、release/ 与根文档。',
    papersTitle: '论文 PDF',
    modulesTitle: 'cxr_trust 模块清单',

    doiSection: {
      versionTitle: '版本 DOI · v9',
      versionBody: '引用时用这个：它固定指向本次发布的那个包。',
      conceptTitle: '概念 DOI · 全部版本',
      conceptBody: '跨版本稳定；包内容变更时 version DOI 会变，concept DOI 不变。',
      openRecord: 'Zenodo 记录',
    },

    checksum: {
      headline: '发布包 SHA256SUMS 逐文件一致',
      rulerHint: '刻度尺上的游标落在一处，表示发布包清单里的每个文件都被逐字节核对过。',
      ledgerHeading: '可核对的数字与口径',
    },

    tree: {
      itemCount: '{count} 项',
      totalCount: '共 {count} 个节点',
      hint: '点 +/− 展开或收起，方向键 →/← 等价；默认展开到第二层。整棵树只用 Tab 就能走完。',
    },

    modules: {
      caption: 'program/src/cxr_trust 下的模块与职责（职责取自各模块 docstring，不做功能外推）',
      sortHint: '点列头排序：第一次升序，再点降序；空值始终排在最后。',
      sortLabels: { asc: '升序', desc: '降序', toggle: '切换排序' },
      columns: { module: '模块', path: '路径', duty: '职责' },
    },

    papers: {
      description: '三篇均为未发表手稿：尚未投稿、尚无平台编号。下列 PDF 为作者版本，供评审阅读。',
    },

    verify: {
      title: '想自己核对一遍？',
      body: '校验不必信任本页：把文件拖进验证器，浏览器端自己算 SHA-256，再与站内素材清单逐行比对。发布包的 SHA256SUMS 不在这份清单里，需在本地运行 sha256sum -c SHA256SUMS.txt 核对。',
      cta: '打开可复现性验证器',
    },
  },

  en: {
    asideTitle: 'Marginalia',
    asideEvidence: 'The checksum results, the package layout and the module inventory are all on this page, so this text never has to be trusted.',
    asideKeyPoint: 'The only citable DOI belongs to the software artifact, not to a paper.',
    asideScope: 'Key numbers are emitted through lib/claims with their basis.',

    stepsHeading: 'Want to reproduce it? Three steps: download → verify → run',
    stepsIntro:
      'The shortest reproduction path has three steps. The release package is checked locally with one command; the site-asset manifest can be checked in the browser, so no environment is needed for that part.',
    steps: [
      {
        title: 'Download',
        body: 'Fetch the v9 archive from Zenodo, or clone the repository.',
        cta: 'Open the Zenodo record',
      },
      {
        title: 'Verify',
        body: 'Unpack the v9 archive and run the command below locally to check its {releaseEntries} entries; or download the site assets from this site ({siteFigures} figures + {siteCsvs} CSVs + {siteDemoImages} demo images + {siteMasks} masks = {siteEntries} entries) and drop them into the verifier. The archive overlaps this manifest in only 8 CSVs and contains no figure PNGs or demo images/masks; the two manifests differ and the verifier does not cover the release package.',
        command: 'sha256sum -c SHA256SUMS.txt',
        cta: 'Open the verifier',
      },
      {
        title: 'Run',
        body: 'Follow REPRODUCING.md inside the package to recompute each table; the recomputation scripts are under program/scripts/ (20 files) and the audit CLI is under audit/. The environment and exact commands are documented in the package, not restated here.',
        cta: 'See the package layout',
      },
    ],

    manifestScope: {
      heading: 'Two manifests, two verifiers',
      caption:
        'Entry counts are computed from the deployed site manifests and the claims registry, never typed into the copy. The verifier matches by file name and covers site assets only; the release package must be checked against SHA256SUMS.txt with a local command.',
      headers: { manifest: 'Manifest', entries: 'Entries', where: 'Where to verify' },
      site: {
        manifest: 'Site-asset manifest (figures / CSVs / demo masks)',
        where: "This site's verifier (in the browser, matched by file name)",
      },
      release: {
        manifest: 'Release-package SHA256SUMS (artifact archive)',
        where: 'Locally: sha256sum -c SHA256SUMS.txt; without that command on Windows, compare per file with Get-FileHash',
      },
    },

    tableCaption:
      'Every artifact this page registers, with its licence, version and DOI status. The first three rows are the paper\'s open-source projects; the fourth is the source of this website (CSITP2027-Web).',
    tableTitle: 'Licence and DOI status of each artifact',
    tableHeaders: { artifact: 'Artifact', version: 'Version', license: 'Licence', doi: 'DOI', repository: 'Repository' },

    doiTitle: 'Two DOIs: one points at a version, one at the concept',
    checksumTitle: 'Per-file checksums',
    treeTitle: 'Release package layout',
    treeDescription: 'The archive unpacks to a cxr_trust_artifacts_v9/ directory; the package contains no images and no model weights, and under it are program/, papers/, audit/, release/ and the root documents.',
    papersTitle: 'Paper PDFs',
    modulesTitle: 'cxr_trust module inventory',

    doiSection: {
      versionTitle: 'Version DOI · v9',
      versionBody: 'Cite this one: it pins exactly the package released here.',
      conceptTitle: 'Concept DOI · all versions',
      conceptBody: 'Stable across versions; the version DOI changes when the package changes, the concept DOI does not.',
      openRecord: 'Zenodo record',
    },

    checksum: {
      headline: 'Release-package SHA256SUMS matched file by file',
      rulerHint: 'The ruler cursor sits at one mark: every file listed in the release-package manifest has been compared byte for byte.',
      ledgerHeading: 'Verifiable numbers and their scope',
    },

    tree: {
      itemCount: '{count} items',
      totalCount: '{count} nodes in total',
      hint: 'Use +/− to expand or collapse (arrow keys →/← do the same); two levels start expanded. The whole tree is reachable with Tab alone.',
    },

    modules: {
      caption: 'Modules and duties under program/src/cxr_trust (duties are taken from each module docstring, with no functional extrapolation)',
      sortHint: 'Select a column header to sort: first ascending, then descending; empty cells always stay last.',
      sortLabels: { asc: 'ascending', desc: 'descending', toggle: 'toggle sort' },
      columns: { module: 'Module', path: 'Path', duty: 'Duty' },
    },

    papers: {
      description: 'All three are unpublished manuscripts: not submitted, no platform identifier. The PDFs below are author versions provided for review.',
    },

    verify: {
      title: 'Want to check it yourself?',
      body: "Verification does not require trusting this page: drop a file into the verifier, let the browser hash it, then compare it against the site-asset manifest. The release package's SHA256SUMS is not part of that manifest and must be checked locally with sha256sum -c SHA256SUMS.txt.",
      cta: 'Open the reproducibility verifier',
    },
  },
};
