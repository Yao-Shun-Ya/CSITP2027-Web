// /research 总览页专用文案：中英两份，逐键对应。
//
// 为什么内联而不进 messages/*.json：这些句子只在这一卷出现，且每句都紧贴版式位置
// （链条三卡、方法论的八行对照、各节标题与说明、页内目录、边注）。
// 等别的页要复用时再迁进 messages/；待迁键名见交付说明。
//
// 规则：
// - 不写数字：页面上的数字一律经 lib/claims 的 getClaim / formatClaim 输出；
// - 不留中文在 en 里；
// - 术语沿用站内既有译法：卷 = volume、前置条件 = precondition、口径 = scope、
//   契约 = contract、可识别性 = identifiability、阴性结果 = negative result、审计 = audit。
import type { ClaimId } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';

/** 链条一张卡：标题与正文。 */
export interface ResearchChainCard {
  title: string;
  body: string;
}

/** 研究线的一条读数：claim id 决定数字与单位，这里只给行标签。 */
export interface ResearchLineRow {
  id: ClaimId;
  label: string;
}

/** 方法论对照的一行：四列都不含数字。 */
export interface ResearchMethodRow {
  topic: string;
  selfReport: string;
  falsifiable: string;
  ours: string;
}

export interface ResearchCopy {
  meta: {
    /** <meta name="description"> 与 OG 副标题。 */
    description: string;
    /** OG 卡左上角的小标签。 */
    kicker: string;
  };
  /** 面包屑导航的 aria-label（组件默认值是中文）。 */
  breadcrumbsLabel: string;
  toc: {
    /** 页内小节索引的标签，同时是 nav 的可读名称。 */
    label: string;
    /** 第五节「方法论对照」的目录标签。 */
    methodology: string;
  };
  thesis: {
    /** 页顶结论条的小标签。 */
    term: string;
    /** 页顶结论条的一句话结论。 */
    body: string;
  };
  aside: {
    title: string;
    chain: { term: string; body: string };
    scope: { term: string; body: string };
    validation: { term: string; body: string };
    subvolume: { term: string; aLine: string; bLine: string };
  };
  chain: {
    title: string;
    cards: Record<'spec' | 'tool' | 'apply', ResearchChainCard>;
  };
  preconditions: {
    title: string;
    description: string;
    footnote: string;
    link: string;
    /** 「失败示例」前缀：PreconditionGrid 是 client 组件，语言只能由调用方传。 */
    failureLabel: string;
  };
  lines: {
    title: string;
    description: string;
    /** B 线旁的裁决章：阴性结果。 */
    negativeStamp: string;
    a: { rows: readonly ResearchLineRow[]; link: string };
    b: { rows: readonly ResearchLineRow[]; link: string };
  };
  ledger: {
    title: string;
    description: string;
    ariaLabel: string;
    /**
     * 台账 aria 描述模板（字符串，占位符 {n} / {label} / {value}）。
     * 不能写成函数：Waterfall 是 client 组件，函数跨不过 RSC 边界。
     */
    descriptionTemplate: string;
  };
  methodology: {
    eyebrow: string;
    title: string;
    description: string;
    caption: string;
    columns: readonly [string, string, string, string];
    rows: readonly ResearchMethodRow[];
  };
}

const ZH: ResearchCopy = {
  meta: {
    description: '用可证伪的检验替代不可证伪的自报：先声明前置条件，再做可证伪的检验，最后才谈结论。',
    kicker: '研究',
  },
  breadcrumbsLabel: '面包屑导航',
  toc: {
    label: '本卷小节',
    methodology: '方法论对照',
  },
  thesis: {
    term: '本页结论',
    body: '先声明前置条件，再做可证伪的检验，最后才谈结论。',
  },
  aside: {
    title: '边注',
    chain: {
      term: '链条',
      body: '规范决定什么算证据，工具让证据可复算，应用把证据用到决策上。',
    },
    scope: {
      term: '口径',
      body: '交付单元数、调用次数与请求数是三件事，台账里不可并列。',
    },
    validation: {
      term: '验证范围',
      body: '两项全六模型验证，两项部分检查点验证。',
    },
    subvolume: {
      term: '子卷',
      aLine: 'A 线深潜',
      bLine: 'B 线深潜',
    },
  },
  chain: {
    title: '规范 → 工具 → 应用',
    cards: {
      spec: {
        title: '规范 · 评测契约',
        body: '先声明前置条件：响应性、零模型、操作点、契约覆盖。判据写在训练前，代码里硬编码，结果出来之后不改。',
      },
      tool: {
        title: '工具 · CPU-only 审计',
        body: '冻结预测文件、逐文件校验和、分母普查与故障注入。审计工具不需要 GPU，第三方可以在自己的机器上复跑。',
      },
      apply: {
        title: '应用 · 决策对齐训练',
        body: '把分割指标与临床分级正确性解耦，用受控误差注入与预注册判据检验干预是否真的改变了决策。',
      },
    },
  },
  preconditions: {
    title: '四项前置条件与「省略即反转」',
    description:
      '省略哪一条，读者就会得出哪一条被反转的结论——它看起来合理，但那是测量系统制造出来的，不是模型的属性。',
    footnote: '四条反转的并排对照、证据与验证范围在「四个反转」卷里。',
    link: '打开四个反转',
    failureLabel: '失败示例：',
  },
  lines: {
    title: '两条研究线，一个方法',
    description:
      'A 线检验评测数字是否可识别，B 线检验分割指标能否对齐临床决策；两条线都以阴性或受限的结论收尾。',
    negativeStamp: '阴性结果',
    a: {
      rows: [
        { id: 'model.checkpoints', label: '主矩阵检查点' },
        { id: 'calls.six_model_matrix', label: '主矩阵交付调用' },
        { id: 'calls.delivered_cells', label: '全臂交付唯一 cell' },
        { id: 'reversal.r1_models_blind', label: '受反转影响模型' },
      ],
      link: '进入 A 线深潜',
    },
    b: {
      rows: [
        { id: 'mgd.independent_runs', label: '独立训练' },
        { id: 'calls.mgd_perturbation_trials', label: '受控扰动试验' },
        { id: 'data.camg_external_cases', label: '外部零样本病例' },
        { id: 'prereg.c1_observed_delta_qwk', label: 'C1 实测 ΔQWK' },
      ],
      link: '进入 B 线深潜',
    },
  },
  ledger: {
    title: '调用台账：逐级展开',
    description: '交付单元数、调用次数与请求数是三件事。混用两级，就会把「做了多少」说错一个量级。',
    ariaLabel: '调用台账：各级单位不同，不做加法',
    descriptionTemplate: '调用台账：共 {n} 级；最高一级 {label} {value}',
  },
  methodology: {
    eyebrow: '方法论对照',
    title: '常见自报 vs 可证伪检验 vs 本项目做法',
    description:
      '左列不是「错的写法」，而是「缺一步就不可检验的写法」；补上中列那一步，右列是本项目实际做了什么。',
    caption: '方法论对照：八条最常被省略的前置条件',
    columns: ['主题', '常见自报', '可证伪检验', '本项目做法'],
    rows: [
      {
        topic: '图像依赖度',
        selfReport: '空白对照下回复几乎相同，模型不看图',
        falsifiable: '先确认模型在真实图像上是否产生可变输出，再谈依赖度',
        ours: '先测响应性：答案空间没有变化空间时，依赖度不可识别而非为零',
      },
      {
        topic: '零模型',
        selfReport: '空白对照与真实图像的差距越大，grounding 越强',
        falsifiable: '零模型必须与被测条件在同一度量空间里',
        ours: '用 real-vs-real 对照做零模型，差值由拒答模板产生时与图像证据无关',
      },
      {
        topic: '鲁棒性',
        selfReport: '退化下召回提升，模型更鲁棒',
        falsifiable: '召回与操作点必须一起报',
        ours: '同格同时报阳性判读率、精确率与假阳性绝对计数',
      },
      {
        topic: '量化效应',
        selfReport: '切到 4-bit 后指标变化，量化损害了能力',
        falsifiable: '跨精度比较前必须声明答案契约与输出模式',
        ours: '同一次切换里推理通道率同时跳变，对照模型两精度均为零，故为模式切换',
      },
      {
        topic: '选择性预测',
        selfReport: '加入风险信号后覆盖率提升，可用于自动判读',
        falsifiable: '在预声明的风险预算下报告实际覆盖率',
        ours: '按预注册风险预算报告覆盖率上界，结论为未通过验证，按阴性结果公开',
      },
      {
        topic: '指标与决策',
        selfReport: 'Dice 更高，临床分级更准',
        falsifiable: '分割指标与决策指标的相关性必须实测',
        ours: '实测跨 run 相关性，并报告单标量通道的 QWK 信息上限',
      },
      {
        topic: '预注册',
        selfReport: '训练后按结果调整判据',
        falsifiable: '判据在训练前声明并硬编码',
        ours: 'MGD 篇做了判据层面预注册；主论文为非预注册的描述性分析',
      },
      {
        topic: '验证范围',
        selfReport: '四个反转全部复制',
        falsifiable: '按检查点逐项标注覆盖范围',
        ours: '两项全六模型验证，两项部分检查点验证',
      },
    ],
  },
};

const EN: ResearchCopy = {
  meta: {
    description:
      'Replacing unfalsifiable self-reports with falsifiable tests: declare the preconditions first, run falsifiable tests next, and only then talk about conclusions.',
    kicker: 'Research',
  },
  breadcrumbsLabel: 'Breadcrumb',
  toc: {
    label: 'On this page',
    methodology: 'Methodology comparison',
  },
  thesis: {
    term: "This page's conclusion",
    body: 'Declare the preconditions first, run falsifiable tests next, and only then talk about conclusions.',
  },
  aside: {
    title: 'Marginalia',
    chain: {
      term: 'Chain',
      body: 'The specification decides what counts as evidence, the tool makes evidence recomputable, and the application puts evidence to work in decisions.',
    },
    scope: {
      term: 'Scope',
      body: 'Delivered units, call counts and request counts are three different things and must not be listed side by side in the ledger.',
    },
    validation: {
      term: 'Validation scope',
      body: 'Two reversals are validated across all six models, two only on some checkpoints.',
    },
    subvolume: {
      term: 'Sub-volumes',
      aLine: 'Line A deep dive',
      bLine: 'Line B deep dive',
    },
  },
  chain: {
    title: 'Specification → tool → application',
    cards: {
      spec: {
        title: 'Specification · evaluation contract',
        body: 'Declare the preconditions first: responsiveness, null model, operating point and contract coverage. Criteria are written before training, hard-coded in the source, and never revised after the results.',
      },
      tool: {
        title: 'Tool · CPU-only audit',
        body: 'Frozen prediction files, per-file checksums, denominator census and fault injection. The audit tool needs no GPU, so a third party can re-run it on their own machine.',
      },
      apply: {
        title: 'Application · decision-alignment training',
        body: 'Decouple segmentation metrics from clinical-grading correctness, then use controlled error injection and pre-registered criteria to test whether the intervention actually changes decisions.',
      },
    },
  },
  preconditions: {
    title: 'Four preconditions: omit one and the conclusion reverses',
    description:
      'Omit any one of them and the reader draws the corresponding reversed conclusion. It looks plausible, but the measurement system produced it — it is not a property of the model.',
    footnote: 'The side-by-side comparison, evidence and validation scope for all four reversals are in the “Four Reversals” volume.',
    link: 'Open Four Reversals',
    failureLabel: 'Failure example: ',
  },
  lines: {
    title: 'Two research lines, one method',
    description:
      'Line A tests whether evaluation numbers are identifiable; Line B tests whether segmentation metrics align with clinical decisions. Both lines end in negative or limited conclusions.',
    negativeStamp: 'Negative result',
    a: {
      rows: [
        { id: 'model.checkpoints', label: 'Main-matrix checkpoints' },
        { id: 'calls.six_model_matrix', label: 'Main-matrix delivered calls' },
        { id: 'calls.delivered_cells', label: 'All-arm delivered unique cells' },
        { id: 'reversal.r1_models_blind', label: 'Models affected by the reversal' },
      ],
      link: 'Enter the Line A deep dive',
    },
    b: {
      rows: [
        { id: 'mgd.independent_runs', label: 'Independent runs' },
        { id: 'calls.mgd_perturbation_trials', label: 'Controlled perturbation trials' },
        { id: 'data.camg_external_cases', label: 'External zero-shot cases' },
        { id: 'prereg.c1_observed_delta_qwk', label: 'C1 observed ΔQWK' },
      ],
      link: 'Enter the Line B deep dive',
    },
  },
  ledger: {
    title: 'Call ledger: step by step',
    description:
      'Delivered units, call counts and request counts are three different things. Mix two levels and you misstate “how much was done” by an order of magnitude.',
    ariaLabel: 'Call ledger: each level has its own unit; the levels do not add up',
    descriptionTemplate: 'Call ledger: {n} levels; the highest is {label} at {value}',
  },
  methodology: {
    eyebrow: 'Methodology comparison',
    title: 'Common self-report vs falsifiable test vs what this project does',
    description:
      'The left column is not “how to write it wrongly”; it is “how to write it so that it cannot be tested, because one step is missing”. Add the step in the middle column, and the right column shows what this project actually did.',
    caption: 'Methodology comparison: the eight preconditions most often left out',
    columns: ['Topic', 'Common self-report', 'Falsifiable test', 'What this project does'],
    rows: [
      {
        topic: 'Image reliance',
        selfReport: 'Replies under the blank control are almost identical, so the model does not look at the image',
        falsifiable: 'First confirm the model produces variable outputs on real images, then talk about reliance',
        ours: 'Test responsiveness first: when the answer space has no room to vary, reliance is unidentifiable rather than zero',
      },
      {
        topic: 'Null model',
        selfReport: 'The larger the gap between the blank control and real images, the stronger the grounding',
        falsifiable: 'The null model must sit in the same metric space as the condition under test',
        ours: 'Use a real-vs-real contrast as the null; when the gap is produced by a refusal template it has nothing to do with image evidence',
      },
      {
        topic: 'Robustness',
        selfReport: 'Recall rises under degradation, so the model is more robust',
        falsifiable: 'Recall must be reported together with the operating point',
        ours: 'In the same cell, report the positive-prediction rate, precision and the absolute false-positive count',
      },
      {
        topic: 'Quantisation effect',
        selfReport: 'Metrics change after switching to 4-bit, so quantisation damages capability',
        falsifiable: 'Before comparing across precisions, declare the answer contract and the output mode',
        ours: 'In the same switch the reasoning-channel rate jumps as well, while the control model stays at a channel rate of 0 under both precisions, so this is a mode switch',
      },
      {
        topic: 'Selective prediction',
        selfReport: 'Adding a risk signal raises coverage, so it can be used for automated reads',
        falsifiable: 'Report actual coverage under the pre-declared risk budget',
        ours: 'Report the coverage ceiling under the pre-registered risk budget; the framework fails validation and is published as a negative result',
      },
      {
        topic: 'Metrics and decisions',
        selfReport: 'Higher Dice means more accurate clinical grading',
        falsifiable: 'The correlation between segmentation metrics and decision metrics must be measured',
        ours: 'Measure the cross-run correlation and report the QWK information ceiling of the single-scalar channel',
      },
      {
        topic: 'Pre-registration',
        selfReport: 'Adjust the criteria after training once the results are in',
        falsifiable: 'Criteria are declared before training and hard-coded',
        ours: 'The MGD paper performs criterion-level pre-registration; the main paper is a non-pre-registered descriptive analysis',
      },
      {
        topic: 'Validation scope',
        selfReport: 'All four reversals are replicated',
        falsifiable: 'Mark coverage item by item, checkpoint by checkpoint',
        ours: 'Two are validated across all six models, two only on some checkpoints',
      },
    ],
  },
};

const COPY: Record<Locale, ResearchCopy> = { zh: ZH, en: EN };

export function getResearchCopy(locale: Locale): ResearchCopy {
  return COPY[locale];
}
