import type { DayStep } from '../../core/daily';
import type { PathStage } from '../../core/reading';
import { roundLimits } from './round';
import type { LangToday } from './today';

// 三步寫明今天實際要做什麼（docs/ARCHITECTURE.md 25.2）。純函式：吃 loadLangToday() 的結果，回字。
// 首頁今天那張卡、首頁語言那幾列、語言首頁最上面那張卡用的都是這裡的字。
// 做到哪還是從紀錄推導（src/core/daily.ts）；這裡只管怎麼寫。

/** 名字裡有全形冒號、冒號前面那一段夠短：三步上只寫那一段（「接話：先反應，再問一句」→「接話」）。 */
const SHORT_TITLE_MAX = 8;

export function shortTitle(title: string): string {
  const at = title.indexOf('：');
  return at >= 1 && at <= SHORT_TITLE_MAX ? title.slice(0, at) : title;
}

/** 這一次對這一篇做什麼。不用開口的語言（法文）第三次是再聽一遍，不是重述。 */
function visitVerb(stage: PathStage, produce: boolean): string {
  if (stage === 'first') return '聽讀';
  if (stage === 'again') return '只聽';
  return produce ? '重述' : '重聽';
}

function titleOf(today: LangToday, id: string): string {
  return shortTitle(today.texts.find((text) => text.id === id)?.title ?? '');
}

export interface StepWords {
  /** 這一步做什麼。 */
  label: string;
  /** 多的一行小字（語言首頁才放）。沒有就不放。 */
  detail?: string;
}

export interface StepOptions {
  /** 一列只有一行的地方（首頁）：兩篇的那一天寫短的，不給小字。 */
  compact?: boolean | undefined;
  /** 實際到期幾題（語言首頁的「到期 N」）。比這一輪出的多的時候，小字會交代。 */
  dueTotal?: number | undefined;
}

/** 第二步：哪一篇、這一次做什麼。當天另外有一篇要先重述的話，兩篇都寫。 */
function textLabel(today: LangToday, compact: boolean): string {
  const main = today.text?.main;
  if (!main) return '聽讀一篇';
  const produce = today.plan.produce;
  const mainLabel = `${visitVerb(main.stage, produce)}〈${titleOf(today, main.id)}〉`;
  const before = today.text?.before;
  if (!before) return mainLabel;
  const first = compact ? `${visitVerb('retell', produce)}一篇` : `${visitVerb('retell', produce)}〈${titleOf(today, before.id)}〉`;
  return `${first}，再${mainLabel}`;
}

function textDetail(today: LangToday): string | undefined {
  const main = today.text?.main;
  // 兩篇的那一天，那一列的兩行都給名字用。
  if (!main || today.text?.before) return undefined;
  const text = today.texts.find((t) => t.id === main.id);
  const produce = today.plan.produce;
  if (main.stage === 'first') return text?.intro !== undefined ? '第一次：先讀大意，再聽、讀、再聽' : '第一次：聽、讀、再聽';
  if (main.stage === 'again') return produce && text?.kind === 'dialogue' ? '第二次：只聽，再換你說' : '第二次：只聽';
  return produce ? '第三次：不看原文，用自己的話說一次' : '第三次：不看字再聽一遍，說說大意';
}

function reviewWords(step: DayStep, today: LangToday, options: StepOptions): StepWords {
  const afterText = today.pack.meta.review?.afterText === true;
  if (step.done) {
    if (today.reviewedToday) return { label: '複習', detail: '今天做過一輪了' };
    // 沒有題可出。新題要等那一篇聽讀過的語言（英文）寫明為什麼，不然會以為少了題目。
    return afterText ? { label: '沒有到期', detail: '聽讀過一篇之後，隔天起才有題' } : { label: '沒有到期' };
  }
  const shown = Math.min(today.reviewCount, roundLimits(today.pack).size);
  const { due, fresh } = today.reviewMix;
  const parts: string[] = [];
  if (due > 0) parts.push(options.dueTotal !== undefined && options.dueTotal > due ? `到期 ${options.dueTotal} 題，這一輪做 ${due} 題` : `到期 ${due} 題`);
  if (fresh > 0) parts.push(`新的 ${fresh} 題`);
  return { label: `複習 ${shown} 題`, ...(parts.length > 0 ? { detail: parts.join('、') } : {}) };
}

/**
 * 一步的字。第一步寫今天幾題：到一輪的上限就寫上限，不寫累計的到期數；沒有題可出直接算做完，寫明原因。
 * 第三步看這個語言的主模式：說一句，或去看一段。
 */
export function stepWords(step: DayStep, today: LangToday, options: StepOptions = {}): StepWords {
  const compact = options.compact === true;
  let words: StepWords;
  if (step.id === 'review') words = reviewWords(step, today, options);
  else if (step.id === 'text') {
    const detail = textDetail(today);
    words = { label: textLabel(today, compact), ...(detail !== undefined ? { detail } : {}) };
  } else if (step.id === 'say') words = { label: '說一句', detail: '拿那一篇的一句，換成自己的事說出來' };
  else words = { label: '去看一段', detail: '開一段站外的影片，看完回來按「看了」' };
  return compact ? { label: words.label } : words;
}

/**
 * 首頁語言那一列的第二行：這個語言今天的下一步；三步都做完就寫做完了。
 * 兩篇的那一天只寫接下來要做的那一篇（先是要重述的，做完了才是今天這一篇）：那一行很窄，兩篇都寫放不下。
 */
export function nextLine(today: LangToday): string {
  const next = today.path.steps.find((step) => !step.done);
  if (!next) return '今天做完了';
  const main = today.text?.main;
  const before = today.text?.before;
  if (next.id === 'text' && main && before) {
    const produce = today.plan.produce;
    const [stage, id] = before.done ? [main.stage, main.id] : (['retell', before.id] as const);
    return `下一步：${visitVerb(stage, produce)}〈${titleOf(today, id)}〉`;
  }
  return `下一步：${stepWords(next, today, { compact: true }).label}`;
}

/** 今天這個語言做過什麼了沒（做過一輪複習，或今天這一篇聽讀了）。沒有題可出而直接算做完的第一步不算。 */
export function startedToday(today: LangToday): boolean {
  return today.reviewedToday || today.text?.main?.done === true || today.text?.before?.done === true;
}
