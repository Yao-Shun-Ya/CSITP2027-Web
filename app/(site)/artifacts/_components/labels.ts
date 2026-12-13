// /artifacts 自己新增的文案（中英双份）。
// 通用的「复制 DOI / 已复制 / 未发表手稿」等仍走 messages/*.json；这里只放这一页新增的键。
// 交付说明里会列出建议迁回 messages 的键名。
import type { Locale } from '@/lib/i18n/config';

export interface ArtifactsCopy {
  asideTitle: string;
  asideEvidence: string;
  asideKeyPoint: string;
  asideScope: string;

  stepsHeading: string;
  stepsIntro: string;
  steps: [
    { title: string; body: string; cta: string },
    { title: string; body: string; cta: string },
    { title: string; body: string; cta: string },
  ];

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
    stepsIntro: '最短的复现路径只有三步。校验一步在浏览器里就能做完，不需要先装环境。',
    steps: [
      {
        title: '下载',
        body: '从 Zenodo 取 v9 归档包，或克隆仓库。',
        cta: '打开 Zenodo 记录',
      },
      {
        title: '校验',
        body: '把 SHA256SUMS 里的一行粘进验证器，浏览器端算完再比对。',
        cta: '打开验证器',
      },
      {
        title: '跑命令',
        body: '按包内 REPRODUCING.md 逐表重算；code/ 下是全部脚本。',
        cta: '看包结构',
      },
    ],

    tableCaption:
      '本页登记的全部工件：许可、版本与 DOI 状态。第三行是早期展示站工程，仓库地址未核实，因此不给链接。',
    tableTitle: '工件的许可与 DOI 状态',
    tableHeaders: { artifact: '工件', version: '版本', license: '许可', doi: 'DOI', repository: '仓库' },

    doiTitle: '两个 DOI：一个指向版本，一个指向概念',
    checksumTitle: '逐文件校验和',
    treeTitle: '发布包结构',
    treeDescription: '包里不含影像与模型权重；清单、冻结预测、派生 CSV、手稿与重算脚本各占一层。',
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
      headline: 'SHA256SUMS 逐文件一致',
      rulerHint: '刻度尺上的游标落在一处，表示清单里的每个文件都被逐字节核对过。',
      ledgerHeading: '可核对的数字与口径',
    },

    tree: {
      itemCount: '{count} 项',
      totalCount: '共 {count} 个条目',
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
      body: '校验不必信任本页：把文件拖进验证器，浏览器端自己算 SHA-256，再与公开清单逐行比对。',
      cta: '打开可复现性验证器',
    },
  },

  en: {
    asideTitle: 'Marginalia',
    asideEvidence: 'The checksum results, the package layout and the module inventory are all on this page, so this text never has to be trusted.',
    asideKeyPoint: 'The only citable DOI belongs to the software artifact, not to a paper.',
    asideScope: 'Every number on this page is emitted through lib/claims with its source.',

    stepsHeading: 'Want to reproduce it? Three steps: download → verify → run',
    stepsIntro: 'The shortest reproduction path has three steps. The verification step runs entirely in the browser, so no environment is needed first.',
    steps: [
      {
        title: 'Download',
        body: 'Fetch the v9 archive from Zenodo, or clone the repository.',
        cta: 'Open the Zenodo record',
      },
      {
        title: 'Verify',
        body: 'Paste one line of SHA256SUMS into the verifier; the browser hashes the file and compares it locally.',
        cta: 'Open the verifier',
      },
      {
        title: 'Run',
        body: 'Follow REPRODUCING.md inside the package to recompute each table; every script lives under code/.',
        cta: 'See the package layout',
      },
    ],

    tableCaption:
      'Every artifact this page registers, with its licence, version and DOI status. The third row is an earlier showcase-site project whose repository URL is unverified, so no link is given.',
    tableTitle: 'Licence and DOI status of each artifact',
    tableHeaders: { artifact: 'Artifact', version: 'Version', license: 'Licence', doi: 'DOI', repository: 'Repository' },

    doiTitle: 'Two DOIs: one points at a version, one at the concept',
    checksumTitle: 'Per-file checksums',
    treeTitle: 'Release package layout',
    treeDescription: 'The package contains no images and no model weights; manifests, frozen predictions, derived CSVs, manuscripts and recomputation scripts each take one level.',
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
      headline: 'SHA256SUMS matched file by file',
      rulerHint: 'The ruler cursor sits at one mark: every file in the manifest has been compared byte for byte.',
      ledgerHeading: 'Verifiable numbers and their scope',
    },

    tree: {
      itemCount: '{count} items',
      totalCount: '{count} entries in total',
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
      body: 'Verification does not require trusting this page: drop a file into the verifier, let the browser hash it, then compare against the public manifest line by line.',
      cta: 'Open the reproducibility verifier',
    },
  },
};
