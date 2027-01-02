import type { TextItem } from '../../content/schema/shared';
import { dayPath, type DayPath } from '../../core/daily';
import { diffDays, toDay, weekDays, type Clock } from '../../core/day';
import { pathPlan, type PathPlan } from '../../core/path';
import { countSeenSince, pickToday, seenDays, type TextLog, type TodayText } from '../../core/reading';
import { isScheduleUnset, suggestFor, type Schedule, type Suggestion } from '../../core/schedule';
import type { Day, LangId } from '../../core/types';
import { LANGS, hasLangPack, langName, sitePageOf, type SitePage } from '../../packs/registry';
import type { StorageAdapter } from '../../storage/adapter';
import type { ContentService, LoadedPack } from './content';
import { loadTextLogs } from './reading';
import { dueRoundMix, type RoundMix } from './round';

// 首頁要的東西，分兩份：
//
// - loadHome：今天是哪個語言、這週碰了哪幾天、每個語言幾天沒碰、週表。只讀使用者的資料，
//   不等內容，所以首頁一打開就有「今天：德文」和一顆按鈕。
// - loadLangToday：今天的路做到哪（三步、今天幾題、今天這一篇）。要等內容載入；
//   網路慢的時候晚一點才有，首頁在那之前先用 loadHome 知道的事決定按鈕。
//
// 三種時間（週表、週計畫、複習到期）互不引用，是在這裡才合在一起：
// 週表只說今天是哪個語言；到期數由回合服務算；讀聽紀錄決定今天這一篇。
// 這個檔只讀不寫。

export interface LangRow {
  lang: LangId;
  name: string;
  /** 已經有語言包。沒有的話首頁那一列連到舊頁面。 */
  hasPack: boolean;
  /** 幾天沒碰：0 是今天碰過；沒有任何紀錄就沒有。 */
  daysSince: number | undefined;
  /** 站裡的一頁獨立靜態頁（日文的行前八天）。有語言包就沒有。 */
  sitePage: SitePage | undefined;
  /** 舊頁面的網址。有語言包、有站內的頁面、或還沒貼，就沒有。 */
  oldPage: string | undefined;
}

export interface WeekCell {
  day: Day;
  /** 這一天有作答、讀聽紀錄或「今天碰過」（任何一個語言）。 */
  active: boolean;
  today: boolean;
}

export interface HomeModel {
  today: Day;
  /** 今天是哪個語言；彈性日是德文、只有第一步。 */
  suggestion: Suggestion;
  name: string;
  hasPack: boolean;
  /** 今天已經做完一輪今天的複習（今天這個語言）。 */
  reviewedToday: boolean;
  /** 今天這個語言沒有語言包、但站裡有一頁可以開：那一頁。 */
  sitePage: SitePage | undefined;
  /** 今天這個語言沒有語言包、站裡也沒有它的頁面時：舊頁面的網址（還沒貼就沒有）。 */
  oldPage: string | undefined;
  week: WeekCell[];
  /** 這週聽讀了幾篇。 */
  weekTexts: number;
  /** 這週從弱變會的題數。 */
  weakToKnown: number;
  rows: LangRow[];
  schedule: Schedule;
  /** 週表整張都還沒設定。 */
  scheduleUnset: boolean;
  /** 使用者自己寫的那一句（每天＿＿之後做三步）。沒寫是空字串。 */
  anchor: string;
}

/** 舊頁面的網址只收 https:// 開頭的；其他的當成沒貼。 */
export function safeOldPage(url: string | undefined): string | undefined {
  const trimmed = (url ?? '').trim();
  return /^https:\/\/\S+$/i.test(trimmed) ? trimmed : undefined;
}

/**
 * 一個語言在首頁開什麼，先後是：語言包 → 站裡的獨立頁面 → 使用者貼的舊頁面網址。
 * 這裡回的是後面兩樣：有語言包就都沒有；站裡有它的頁面就開那一頁，不看貼的網址（網址留在設定裡，不刪）。
 *
 * 語言包在前，所以日文語言包登記之後，首頁那天的按鈕自動改走語言包，登記表裡「行前八天」那一筆不用動。
 * 查語言包和站內頁面的兩個函式可以換掉，是給測試用的。
 */
export function outsidePack(
  lang: LangId,
  oldPages: Partial<Record<LangId, string>>,
  hasPack: (lang: LangId) => boolean = hasLangPack,
  pageOf: (lang: LangId) => SitePage | undefined = sitePageOf,
): Pick<LangRow, 'sitePage' | 'oldPage'> {
  if (hasPack(lang)) return { sitePage: undefined, oldPage: undefined };
  const sitePage = pageOf(lang);
  return { sitePage, oldPage: sitePage ? undefined : safeOldPage(oldPages[lang]) };
}

/** 這一天有沒有做完一輪今天的複習。舊頁面匯入的回合不算。 */
async function reviewedOn(storage: StorageAdapter, lang: LangId, day: Day): Promise<boolean> {
  return (await storage.listRounds(lang, 30)).some((r) => r.day === day && r.source === 'due' && !r.legacy);
}

export async function loadHome(deps: { storage: StorageAdapter; clock: Clock }): Promise<HomeModel> {
  const { storage, clock } = deps;
  const today = toDay(clock.now());
  const settings = await storage.getSettings();
  const schedule: Schedule = settings.schedule;
  const suggestion = suggestFor(schedule, today);
  const hasPack = hasLangPack(suggestion.lang);

  // 這週（週一到週日）哪幾天有碰：作答、讀聽紀錄、今天碰過，四個語言合起來看。
  const week = weekDays(today);
  const monday = week[0] as Day;
  const activeDays = new Set<Day>();
  const activeToday = new Set<LangId>();
  /** 每個語言最後一次有讀聽紀錄的日子。 */
  const lastSeen: Partial<Record<LangId, Day>> = {};
  let weekTexts = 0;
  let weakToKnown = 0;
  for (const { id } of LANGS) {
    const days = new Set<Day>();
    for (const attempt of await storage.listAttempts({ lang: id, since: monday })) days.add(attempt.day);
    for (const touch of await storage.listTouches(id, monday)) days.add(touch.day);
    const logs = await loadTextLogs(storage, id);
    for (const day of seenDays(logs.values())) {
      if (day >= monday) days.add(day);
      if (day <= today && (lastSeen[id] === undefined || day > (lastSeen[id] as Day))) lastSeen[id] = day;
    }
    weekTexts += countSeenSince(logs, monday);
    for (const day of days) activeDays.add(day);
    if (days.has(today)) activeToday.add(id);
    if (hasLangPack(id)) {
      for (const state of await storage.getItemStates(id)) {
        if (state.status === 'known' && state.statusFrom === 'weak' && state.statusSince >= monday) weakToKnown++;
      }
    }
  }

  // 幾天沒碰：作答、今天碰過、讀聽紀錄，取最晚的那一天。
  const last = await storage.lastActivity();
  const rows: LangRow[] = LANGS.map(({ id, name }) => {
    const candidates = [activeToday.has(id) ? today : undefined, last[id], lastSeen[id]].filter((d): d is Day => d !== undefined);
    const lastDay = candidates.sort().at(-1);
    const packed = hasLangPack(id);
    return {
      lang: id,
      name,
      hasPack: packed,
      daysSince: lastDay === undefined ? undefined : Math.max(0, diffDays(lastDay, today)),
      ...outsidePack(id, settings.oldPages),
    };
  });

  return {
    today,
    suggestion,
    name: langName(suggestion.lang),
    hasPack,
    reviewedToday: hasPack ? await reviewedOn(storage, suggestion.lang, today) : false,
    ...outsidePack(suggestion.lang, settings.oldPages),
    week: week.map((day) => ({ day, active: activeDays.has(day), today: day === today })),
    weekTexts,
    weakToKnown,
    rows,
    schedule,
    scheduleUnset: isScheduleUnset(schedule),
    anchor: settings.anchor.trim(),
  };
}

export interface LangToday {
  pack: LoadedPack;
  texts: readonly TextItem[];
  logs: Map<string, TextLog>;
  /** 現在開一輪今天的複習有幾題。 */
  reviewCount: number;
  /** 那幾題裡，到期的幾題、還沒練過的幾題。 */
  reviewMix: RoundMix;
  reviewedToday: boolean;
  /** 今天這一篇。這個語言沒有文章就沒有。 */
  text: TodayText | undefined;
  /** 這個語言的三步怎麼排：第三步是說一句還是去看一段、聽讀要不要開口（看語言包的主模式）。 */
  plan: PathPlan;
  path: DayPath;
}

/**
 * 一個有語言包的語言今天的路。day 是哪一天；flex：那天是不是彈性日。
 * 首頁今天那張卡照週表給 flex；語言首頁和首頁語言那幾列一律給 false：每個語言的三步不看週表，
 * 隨時可以做（docs/ARCHITECTURE.md 第 25 節）。
 *
 * held：沿用這一份內容，不重新載。今天的畫面用它：讀到一半時在背景抓到新的不公開教材，
 * 「今天這一篇」不能因此換成另一篇；離開再進來才用新的。
 */
export async function loadLangToday(
  deps: { storage: StorageAdapter; content: ContentService },
  lang: LangId,
  day: Day,
  flex: boolean,
  held?: Pick<LangToday, 'pack' | 'texts'>,
): Promise<LangToday> {
  const { storage, content } = deps;
  const pack = held?.pack ?? (await content.load(lang));
  const texts =
    held?.texts ?? (pack.def.files.text !== undefined ? ((await content.loadItems(lang, 'text')) as readonly TextItem[]) : []);
  const logs = await loadTextLogs(storage, lang);
  const reviewMix = await dueRoundMix(storage, pack, day);
  const reviewCount = reviewMix.due + reviewMix.fresh;
  const reviewedToday = await reviewedOn(storage, lang, day);
  // pack.lead：這週的對話（不公開那一包帶的），要開新的一篇時先開它。
  const picked = texts.length > 0 ? pickToday(texts, logs, day, pack.lead) : {};
  const text = picked.main ? picked : undefined;
  const plan = pathPlan(pack.def.mainMode);
  const path = dayPath({
    flex,
    reviewedToday,
    reviewCount,
    third: plan.third,
    ...(text?.main ? { text: { done: text.main.done, said: text.main.said, out: text.main.out === true } } : {}),
  });
  return { pack, texts, logs, reviewCount, reviewMix, reviewedToday, text, plan, path };
}
