import { z } from 'zod';
import { IdSchema, TextSchema } from './base';

// 「去練」和「去看」的連結。內容用它指向一個練習範圍或一個檢視。

export const WhereSchema = z.record(
  z.string(),
  z.union([TextSchema, z.array(TextSchema).min(1), z.boolean()]),
);

/** 去練：{"drill": "de.case", "where": {"caseType": "dat"}} */
export const DrillLinkSchema = z.strictObject({
  drill: z.string().regex(/^[a-z]{2}\.[a-z]+$/, 'drill 要寫成「語言.名稱」，例如 de.noun'),
  where: WhereSchema.optional(),
  ids: z.array(IdSchema).min(1).optional(),
});

/** 去看：{"view": "grammar", "family": "語序"} 或 {"view": "grammar", "ids": ["g02"]} */
export const ViewLinkSchema = z.strictObject({
  view: z.enum(['grammar', 'sentences', 'errors', 'texts']),
  family: TextSchema.optional(),
  ids: z.array(IdSchema).min(1).optional(),
});

export const LinkSchema = z.union([DrillLinkSchema, ViewLinkSchema]);

export type DrillLink = z.infer<typeof DrillLinkSchema>;
export type ViewLink = z.infer<typeof ViewLinkSchema>;
export type Link = z.infer<typeof LinkSchema>;

export function isDrillLink(link: Link): link is DrillLink {
  return 'drill' in link;
}
