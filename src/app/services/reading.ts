import { GLOSS_LOG_ID, GLOSS_LOG_KIND, addGlossClick, readGlossLog } from '../../core/coverage';
import { toDay, type Clock } from '../../core/day';
import { TEXT_LOG_KIND, addSeen, markThird, readTextLog, type PathStage, type TextLog, type TextSeen, type ThirdMark } from '../../core/reading';
import type { Day, LangId } from '../../core/types';
import type { StorageAdapter } from '../../storage/adapter';

// 文章的讀聽紀錄與點字紀錄：讀出來、寫進去。檢視（src/views/）不碰儲存，由畫面呼叫這裡。
// - 讀聽紀錄存在 packState：kind 是 'text'，id 是文章的 id。規則在 src/core/reading.ts。
// - 點字紀錄也在 packState：kind 是 'gloss'，一個語言一筆。規則在 src/core/coverage.ts。
//
// 這裡不寫作答紀錄與回合紀錄（那只有 services/round.ts 可以寫）。

/** 這個語言每一篇文章的讀聽紀錄。鍵是文章的 id。 */
export async function loadTextLogs(storage: StorageAdapter, lang: LangId): Promise<Map<string, TextLog>> {
  const rows = await storage.listPackState(lang, TEXT_LOG_KIND);
  return new Map(rows.map((row) => [row.id, readTextLog(row.value)]));
}

/**
 * day：這一筆記在哪一天。今天的路由畫面給（它挑今天這一篇時用的那一天），
 * 這樣跨過半夜才做完，紀錄還是記在開始的那一天，畫面接得下去。沒給就是現在這一天。
 */
async function update(
  storage: StorageAdapter,
  clock: Clock,
  lang: LangId,
  textId: string,
  change: (log: TextLog, day: Day) => TextLog,
  onDay?: Day,
): Promise<void> {
  const now = clock.now();
  const day = onDay ?? toDay(now);
  const at = now.toISOString();
  const saved = await storage.getPackState(lang, TEXT_LOG_KIND, textId);
  const before = readTextLog(saved?.value);
  const after = change(before, day);
  if (after === before) return;
  await storage.setPackState({ lang, kind: TEXT_LOG_KIND, id: textId, value: after, updatedAt: at });
  // 只有聽讀的日子也要算「今天碰過」，首頁的幾天沒碰才看得到。使用者自己按的那一筆不蓋掉。
  const touched = (await storage.listTouches(lang, day)).some((t) => t.day === day);
  if (!touched) await storage.touch({ lang, day, how: 'open', at });
}

/** 記一筆：這一天聽讀了這一篇。同一天同一種只記一次。 */
export function recordSeen(
  storage: StorageAdapter,
  clock: Clock,
  lang: LangId,
  textId: string,
  entry: Pick<TextSeen, 'stage' | 'mode'>,
  onDay?: Day,
): Promise<void> {
  return update(storage, clock, lang, textId, (log, day) => addSeen(log, { ...entry, day }), onDay);
}

/**
 * 第三步做了：標在那一天、那一種的那一筆上。mark 是哪一種第三步：said 是說了一句，out 是站外的那一步。
 * 那一筆不存在就是出了差錯（畫面顯示的和存著的對不起來），要讓畫面知道，不能默默不動。
 */
async function recordThird(
  storage: StorageAdapter,
  clock: Clock,
  lang: LangId,
  textId: string,
  onDay: Day,
  stage: PathStage,
  mark: ThirdMark,
): Promise<void> {
  let found = false;
  await update(
    storage,
    clock,
    lang,
    textId,
    (log, day) => {
      const next = markThird(log, day, mark, stage);
      found = next !== log || log.seen.some((entry) => entry.day === day && entry.stage === stage && entry[mark] === true);
      return next;
    },
    onDay,
  );
  if (!found) throw new Error('找不到今天這一篇的紀錄，請回首頁再進來一次。');
}

/** 第三步「說一句」做了。 */
export function recordSaid(storage: StorageAdapter, clock: Clock, lang: LangId, textId: string, onDay: Day, stage: PathStage): Promise<void> {
  return recordThird(storage, clock, lang, textId, onDay, stage, 'said');
}

/** 第三步是站外的那一步（去看一段）：按了「看了」。站不知道實際看了沒有，和「說了」一樣是自己按的。 */
export function recordOut(storage: StorageAdapter, clock: Clock, lang: LangId, textId: string, onDay: Day, stage: PathStage): Promise<void> {
  return recordThird(storage, clock, lang, textId, onDay, stage, 'out');
}

/** 點字紀錄一筆一筆排著寫：連點幾個字時，後一筆讀到的才會是前一筆寫完的樣子。 */
const lookupQueue = new WeakMap<StorageAdapter, Promise<void>>();

/**
 * 點了一個字看註解：記下這個字是哪一天點的。key 是 core/coverage.ts 的 wordRefAt() 給的。
 * 同一個字同一天只寫一次。可理解度靠這個知道哪些字還不會；這不是作答紀錄，也不算「今天碰過」。
 */
export function recordLookup(storage: StorageAdapter, clock: Clock, lang: LangId, key: string, onDay?: Day): Promise<void> {
  const run = async (): Promise<void> => {
    const now = clock.now();
    const saved = await storage.getPackState(lang, GLOSS_LOG_KIND, GLOSS_LOG_ID);
    const before = readGlossLog(saved?.value);
    const after = addGlossClick(before, key, onDay ?? toDay(now));
    if (after === before) return;
    await storage.setPackState({ lang, kind: GLOSS_LOG_KIND, id: GLOSS_LOG_ID, value: after, updatedAt: now.toISOString() });
  };
  const next = (lookupQueue.get(storage) ?? Promise.resolve()).then(run, run);
  // 這一筆失敗不擋後面的：排隊用的那一份把錯誤吃掉，回傳給呼叫端的那一份照樣會丟。
  lookupQueue.set(
    storage,
    next.catch(() => undefined),
  );
  return next;
}
