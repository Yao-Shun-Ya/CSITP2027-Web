// 卷宗元数据：全站 12 卷的「封面信息」。
//
// 为什么放在 lib 而不是 content/*.json：
// 这份数据是导航与引导的结构性元数据（卷号、路径归属、关系类型），
// 不是对外事实，不需要也不应该进入 claims / content 的校验管线；
// 文案本身仍需中英两份，因此按 locale 取值。

import type { Locale } from '@/lib/i18n/config';

export type FolioPathId = 'conclusion' | 'evidence' | 'verify' | 'progress';

export type FolioRelation = 'evidence' | 'same-source' | 'parallel' | 'next';

export interface FolioRelationLink {
  href: string;
  relation: FolioRelation;
}

export interface Folio {
  /** 卷号：00 是总目（首页），其余按导航顺序编号。 */
  no: string;
  href: string;
  title: Record<Locale, string>;
  /** 这一卷回答什么问题。 */
  question: Record<Locale, string>;
  /** 读完你会得到什么。 */
  gains: Record<Locale, string[]>;
  /** 适合谁。 */
  audience: Record<Locale, string>;
  /** 大概需要多久。 */
  minutes: Record<Locale, string>;
  /** 只有一分钟时直接看哪里。 */
  quick: { label: Record<Locale, string>; href: string };
  /** 相关卷宗：关系类型必须写清楚，避免读者以为页面是连着读的。 */
  related: FolioRelationLink[];
  /** 归属的阅读路径。 */
  paths: FolioPathId[];
}

const FOLIOS: readonly Folio[] = [
  {
    no: '00',
    href: '/',
    title: { zh: '总目', en: 'Index' },
    question: {
      zh: '这份档案一共 12 卷，我该从哪一卷开始？',
      en: 'This dossier has 12 volumes. Where should I start?',
    },
    gains: {
      zh: ['四条阅读路径与 12 卷总目', '每卷回答什么、适合谁、要多久', '页面彼此独立的说明'],
      en: ['Four reading paths and the index of 12 volumes', 'What each volume answers, who it suits, how long it takes', 'Why the pages are independent'],
    },
    audience: { zh: '第一次来的人', en: 'First-time visitors' },
    minutes: { zh: '2 分钟', en: '2 min' },
    quick: { label: { zh: '直接看 12 卷总目', en: 'Jump to the index' }, href: '#index' },
    related: [
      { href: '/research', relation: 'next' },
      { href: '/reversals', relation: 'parallel' },
    ],
    paths: ['conclusion', 'evidence', 'verify', 'progress'],
  },
  {
    no: '01',
    href: '/research',
    title: { zh: '研究总览', en: 'Research' },
    question: {
      zh: '这个项目到底在检验什么？两条研究线怎么共用同一套方法？',
      en: 'What does this project actually test, and how do the two lines share one method?',
    },
    gains: {
      zh: ['「规范—工具—应用」链条', '四项前置条件与调用台账', '预注册判据的裁决结果'],
      en: ['The spec-tool-application chain', 'Four preconditions and the call ledger', 'The preregistered verdicts'],
    },
    audience: { zh: '想先搞清方法的人', en: 'Readers who want the method first' },
    minutes: { zh: '4 分钟', en: '4 min' },
    quick: { label: { zh: '先看链条图', en: 'Start with the chain' }, href: '#chain' },
    related: [
      { href: '/reversals', relation: 'evidence' },
      { href: '/figures', relation: 'evidence' },
      { href: '/compliance', relation: 'parallel' },
    ],
    paths: ['conclusion', 'evidence'],
  },
  {
    no: '02',
    href: '/reversals',
    title: { zh: '四个反转', en: 'Four Reversals' },
    question: {
      zh: '读者会得出的结论，和检查前置条件之后的结论，差在哪里？',
      en: 'How far is the conclusion a reader would draw from the one after checking preconditions?',
    },
    gains: {
      zh: ['四条反转的对照与证据', '可拖动的实验台', '每条反转的验证范围'],
      en: ['Side-by-side reversals with evidence', 'A draggable lab', 'The validation scope of each reversal'],
    },
    audience: { zh: '想读结论的人', en: 'Readers who want the conclusions' },
    minutes: { zh: '6 分钟', en: '6 min' },
    quick: { label: { zh: '先看第一反转', en: 'Start with the first reversal' }, href: '#r1' },
    related: [
      { href: '/research', relation: 'same-source' },
      { href: '/figures', relation: 'evidence' },
      { href: '/compliance', relation: 'parallel' },
    ],
    paths: ['conclusion'],
  },
  {
    no: '03',
    href: '/figures',
    title: { zh: '图表库', en: 'Figures' },
    question: {
      zh: '每个结论背后的图和数据表在哪里，口径是什么？',
      en: 'Where are the figures and data tables behind each claim, and what is their scope?',
    },
    gains: {
      zh: ['四组论文插图与图注', '可逐列查看的派生数据表', '每张图的出处与口径'],
      en: ['Four groups of figures with captions', 'Derived data tables column by column', 'Source and scope for each figure'],
    },
    audience: { zh: '想看证据的人', en: 'Readers who want the evidence' },
    minutes: { zh: '按需查阅', en: 'On demand' },
    quick: { label: { zh: '先看主论文组图', en: 'Start with the main figures' }, href: '#gallery' },
    related: [
      { href: '/reversals', relation: 'same-source' },
      { href: '/artifacts', relation: 'parallel' },
    ],
    paths: ['evidence'],
  },
  {
    no: '04',
    href: '/artifacts',
    title: { zh: '工件与工程', en: 'Artifacts' },
    question: {
      zh: '哪些东西可以被第三方逐项核对？',
      en: 'What can a third party check item by item?',
    },
    gains: {
      zh: ['校验和清单与发布包结构', '测试、门禁与版本', '两份工件各自的许可与 DOI 状态'],
      en: ['Checksum manifests and package layout', 'Tests, gates and versions', 'Licences and DOI status of both artifacts'],
    },
    audience: { zh: '想复现的人', en: 'Readers who want to reproduce' },
    minutes: { zh: '5 分钟', en: '5 min' },
    quick: { label: { zh: '先看校验和清单', en: 'Start with the checksums' }, href: '#checksums' },
    related: [
      { href: '/verify', relation: 'next' },
      { href: '/figures', relation: 'parallel' },
    ],
    paths: ['evidence', 'verify'],
  },
  {
    no: '05',
    href: '/verify',
    title: { zh: '可复现性验证器', en: 'Verifier' },
    question: {
      zh: '我手上的文件，和公开清单是同一个文件吗？',
      en: 'Is the file I hold the same file as the published manifest?',
    },
    gains: {
      zh: ['浏览器内计算的 SHA-256 比对', '逐行的一致与不一致', '文件不离开本机的说明'],
      en: ['In-browser SHA-256 comparison', 'Row-by-row match and mismatch', 'Why the file never leaves your machine'],
    },
    audience: { zh: '想自己验证的人', en: 'Readers who want to verify themselves' },
    minutes: { zh: '2 分钟', en: '2 min' },
    quick: { label: { zh: '直接拖文件进去', en: 'Drop a file in' }, href: '#verifier' },
    related: [
      { href: '/artifacts', relation: 'same-source' },
      { href: '/compliance', relation: 'parallel' },
    ],
    paths: ['verify'],
  },
  {
    no: '06',
    href: '/pulse',
    title: { zh: '活动脉搏', en: 'Pulse' },
    question: {
      zh: '这个站点此刻有人在看吗？数据流是活的还是摆拍？',
      en: 'Is anyone reading right now, and is the stream live or staged?',
    },
    gains: {
      zh: ['当前在线与实时事件', '近 30 天内容热度', '里程碑与实验脉冲'],
      en: ['Current presence and live events', 'Content heat over 30 days', 'Milestone and experiment pulses'],
    },
    audience: { zh: '想了解进展的人', en: 'Readers who want progress' },
    minutes: { zh: '2 分钟', en: '2 min' },
    quick: { label: { zh: '先看实时事件', en: 'Start with live events' }, href: '#events' },
    related: [
      { href: '/milestones', relation: 'parallel' },
      { href: '/news', relation: 'parallel' },
    ],
    paths: ['progress'],
  },
  {
    no: '07',
    href: '/milestones',
    title: { zh: '里程碑', en: 'Milestones' },
    question: {
      zh: '从申报到结题要过哪些节点，现在走到哪一步？',
      en: 'Which checkpoints lie between application and closure, and where are we now?',
    },
    gains: {
      zh: ['完整时间线与关键节点', '中期检查的验收口径', '两条结题路径的差异'],
      en: ['The full timeline and key checkpoints', 'What the midterm review looks at', 'How the two closure paths differ'],
    },
    audience: { zh: '关心进度与验收的人', en: 'Readers who care about progress and acceptance' },
    minutes: { zh: '4 分钟', en: '4 min' },
    quick: { label: { zh: '先看关键节点', en: 'Start with key checkpoints' }, href: '#timeline' },
    related: [
      { href: '/news', relation: 'parallel' },
      { href: '/team', relation: 'parallel' },
    ],
    paths: ['progress'],
  },
  {
    no: '08',
    href: '/team',
    title: { zh: '团队', en: 'Team' },
    question: {
      zh: '谁在做这件事，分工与学科结构是什么？',
      en: 'Who is doing this, and how is the work divided?',
    },
    gains: {
      zh: ['负责人与两位指导教师', '六人成员的分工与重点', '学科结构与可核实标识'],
      en: ['The lead and two advisors', 'Six members with roles and focus', 'Discipline mix and verifiable identifiers'],
    },
    audience: { zh: '想了解人的读者', en: 'Readers who want the people' },
    minutes: { zh: '3 分钟', en: '3 min' },
    quick: { label: { zh: '先看分工表', en: 'Start with the roles table' }, href: '#members' },
    related: [
      { href: '/milestones', relation: 'parallel' },
      { href: '/compliance', relation: 'parallel' },
    ],
    paths: ['progress'],
  },
  {
    no: '09',
    href: '/news',
    title: { zh: '动态', en: 'News' },
    question: {
      zh: '最近发生了什么变化？',
      en: 'What changed recently?',
    },
    gains: {
      zh: ['按时间倒序的进展记录', '阴性结果与开源发布的公告', '每篇的分类与摘要'],
      en: ['Reverse-chronological progress notes', 'Announcements of negative results and releases', 'Category and summary for each entry'],
    },
    audience: { zh: '想跟进展的人', en: 'Readers who follow progress' },
    minutes: { zh: '按需阅读', en: 'On demand' },
    quick: { label: { zh: '先看最新一篇', en: 'Start with the latest entry' }, href: '#list' },
    related: [
      { href: '/milestones', relation: 'parallel' },
      { href: '/pulse', relation: 'parallel' },
    ],
    paths: ['progress'],
  },
  {
    no: '10',
    href: '/guestbook',
    title: { zh: '留言板', en: 'Guestbook' },
    question: {
      zh: '别人怎么看这件事？我能不能留下一条？',
      en: 'What do others think, and can I leave a note?',
    },
    gains: {
      zh: ['公开留言与四种回应', '先审核后公开的规则', '一条可以自己写的回执'],
      en: ['Public notes with four reactions', 'The review-before-publish rule', 'A slip you can write yourself'],
    },
    audience: { zh: '想参与的人', en: 'Readers who want to take part' },
    minutes: { zh: '2 分钟', en: '2 min' },
    quick: { label: { zh: '直接写一条', en: 'Write one now' }, href: '#form' },
    related: [
      { href: '/pulse', relation: 'parallel' },
      { href: '/compliance', relation: 'parallel' },
    ],
    paths: ['progress'],
  },
  {
    no: '11',
    href: '/compliance',
    title: { zh: '口径与声明', en: 'Compliance' },
    question: {
      zh: '我们能说什么、不能说什么？哪些结论是阴性的？',
      en: 'What may we claim, what may we not, and which conclusions are negative?',
    },
    gains: {
      zh: ['成果状态与阴性结果声明', '验证范围与不可写清单', '每条声明的依据与替代说法'],
      en: ['Status and negative-result statements', 'Validation scope and the do-not-write list', 'Basis and replacement wording for each statement'],
    },
    audience: { zh: '要引用我们之前的人', en: 'Anyone about to cite us' },
    minutes: { zh: '3 分钟', en: '3 min' },
    quick: { label: { zh: '先看不可写清单', en: 'Start with the do-not-write list' }, href: '#forbidden' },
    related: [
      { href: '/reversals', relation: 'same-source' },
      { href: '/artifacts', relation: 'parallel' },
    ],
    paths: ['conclusion', 'verify'],
  },
];

export const FOLIO_COUNT = FOLIOS.length;

export function getFolios(): readonly Folio[] {
  return FOLIOS;
}

export function getFolioByHref(href: string): Folio | undefined {
  return FOLIOS.find((folio) => folio.href === href);
}

/**
 * 按当前路径解析卷宗：/research/a-line 归到 /research 这一卷。
 * 找不到时返回 undefined（例如 /login、/admin 不属于任何卷）。
 */
export function resolveFolio(pathname: string): Folio | undefined {
  if (pathname === '/') {
    return FOLIOS[0];
  }

  return FOLIOS.find((folio) => folio.href !== '/' && (pathname === folio.href || pathname.startsWith(`${folio.href}/`)));
}

export function getFolioTitle(folio: Folio, locale: Locale): string {
  return folio.title[locale];
}
