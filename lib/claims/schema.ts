// claims.json 的结构校验。放在独立文件里且只用相对导入，
// 这样 scripts/ 下的校验脚本能直接用 node 原生类型剥离加载它（脚本不走 @/ 别名）。
import { z } from 'zod';

export const localizedTextSchema = z.strictObject({
  zh: z.string().min(1),
  en: z.string().min(1),
});

// 单位后缀允许为空：百分比这类已经把符号写进 display 的 claim 不需要再拼后缀。
export const localizedUnitSchema = z.strictObject({
  zh: z.string(),
  en: z.string(),
});

export const claimSchema = z.strictObject({
  id: z.string().min(1),
  value: z.union([z.number(), z.string()]),
  display: z.string().min(1),
  /**
   * 英文显示文本（可选）。当 display 本身是中文表述（如「27 万余次」「约 6.66 万」）时，
   * 英文页面不能把中文原样渲染出去，所以给这些 claim 一个英文 display。
   * 缺省时英文回退到 display。
   */
  displayEn: z.string().min(1).optional(),
  unit: z.string().min(1),
  unitLabel: localizedUnitSchema,
  label: localizedTextSchema,
  context: localizedTextSchema,
  source: z.string().min(1),
  forbidden: z.array(z.string().min(1)),
});

export const claimsFileSchema = z.strictObject({
  $schema: z.string().min(1).optional(),
  version: z.string().min(1),
  claims: z.array(claimSchema).min(1),
});

export type LocalizedText = z.infer<typeof localizedTextSchema>;
export type LocalizedUnit = z.infer<typeof localizedUnitSchema>;
export type ClaimRecord = z.infer<typeof claimSchema>;
export type ClaimsFile = z.infer<typeof claimsFileSchema>;
