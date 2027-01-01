import type { TextItem } from '../../content/schema/shared';
import { GLOSS_LOG_ID, GLOSS_LOG_KIND, coverageOf, readGlossLog, type TextCoverage } from '../../core/coverage';
import { buildGlossIndex, type GlossIndex } from '../../core/gloss';
import { readDays } from '../../core/reading';
import type { Day, ItemBase, LangId } from '../../core/types';
import type { StorageAdapter } from '../../storage/adapter';
import type { ContentService, LoadedPack } from './content';
import { loadTextLogs } from './reading';

// 點字註解的詞條索引，以及每一篇文章的可理解度。規則在 src/core/gloss.ts 和 src/core/coverage.ts。
// 這個檔只讀不寫：點字紀錄由 services/reading.ts 寫。

export interface LexIndex {
  index: GlossIndex;
  /**
   * 詞條要讀的內容都載到了。
   * 少了一種的時候（剛更新完就離線、基礎字表還沒抓過）註解還能用載到的部分，但認字會不準：
   * 字表的字會被當成新字。所以這時候不記點字、也不標可理解度。語言包沒有提供詞條也算不完整。
   */
  complete: boolean;
}

/**
 * 同一份內容只建一次索引。鍵是內容服務本身，換一個服務（測試）就重建。
 * pack 是建的時候用的那一份：內容換了（登入後抓到新的不公開教材）拿到的會是另一個物件，就重建。
 */
const indexCache = new WeakMap<ContentService, Map<LangId, { pack: LoadedPack; index: Promise<LexIndex> }>>();

/**
 * 詞條索引：語言包說它的詞條要讀哪幾種內容（lexiconTypes），這裡把它們載齊再建。
 * 某一種載不到不會讓整個索引失敗：用載到的建，標成不完整，下一次再重試。
 */
export async function loadGlossIndex(content: ContentService, lang: LangId): Promise<LexIndex> {
  const pack = await content.load(lang);
  let byLang = indexCache.get(content);
  if (!byLang) {
    byLang = new Map();
    indexCache.set(content, byLang);
  }
  const have = byLang.get(lang);
  if (have && have.pack === pack) return have.index;

  const cache = byLang;
  const pending = (async (): Promise<LexIndex> => {
    const lexicon = pack.def.lexicon;
    if (!lexicon) return { index: buildGlossIndex([]), complete: false };
    const types = pack.def.lexiconTypes ?? [];
    const loaded = await Promise.allSettled(types.map((type) => content.loadItems(lang, type)));
    const byType = new Map<string, readonly ItemBase[]>();
    let complete = true;
    loaded.forEach((result, i) => {
      const type = types[i] as string;
      if (result.status === 'fulfilled') byType.set(type, result.value);
      else complete = false;
    });
    return { index: buildGlossIndex(lexicon((type) => byType.get(type) ?? pack.itemsOf(type)), pack.def.glossRules), complete };
  })();
  byLang.set(lang, { pack, index: pending });
  // 失敗的、不完整的不留在快取裡，下次才會重試（語言包沒有詞條的那種每次都重建，但它是空的，不花力氣）。
  pending.then(
    (result) => {
      if (!result.complete && cache.get(lang)?.index === pending) cache.delete(lang);
    },
    () => {
      if (cache.get(lang)?.index === pending) cache.delete(lang);
    },
  );
  return pending;
}

/**
 * 這個語言每一篇文章的可理解度。鍵是文章的 id。
 * 已會字集從三樣東西推導：點字紀錄、讀聽紀錄、每題的狀態。一開始都沒有也算得出來。
 * 詞條不完整（見 LexIndex）就沒有結果：這時候算出來的會把常用字都當成新字，寧可不標。
 * 語言包說不標（LangPack.coverage 是 false）也沒有結果：它的詞條不能當成「已經會的字」。
 */
export async function loadCoverage(
  deps: { storage: StorageAdapter; content: ContentService },
  lang: LangId,
): Promise<Map<string, TextCoverage> | undefined> {
  const { storage, content } = deps;
  const [pack, lex, texts, logs, glossRow, states] = await Promise.all([
    content.load(lang),
    loadGlossIndex(content, lang),
    content.loadItems(lang, 'text') as Promise<readonly TextItem[]>,
    loadTextLogs(storage, lang),
    storage.getPackState(lang, GLOSS_LOG_KIND, GLOSS_LOG_ID),
    storage.getItemStates(lang),
  ]);
  if (!lex.complete || pack.def.coverage === false) return undefined;
  const read = new Map<string, readonly Day[]>();
  for (const [id, log] of logs) read.set(id, readDays(log));
  return coverageOf({
    index: lex.index,
    texts,
    readDays: read,
    clicked: readGlossLog(glossRow?.value).clicked,
    weak: new Set(states.filter((state) => state.status === 'weak').map((state) => state.itemId)),
    levels: pack.meta.coverage,
  });
}
