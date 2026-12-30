import { z } from 'zod';

// 每筆內容共通的欄位。語言專屬的型態用 itemSchema() 接在後面。

export const DaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期要寫成 YYYY-MM-DD');

/** id 是小寫字母前綴加數字：n001、tb001、nm012、e01、g01。 */
export const IdSchema = z.string().regex(/^[a-z]+\d+$/, 'id 是小寫字母前綴加數字，例如 n001');

/** 不能是空字串；沒有就整個欄位不要寫。 */
export const TextSchema = z.string().min(1, '不能是空字串；沒有就不要寫這個欄位');

const baseShape = {
  /** 補充說明，答完或展開時顯示。 */
  note: TextSchema.optional(),
  /** Claude 對「有疑問」的回覆。 */
  reply: TextSchema.optional(),
  /** 具名子集，例如 core。 */
  sets: z.array(TextSchema).min(1).optional(),
  /** Phase 3 英文：教過的日期。 */
  taught: DaySchema.optional(),
  /** 同型態裡的排序，不能重複。 */
  order: z.number().int().nonnegative(),
  addedOn: DaySchema,
  /** 改過幾次，從 1 開始。 */
  rev: z.number().int().positive(),
  /** 校對過的日期。還沒校對就不寫。 */
  checkedOn: DaySchema.optional(),
};

/** 一種內容型態的 schema：共通欄位加上這個型態自己的欄位。多寫的欄位會被擋下來。 */
export function itemSchema<T extends string, S extends z.ZodRawShape>(type: T, shape: S) {
  return z.strictObject({
    id: IdSchema,
    type: z.literal(type),
    ...shape,
    ...baseShape,
  });
}

/** 驗證時回報的一個問題。 */
export interface Issue {
  file: string;
  id?: string;
  path?: string;
  message: string;
}

/** 把一個檔的內容（應該是陣列）逐筆過 schema，回傳通過的項目和問題。 */
export function parseItems<T>(
  file: string,
  raw: unknown,
  schema: z.ZodType<T>,
): { items: T[]; issues: Issue[] } {
  const issues: Issue[] = [];
  const items: T[] = [];
  if (!Array.isArray(raw)) {
    issues.push({ file, message: '這個檔的最外層要是陣列' });
    return { items, issues };
  }
  raw.forEach((entry, index) => {
    const parsed = schema.safeParse(entry);
    if (parsed.success) {
      items.push(parsed.data);
      return;
    }
    const id =
      entry && typeof entry === 'object' && typeof (entry as { id?: unknown }).id === 'string'
        ? (entry as { id: string }).id
        : `第 ${index + 1} 筆`;
    for (const issue of parsed.error.issues) {
      issues.push({ file, id, path: issue.path.join('.'), message: issue.message });
    }
  });
  return { items, issues };
}

/** 把一個檔的內容（一個物件）過 schema。 */
export function parseObject<T>(
  file: string,
  raw: unknown,
  schema: z.ZodType<T>,
): { value: T | undefined; issues: Issue[] } {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { value: parsed.data, issues: [] };
  return {
    value: undefined,
    issues: parsed.error.issues.map((issue) => ({ file, path: issue.path.join('.'), message: issue.message })),
  };
}
