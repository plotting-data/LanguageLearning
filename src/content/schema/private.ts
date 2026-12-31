import { z } from 'zod';
import { LANG_IDS } from '../../core/types';
import { PRIVATE_PACK_FORMAT, PRIVATE_PACK_VERSION } from '../version';
import { DaySchema, IdSchema, type Issue } from './base';
import { SentenceSchema, TextItemSchema, WordSchema } from './shared';

// 不公開的那一包：課本、講義、課堂對話這些不放進公開 content/ 的教材。
// 登入之後從雲端抓下來，和公開的內容合在一起用（docs/ARCHITECTURE.md 第 18 節）。
//
// 句子、文章、字的形狀和公開的完全一樣，用的是同一個 schema。
// 這個檔在執行期不直接載入：裝置抓到新的一包時才動態載入來驗。

export const PrivatePackSchema = z.strictObject({
  format: z.literal(PRIVATE_PACK_FORMAT),
  version: z.literal(PRIVATE_PACK_VERSION),
  lang: z.enum(LANG_IDS),
  /** 這一包哪一天改的。只給人看。 */
  updated: DaySchema.optional(),
  /**
   * 課堂的對話，新的在前：第一個是這週的。今天的路要開新的一篇時，先開這裡還沒開過的。
   * 每週把新的加在最前面，舊的留著：哪一週沒練，那一篇之後還是會輪到。
   * 老師一週發好幾份，只列要練的那一份，其他幾份只進文章清單。
   */
  week: z.array(IdSchema).optional(),
  /** 這一包自己帶的核心名單。公開的 pack.json 不能列不公開的題，所以由這一包帶；合併時排在公開的前面。 */
  core: z.array(IdSchema).optional(),
  items: z.strictObject({
    sentence: z.array(SentenceSchema).optional(),
    text: z.array(TextItemSchema).optional(),
    word: z.array(WordSchema).optional(),
  }),
});
export type PrivatePack = z.infer<typeof PrivatePackSchema>;

export type PrivatePackParse =
  | { ok: true; pack: PrivatePack }
  /** newer：格式版本比這個程式新，要等程式更新。 */
  | { ok: false; newer: boolean; issues: Issue[] };

/** 把抓下來（或要放上去）的一包過 schema。file 是回報問題時用的檔名。 */
export function parsePrivatePack(raw: unknown, file = 'pack.json'): PrivatePackParse {
  const version = raw !== null && typeof raw === 'object' ? (raw as { version?: unknown }).version : undefined;
  if (typeof version === 'number' && version > PRIVATE_PACK_VERSION) {
    return { ok: false, newer: true, issues: [{ file, path: 'version', message: '這一包的格式比這個版本的程式新' }] };
  }
  const parsed = PrivatePackSchema.safeParse(raw);
  if (parsed.success) return { ok: true, pack: parsed.data };
  return {
    ok: false,
    newer: false,
    issues: parsed.error.issues.map((issue) => ({ file, path: issue.path.join('.'), message: issue.message })),
  };
}
