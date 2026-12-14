// content/ 下所有 JSON 与 MDX frontmatter 的 zod schema。
// 只用相对导入，便于 scripts/ 下的校验脚本用 node 原生类型剥离直接加载。
import { z } from 'zod';
import {
  claimSchema,
  claimsFileSchema,
  localizedTextSchema,
  localizedUnitSchema,
} from '../claims/schema';

export { claimSchema, claimsFileSchema, localizedTextSchema, localizedUnitSchema };
export type {
  ClaimRecord,
  ClaimsFile,
  LocalizedText,
  LocalizedUnit,
} from '../claims/schema';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期必须为 YYYY-MM-DD');

// ---------- site.json ----------

export const navItemSchema = z.strictObject({
  href: z.string().min(1),
  label: localizedTextSchema,
});

export const socialItemSchema = z.strictObject({
  kind: z.enum(['github', 'doi', 'orcid', 'email']),
  href: z.string().min(1),
  label: z.string().min(1),
});

export const advisorSchema = z.strictObject({
  name: z.string().min(1),
  title: z.string().min(1),
  affiliation: localizedTextSchema,
  focus: localizedTextSchema,
});

export const repoSchema = z.strictObject({
  name: z.string().min(1),
  license: z.string().min(1),
  version: z.string().min(1),
  href: z.string().min(1).nullable(),
  doi: z.string().min(1).nullable(),
  note: localizedTextSchema,
});

export const siteSchema = z.strictObject({
  version: z.string().min(1),
  title: localizedTextSchema,
  description: localizedTextSchema,
  project: z.strictObject({
    name: localizedTextSchema,
    nameEn: z.string().min(1),
    type: z.string().min(1),
    period: localizedTextSchema,
    status: localizedTextSchema,
  }),
  lead: z.strictObject({
    name: z.string().min(1),
    nameEn: z.string().min(1),
    orcid: z.string().min(1),
    affiliation: localizedTextSchema,
  }),
  advisors: z.array(advisorSchema).min(1),
  nav: z.array(navItemSchema).min(1),
  social: z.array(socialItemSchema),
  repos: z.array(repoSchema).min(1),
  license: z.strictObject({
    code: z.string().min(1),
    fonts: z.string().min(1),
  }),
  updatedAt: isoDate,
});

// ---------- figures.json ----------

export const figureSchema = z.strictObject({
  id: z.string().min(1),
  group: z.enum(['main', 'bench', 'stage2', 'mgd']),
  title: localizedTextSchema,
  caption: localizedTextSchema,
  src: z.string().min(1),
  pdf: z.string().min(1).optional(),
  alt: localizedTextSchema,
  // source 可能是纯字符串（保留兼容），也可能是 {zh,en}（英文站要能读）。
  source: z.union([z.string().min(1), localizedTextSchema]),
  relatedClaims: z.array(z.string().min(1)),
});

export const figuresFileSchema = z.strictObject({
  version: z.string().min(1),
  figures: z.array(figureSchema).min(1),
});

// ---------- datasets.json ----------

export const datasetColumnSchema = z.strictObject({
  key: z.string().min(1),
  label: localizedTextSchema,
  unit: z.string().min(1).optional(),
  type: z.enum(['number', 'string']),
});

export const datasetSchema = z.strictObject({
  id: z.string().min(1),
  title: localizedTextSchema,
  description: localizedTextSchema,
  file: z.string().min(1),
  columns: z.array(datasetColumnSchema).min(1),
  // source 可能是纯字符串（保留兼容），也可能是 {zh,en}（英文站要能读）。
  source: z.union([z.string().min(1), localizedTextSchema]),
  relatedClaims: z.array(z.string().min(1)),
});

export const datasetsFileSchema = z.strictObject({
  version: z.string().min(1),
  datasets: z.array(datasetSchema).min(1),
});

// ---------- reversals.json ----------

const linearReadoutSchema = z.strictObject({
  id: z.string().min(1),
  mode: z.literal('linear'),
  label: localizedTextSchema,
  unit: localizedUnitSchema,
  from: z.number(),
  to: z.number(),
  note: localizedTextSchema.optional(),
});

const constantReadoutSchema = z.strictObject({
  id: z.string().min(1),
  mode: z.literal('constant'),
  label: localizedTextSchema,
  unit: localizedUnitSchema,
  value: z.number(),
  note: localizedTextSchema.optional(),
});

const stepReadoutSchema = z.strictObject({
  id: z.string().min(1),
  mode: z.literal('step'),
  label: localizedTextSchema,
  unit: localizedUnitSchema,
  values: z.record(z.string().min(1), z.number()),
  note: localizedTextSchema.optional(),
});

export const readoutSchema = z.discriminatedUnion('mode', [
  linearReadoutSchema,
  constantReadoutSchema,
  stepReadoutSchema,
]);

const sliderInteractiveSchema = z.strictObject({
  kind: z.literal('slider'),
  control: z.strictObject({
    label: localizedTextSchema,
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    default: z.number(),
    unit: localizedUnitSchema,
    hint: localizedTextSchema,
  }),
  readouts: z.array(readoutSchema).min(1),
});

const toggleInteractiveSchema = z.strictObject({
  kind: z.literal('toggle'),
  control: z.strictObject({
    label: localizedTextSchema,
    options: z
      .array(
        z.strictObject({
          // 可能是纯字符串，也可能是 {zh,en}（英文站要能读复合文字量）。
          value: z.union([z.string().min(1), localizedTextSchema]),
          label: localizedTextSchema,
        }),
      )
      .min(2),
    default: z.string().min(1),
    hint: localizedTextSchema,
  }),
  readouts: z.array(readoutSchema).min(1),
});

export const interactiveSchema = z.discriminatedUnion('kind', [
  sliderInteractiveSchema,
  toggleInteractiveSchema,
]);

export const evidenceSchema = z.strictObject({
  label: localizedTextSchema,
  // 可能是纯字符串，也可能是 {zh,en}（英文站要能读「91 种答案 / 众数 34.7%」这类复合文字量）。
  value: z.union([z.string().min(1), localizedTextSchema]),
  unit: localizedUnitSchema,
  note: localizedTextSchema.optional(),
});

export const reversalSchema = z.strictObject({
  id: z.enum(['r1', 'r2', 'r3', 'r4']),
  code: z.enum(['P1', 'P2', 'P3', 'P4']),
  title: localizedTextSchema,
  precondition: localizedTextSchema,
  naiveConclusion: localizedTextSchema,
  auditedConclusion: localizedTextSchema,
  evidence: z.array(evidenceSchema).min(1),
  scope: localizedTextSchema,
  source: z.union([z.string().min(1), localizedTextSchema]),
  relatedClaims: z.array(z.string().min(1)).min(1),
  interactive: interactiveSchema,
});

export const reversalsFileSchema = z.strictObject({
  version: z.string().min(1),
  reversals: z.array(reversalSchema).min(4).max(4),
});

// ---------- timeline.json ----------

export const timelineItemSchema = z.strictObject({
  id: z.string().min(1),
  date: isoDate,
  title: localizedTextSchema,
  description: localizedTextSchema,
  status: z.enum(['done', 'active', 'planned']),
  category: z.enum(['application', 'research', 'submission', 'milestone', 'publication']),
  highlight: z.boolean(),
});

export const timelineFileSchema = z.strictObject({
  version: z.string().min(1),
  items: z.array(timelineItemSchema).min(1),
});

// ---------- team.json ----------

const leadSchema = z.strictObject({
  name: z.string().min(1),
  nameEn: z.string().min(1),
  role: localizedTextSchema,
  focus: localizedTextSchema,
  major: z.string().min(1),
  note: localizedTextSchema.optional(),
});

const teamAdvisorSchema = z.strictObject({
  name: z.string().min(1),
  title: z.string().min(1),
  role: localizedTextSchema,
  focus: localizedTextSchema,
  affiliation: localizedTextSchema,
});

const memberSchema = z.strictObject({
  name: z.string().min(1),
  role: localizedTextSchema,
  focus: localizedTextSchema,
  major: z.string().min(1),
  note: localizedTextSchema.optional(),
});

export const teamSchema = z.strictObject({
  version: z.string().min(1),
  lead: leadSchema,
  advisors: z.array(teamAdvisorSchema).min(1),
  members: z.array(memberSchema).min(1),
  structure: localizedTextSchema,
});

// ---------- compliance.json ----------

export const complianceStatementSchema = z.strictObject({
  id: z.string().min(1),
  category: z.enum(['status', 'negative', 'scope', 'license', 'ethics']),
  title: localizedTextSchema,
  body: localizedTextSchema,
  basis: z.string().min(1),
});

export const forbiddenItemSchema = z.strictObject({
  id: z.string().min(1),
  // 这三条以前是 zhOnlyText：数据层虽然写了 en，zod 会在 loader 里把它剥掉，
  // 于是英文站的「不可写清单」整表中文。改成 localizedTextSchema 后，数据补 en 即生效。
  forbidden: localizedTextSchema,
  reason: localizedTextSchema,
  replacement: localizedTextSchema,
});

export const complianceSchema = z.strictObject({
  version: z.string().min(1),
  statements: z.array(complianceStatementSchema).min(1),
  forbidden: z.array(forbiddenItemSchema).min(1),
});

// ---------- MDX frontmatter ----------

// YAML 会把未加引号的 2026-11-24 解析成 Date、把 2026 解析成 number，
// 这里先规整成字符串再校验，避免为了迁就解析器而在 frontmatter 里到处加引号。
const frontmatterString = z.preprocess((value) => {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'number') {
    return String(value);
  }
  return value;
}, z.string().min(1));

const frontmatterDate = z.preprocess((value) => {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return value;
}, isoDate);

export const mdxFrontmatterSchema = z.strictObject({
  title: frontmatterString,
  date: frontmatterDate,
  summary: frontmatterString,
  category: frontmatterString,
  lang: z.enum(['zh', 'en']),
  status: z.enum(['draft', 'published', 'archived']),
  tags: z.array(frontmatterString).min(1),
  targetDate: frontmatterDate.optional(),
});

export type Site = z.infer<typeof siteSchema>;
export type NavItem = z.infer<typeof navItemSchema>;
export type SocialItem = z.infer<typeof socialItemSchema>;
export type Repo = z.infer<typeof repoSchema>;
export type Figure = z.infer<typeof figureSchema>;
export type FiguresFile = z.infer<typeof figuresFileSchema>;
export type FigureGroup = Figure['group'];
export type DatasetColumn = z.infer<typeof datasetColumnSchema>;
export type Dataset = z.infer<typeof datasetSchema>;
export type DatasetsFile = z.infer<typeof datasetsFileSchema>;
export type Readout = z.infer<typeof readoutSchema>;
export type Interactive = z.infer<typeof interactiveSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
export type Reversal = z.infer<typeof reversalSchema>;
export type ReversalsFile = z.infer<typeof reversalsFileSchema>;
export type TimelineItem = z.infer<typeof timelineItemSchema>;
export type TimelineFile = z.infer<typeof timelineFileSchema>;
export type Team = z.infer<typeof teamSchema>;
export type TeamMember = z.infer<typeof memberSchema>;
export type ComplianceStatement = z.infer<typeof complianceStatementSchema>;
export type ForbiddenItem = z.infer<typeof forbiddenItemSchema>;
export type Compliance = z.infer<typeof complianceSchema>;
export type MdxFrontmatter = z.infer<typeof mdxFrontmatterSchema>;
