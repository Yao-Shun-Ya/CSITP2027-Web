// 首页专用文案：中英两份，逐键对应。
//
// 为什么内联而不进 messages/*.json：这些都是只在这一页出现、且每句都紧贴
// 版式位置（首屏定位句、三个数字的标签与副注、八个区块的一句话说明）的文案。
// 等它们被别的页复用时再迁进 messages/；待迁键名见交付说明。
//
// 规则：不写数字（数字一律来自 lib/claims 的 formatClaim），不留中文在 en 里。
import type { Locale } from '@/lib/i18n/config';

export interface HomeSummaryLine {
  term: string;
  text: string;
}

export interface HomeEcosystemCard {
  term: string;
  description: string;
  link: string;
}

export interface HomeSectionCopy {
  title: string;
  description: string;
}

export interface HomeCopy {
  hero: {
    /** 首屏：how to read —— 12 卷组织方式，必须早于正文出现。 */
    readingGuide: string;
    /** 首屏：what this is —— 定位句（项目性质 / 研究对象 / 产出是什么）。 */
    positioning: string;
    summaryTitle: string;
    summary: readonly HomeSummaryLine[];
  };
  stats: {
    labels: readonly [string, string, string];
    notes: readonly [string, string, string];
  };
  sections: {
    index: HomeSectionCopy;
    denominator: HomeSectionCopy;
    reversals: HomeSectionCopy;
    /** 标题沿用 messages 里的 home.negative.title，这里只补 eyebrow / 说明 / 负片标题。 */
    negative: { eyebrow: string; description: string; plateTitle: string };
    lines: HomeSectionCopy;
    milestones: HomeSectionCopy;
    figures: { title: string; description: (shown: number, total: number) => string };
    ecosystem: HomeSectionCopy & {
      cards: readonly [HomeEcosystemCard, HomeEcosystemCard, HomeEcosystemCard];
    };
  };
  closing: {
    title: string;
    body: string;
    footnote: string;
  };
}

const ZH: HomeCopy = {
  hero: {
    readingGuide: '按 12 卷组织：每一卷只回答一个问题，各自独立，不是一条连续长文。',
    positioning: '大学生创新训练项目：检验医学影像 AI 评测的可信性；产出是证据，不是新模型。',
    summaryTitle: '三句话读这份档案',
    summary: [
      { term: '检验什么', text: '分母、对照、操作点与输出契约是否可复现、可审计。' },
      {
        term: '发现了什么',
        text: '四项反转里两项全模型成立，两项只在部分检查点成立；两处结论为阴性。',
      },
      { term: '所以结论', text: '同一个数换一个口径就是另一个数，口径必须随数字一起被引用。' },
    ],
  },
  stats: {
    // 标签与「单位」不能语义重复：单位来自 claims.json 的 unitLabel（次 / 个唯一 cell / 次试验），
    // 所以标签要写到"接上单位还通顺"为止。早前是「唯一交付单元 + 个唯一 cell」「受控扰动试验 + 次试验」，读着重复。
    labels: ['六模型主矩阵交付', '全臂合计交付', 'MGD 受控扰动'],
    notes: [
      '口径：不含仅做报告生成的第七模型',
      '口径：交付单元数，不是调用次数',
      '口径：17 类扰动施加于真值掩膜',
    ],
  },
  sections: {
    index: {
      title: '先按目的，再按卷',
      description: '按目的分成四条路径；每卷封面写清回答什么、适合谁、要多久。',
    },
    denominator: {
      title: '分母不同，结论不同',
      description: '同一批模型换一个口径，调用量能差一个量级；点选刻度读它的禁止用法。',
    },
    reversals: {
      title: '未经检查的结论，与检查之后的结论',
      description: '两项六模型全验证、两项部分检查点验证；拖动中线比较两边。',
    },
    negative: {
      eyebrow: '阴性结论',
      description: '不筛选、不弱化：阴性结论与预注册判据按原样公开。',
      plateTitle: '选择性信任与 MGD 预注册',
    },
    lines: {
      title: '一条检验可识别性，一条检验决策对齐',
      description: '两条线共用一套方法：先声明前置条件，再做可证伪检验，最后才谈结论。',
    },
    milestones: {
      title: '从申报到结题',
      description: '只留关键节点；投稿排期与两条结题路径在完整时间线。',
    },
    figures: {
      title: '结论在图上，原始量在数据表',
      description: (shown, total) => `只放支撑首页论点的 ${shown} 张；完整图表库共 ${total} 张。`,
    },
    ecosystem: {
      title: '三处可以亲手参与',
      description: '数据实时、留言经审核、校验在本地完成，三处都不需要账号。',
      cards: [
        { term: '观察', description: '在线人数、事件流与里程碑进度。', link: '查看实时数据' },
        { term: '互动', description: '留言先进入待审核队列，通过后公开。', link: '打开留言墙' },
        {
          term: '验证',
          description: '在浏览器里算 SHA-256，与公开清单逐行比对。',
          link: '亲自验证一个文件',
        },
      ],
    },
  },
  closing: {
    title: '先看我们能说什么、不能说什么',
    body: '三篇论文尚未投稿、尚无平台编号；阴性结论原样公开。口径页给依据与替代说法，工件页给可逐文件校验的清单。',
    footnote: '本项目定位是临床转化前的评测可信性门槛，不涉及准入与临床结局。',
  },
};

const EN: HomeCopy = {
  hero: {
    readingGuide:
      'Organised as 12 volumes: each answers exactly one question, and each stands alone — not one continuous long read.',
    positioning:
      'An undergraduate innovation-training project: we test whether medical-imaging AI evaluations can be trusted. The output is evidence, not a model.',
    summaryTitle: 'The whole project in three lines',
    summary: [
      {
        term: 'What we test',
        text: 'Whether the denominator, control, operating point and output contract are reproducible and auditable.',
      },
      {
        term: 'What we found',
        text: 'Of the four reversals, two hold across all six models and two only on some checkpoints; two results are negative.',
      },
      {
        term: 'What follows',
        text: 'The same number under a different scope is a different number, so scope must be cited with it.',
      },
    ],
  },
  stats: {
    labels: ['Six-model main matrix', 'All arms combined', 'MGD controlled perturbations'],
    notes: [
      'Scope: excludes the report-only model',
      'Scope: delivered units, not calls',
      'Scope: 17 classes on ground-truth masks',
    ],
  },
  sections: {
    index: {
      title: 'Pick a purpose, then a volume',
      description:
        "Four reading paths by purpose; each volume's cover states what it answers, who it is for, and how long it takes.",
    },
    denominator: {
      title: 'Different denominators, different conclusions',
      description:
        'Same models, different scope: call counts can differ by an order of magnitude. Select a tick to read its forbidden uses.',
    },
    reversals: {
      title: 'The conclusion before and after the preconditions are checked',
      description: 'Two reversals are validated across all six models, two only on some checkpoints. Drag the divider.',
    },
    negative: {
      eyebrow: 'Negative results',
      description: 'Nothing filtered, nothing softened: negative results and pre-registered criteria are published as they are.',
      plateTitle: 'Selective trust and MGD pre-registration',
    },
    lines: {
      title: 'One line tests identifiability, the other tests decision alignment',
      description: 'Both lines share one method: declare preconditions, run falsifiable tests, then state conclusions.',
    },
    milestones: {
      title: 'From application to completion',
      description: 'Key nodes only; submission scheduling and both closing paths live on the full timeline.',
    },
    figures: {
      title: 'Conclusions on the charts, recomputable quantities in the tables',
      description: (shown, total) => `Only the ${shown} figures behind this page's claims; the full library has ${total}.`,
    },
    ecosystem: {
      title: 'Three places to take part',
      description: 'Live data, moderated messages, local-only verification — none of them needs an account.',
      cards: [
        { term: 'Observe', description: 'Live presence, event stream and milestone progress.', link: 'See live data' },
        { term: 'Write', description: 'Messages go through moderation before they are published.', link: 'Open the wall' },
        {
          term: 'Verify',
          description: 'SHA-256 is computed in your browser and diffed against the public manifest.',
          link: 'Verify one file yourself',
        },
      ],
    },
  },
  closing: {
    title: 'First, what we can and cannot say',
    body: 'None of the three papers is submitted and none has a platform ID; negative results are published as they are. The scope page gives the basis and fallback wording, the artifacts page gives a file-by-file manifest.',
    footnote:
      'This project is a pre-translation bar for evaluation trustworthiness; it does not cover clinical clearance or clinical outcomes.',
  },
};

const COPY: Record<Locale, HomeCopy> = { zh: ZH, en: EN };

export function getHomeCopy(locale: Locale): HomeCopy {
  return COPY[locale];
}
