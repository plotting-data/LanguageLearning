import { toDay, type Clock } from '../../core/day';
import type { Question, Scope, Verdict, Where } from '../../core/drill';
import { pathPlan } from '../../core/path';
import { PLAN_STATE_ID, PLAN_STATE_KIND, currentSegmentIndex, readPlanProgress, segmentScopes } from '../../core/plan';
import {
  NEW_PER_ROUND,
  ROUND_SIZE,
  effectiveOk,
  finalResults,
  isRoundComplete,
  planRound,
  reduceRound,
  sourceIndex,
  startRoundState,
  wrongItemIds,
  type Candidate,
  type RoundState,
} from '../../core/round';
import { seededRng, type Rng } from '../../core/rng';
import { applyAnswer } from '../../core/srs';
import { stateKey, type Attempt, type ItemState, type LangId, type RoundSource, type Status } from '../../core/types';
import type { Drill } from '../../packs/types';
import type { StorageAdapter } from '../../storage/adapter';
import type { LoadedPack } from './content';
import { loadTextLogs } from './reading';

// 回合引擎和儲存的接點。
// drill 只管出題與判題；這裡負責抽題、算到期、寫紀錄、結算、重測、標記。
//
// 寫入規則：
// - 每答一題就寫一筆 attempt 並更新該題狀態，對錯都寫。
// - 新題（開始這一輪時沒有狀態的題）第一次見面就答錯：只寫 attempt（fresh），不寫狀態，
//   所以它不是「弱」。這一輪的最後再問一次，那一次才寫狀態。
// - 回合紀錄只在答完最後一題時寫一次；中途離開不留回合紀錄。
// - 不記錄任何作答時間長度。
//
// 整個 src/app/ 只有這個檔寫作答紀錄與回合紀錄；檢視不寫。

export interface RoundDeps {
  storage: StorageAdapter;
  clock: Clock;
  rng: Rng;
  newId: () => string;
}

export interface RoundItem {
  question: Question;
  drill: Drill;
  /** 新題：開始這一輪時沒有狀態。 */
  isNew?: boolean;
}

export interface AnswerRecord {
  typed: string;
  verdict: Verdict;
  attempt: Attempt;
}

export type RoundRequest =
  | { kind: 'due' }
  | { kind: 'scope'; scope: Scope }
  /** 只重測錯題：重出上一輪答錯的那幾題。 */
  | { kind: 'retest'; items: readonly RoundItem[]; label: string };

export const DUE_ROUND_LABEL = '今天的複習';

/** 範圍的顯示名：名詞性別 · 家具、日常物品。顯示名查 pack.json 的 themes 和 labels。 */
export function describeScope(pack: LoadedPack, scope: Scope): string {
  const drill = pack.def.drills.find((d) => d.id === scope.drill);
  const parts = [drill?.label ?? scope.drill];
  for (const [key, want] of Object.entries(scope.where ?? {})) {
    if (typeof want === 'boolean') continue;
    const values = Array.isArray(want) ? want : [want];
    parts.push(
      values
        .map((v) => (key === 'theme' ? pack.meta.themes.find((t) => t.id === v)?.label : pack.meta.labels[key]?.[v]) ?? v)
        .join('、'),
    );
  }
  if (scope.ids) parts.push(`指定 ${scope.ids.length} 題`);
  return parts.join(' · ');
}

/** 一個範圍裡可以出的題。 */
export function candidatesFor(pack: LoadedPack, drill: Drill, today: string, where?: Where, ids?: readonly string[]): Candidate[] {
  const gate = pack.def.gate;
  const items = pack.itemsOf(drill.itemType).filter((item) => !gate || gate(item, today));
  return drill
    .pool(items, where)
    .filter((item) => !ids || ids.includes(item.id))
    .map((item) => ({ itemId: item.id, drill: drill.id, axis: drill.axis }));
}

/**
 * 這個語言全部可以出的題（今天的複習從這裡面挑到期的）。
 *
 * 主模式那一軸的練習排前面（src/core/path.ts）：同一個項目有兩種出法時（要會用的、聽得懂就好的），
 * 取題只留第一個，所以今天的複習出的是主模式那一種。同一軸的練習維持語言包列的順序，
 * 所以每種內容只有一個練習的語言（德文）完全不受影響。
 */
export function allCandidates(pack: LoadedPack, today: string): Candidate[] {
  const main = pathPlan(pack.def.mainMode).axis;
  const drills = [...pack.def.drills].sort((a, b) => Number(a.axis !== main) - Number(b.axis !== main));
  return drills.flatMap((drill) => candidatesFor(pack, drill, today));
}

/**
 * 還沒練過的題能不能進今天的複習（pack.json 的 review.afterText）。
 *
 * 開了的語言（英文）：新的題要等它出自的那一篇（from）在今天之前聽讀過，先在對話裡遇到、之後才提取。
 * 沒寫 from 的題不受影響。沒開的語言回 undefined：每一題都可以進來，取題和原本一模一樣。
 *
 * 看的是「今天之前」，不是「聽讀過」：當天聽讀完那一篇，今天的題數不會變，
 * 首頁不會出現「第二步做完了，第一步又多出題目」。自己從文章清單打開、按了讀完或聽完的也算聽讀過。
 */
export async function newItemReady(storage: StorageAdapter, pack: LoadedPack, today: string): Promise<((itemId: string) => boolean) | undefined> {
  if (pack.meta.review?.afterText !== true) return undefined;
  const opened = new Set<string>();
  for (const [textId, log] of await loadTextLogs(storage, pack.def.id)) {
    if (log.seen.some((entry) => entry.day < today)) opened.add(textId);
  }
  return (itemId) => {
    const from = (pack.byId.get(itemId) as { from?: unknown } | undefined)?.from;
    return typeof from !== 'string' || opened.has(from);
  };
}

/** 已經練過的題照舊都在；還沒練過的只留可以進來的。ready 沒給就是全部都留。 */
function readyOnly(candidates: Candidate[], states: ReadonlyMap<string, ItemState>, ready: ((itemId: string) => boolean) | undefined): Candidate[] {
  if (!ready) return candidates;
  return candidates.filter((c) => states.has(stateKey(c.itemId, c.axis)) || ready(c.itemId));
}

/** 這個語言一輪最多幾題、一輪最多幾題新的：pack.json 的 review，沒寫就是 10 和 3。 */
export function roundLimits(pack: LoadedPack): { size: number; newPerRound: number } {
  return { size: pack.meta.review?.size ?? ROUND_SIZE, newPerRound: pack.meta.review?.newPerRound ?? NEW_PER_ROUND };
}

/** 週計畫目前這一段的範圍：今天的複習還有位置時，從這裡挑沒練過的加進來（一輪最多 3 題新的）。 */
export async function fillCandidates(storage: StorageAdapter, pack: LoadedPack, today: string): Promise<Candidate[]> {
  if (!pack.plan) return [];
  const saved = await storage.getPackState(pack.def.id, PLAN_STATE_KIND, PLAN_STATE_ID);
  const segment = pack.plan.segments[currentSegmentIndex(pack.plan, readPlanProgress(saved?.value).done)];
  if (!segment) return [];
  return segmentScopes(segment).flatMap((scope) => {
    const drill = pack.def.drills.find((d) => d.id === scope.drill);
    return drill ? candidatesFor(pack, drill, today, scope.where, scope.ids) : [];
  });
}

export class RoundSession {
  readonly id: string;
  state: RoundState;
  /** 和 state.results 同一個順序：第幾次作答（含再問的）。 */
  readonly answers: AnswerRecord[] = [];
  private finishedAt: string | undefined;
  /** 再問的那幾題。鍵是第幾次作答。 */
  private readonly againItems = new Map<number, RoundItem>();

  constructor(
    private readonly deps: RoundDeps,
    readonly lang: LangId,
    readonly source: RoundSource,
    readonly scopeLabel: string,
    readonly items: readonly RoundItem[],
    /** 開始這一輪時每題的狀態。覆寫判定時，從這個狀態重新算。 */
    private readonly before: ReadonlyMap<string, ItemState>,
  ) {
    this.id = deps.newId();
    this.state = startRoundState(items.length);
  }

  get current(): RoundItem | undefined {
    return this.state.phase === 'summary' ? undefined : this.itemAt(this.state.index);
  }

  /**
   * 第 position 次作答出的題。原本排的題之後，是要再問一次的新題。
   * 再問的是同一題（動詞也是同一個人稱），只換一個 qid，畫面才會當成新的一題：輸入框清空、答案蓋回去。
   */
  itemAt(position: number): RoundItem | undefined {
    const item = this.items[sourceIndex(this.state, position)];
    if (!item || position < this.state.base) return item;
    let again = this.againItems.get(position);
    if (!again) {
      again = { ...item, question: { ...item.question, qid: `${item.question.qid}~again` } };
      this.againItems.set(position, again);
    }
    return again;
  }

  private beforeOf(item: RoundItem): ItemState | undefined {
    return this.before.get(stateKey(item.question.itemId, item.question.axis));
  }

  /**
   * 判這一題。判題、算新狀態、推進流程都是同步的，
   * 呼叫端才能在同一個點擊（或按鍵）的呼叫裡接著發聲。寫入在背景做，完成與否看 saved。
   *
   * 自評的練習（drill.selfRated）在作答前就看過答案了，所以判完直接推到下一題，不停在回饋。
   *
   * 新題第一次見面就答錯（fresh）：不寫狀態，這一輪多一題，排在最後再問一次。
   */
  answer(response: unknown): { verdict: Verdict; fresh: boolean; saved: Promise<void> } {
    const item = this.current;
    if (!item || this.state.phase !== 'ask') throw new Error('現在不是作答的時候');
    const { question, drill } = item;
    const verdict = drill.judge(question, response);
    const now = this.deps.clock.now();
    const today = toDay(now);
    const at = now.toISOString();
    const again = this.state.index >= this.state.base;
    const isNew = item.isNew === true;
    const fresh = isNew && !again && !verdict.ok;

    const state = fresh
      ? undefined
      : applyAnswer(again ? undefined : this.beforeOf(item), {
          lang: this.lang,
          itemId: question.itemId,
          axis: question.axis,
          ok: verdict.ok,
          today,
          now: at,
          ...(question.variant !== undefined ? { variant: question.variant } : {}),
          ...(again ? { again: true } : {}),
        });
    const attempt: Attempt = {
      id: this.deps.newId(),
      lang: this.lang,
      itemId: question.itemId,
      drill: drill.id,
      ok: verdict.ok,
      typed: drill.typed(response),
      expected: verdict.expected,
      at,
      day: today,
      roundId: this.id,
      ...(question.variant !== undefined ? { variant: question.variant } : {}),
      ...(fresh ? { fresh: true as const } : {}),
    };

    this.answers.push({ typed: attempt.typed, verdict, attempt });
    this.state = reduceRound(this.state, { type: 'answered', itemId: question.itemId, ok: verdict.ok, isNew });
    if (isRoundComplete(this.state)) this.finishedAt = at;
    if (drill.selfRated) this.state = reduceRound(this.state, { type: 'next' });

    const saved = this.deps.storage
      .recordAnswer(state ? { attempt, state } : { attempt })
      .then(() => this.saveRecordIfComplete());
    return { verdict, fresh, saved };
  }

  next(): void {
    this.state = reduceRound(this.state, { type: 'next' });
  }

  /**
   * 覆寫第 index 次作答的判定：打錯字的標會、猜對的標弱。mark 給 undefined 是取消覆寫。
   * 狀態從「開始這一輪時」重新算，所以標來標去結果都一致。
   * 新題第一次答錯的那一筆不能改；要改就改它再問的那一次（結算頁一題一列，列的就是最後一次）。
   */
  async mark(index: number, mark: Status | undefined): Promise<void> {
    const record = this.answers[index];
    const item = this.itemAt(index);
    if (!record || !item) return;
    this.state = reduceRound(this.state, { type: 'marked', index, mark });
    const result = this.state.results[index];
    if (!result || result.fresh) return;

    const state = applyAnswer(result.again ? undefined : this.beforeOf(item), {
      lang: this.lang,
      itemId: item.question.itemId,
      axis: item.question.axis,
      ok: effectiveOk(result),
      today: record.attempt.day,
      now: this.deps.clock.now().toISOString(),
      ...(item.question.variant !== undefined ? { variant: item.question.variant } : {}),
      ...(result.again ? { again: true } : {}),
    });
    await this.deps.storage.markAnswer({ attemptId: record.attempt.id, overridden: result.mark ?? null, state });
    await this.saveRecordIfComplete();
  }

  private async saveRecordIfComplete(): Promise<void> {
    if (!isRoundComplete(this.state) || this.finishedAt === undefined) return;
    // 回合紀錄一題算一次，看的是每一題最後一次作答（新題再問過的看再問的那一次）。
    const total = this.items.length;
    const correct = finalResults(this.state).filter(effectiveOk).length;
    await this.deps.storage.saveRound({
      id: this.id,
      lang: this.lang,
      at: this.finishedAt,
      day: toDay(new Date(this.finishedAt)),
      source: this.source,
      scopeLabel: this.scopeLabel,
      drills: [...new Set(this.items.map((i) => i.drill.id))],
      total,
      correct,
      itemIds: this.items.map((i) => i.question.itemId),
    });
  }

  /** 答錯（覆寫之後、最後一次作答還是錯）的題，給「只重測錯題」。 */
  wrongItems(): RoundItem[] {
    const wrong = new Set(wrongItemIds(this.state));
    return this.items.filter((item) => wrong.has(item.question.itemId));
  }
}

/** 準備一輪。沒有題目可出就回 null。 */
export async function prepareRound(deps: RoundDeps, pack: LoadedPack, request: RoundRequest): Promise<RoundSession | null> {
  const lang = pack.def.id;
  const today = toDay(deps.clock.now());
  const states = new Map((await deps.storage.getItemStates(lang)).map((s) => [stateKey(s.itemId, s.axis), s]));
  const drillOf = (id: string) => pack.def.drills.find((d) => d.id === id);

  let picked: Candidate[];
  let source: RoundSource;
  let label: string;
  const limits = roundLimits(pack);

  if (request.kind === 'due') {
    source = 'due';
    label = DUE_ROUND_LABEL;
    const ready = await newItemReady(deps.storage, pack, today);
    picked = planRound({
      mode: 'due',
      candidates: readyOnly(allCandidates(pack, today), states, ready),
      core: pack.meta.core?.ids ?? [],
      fill: readyOnly(await fillCandidates(deps.storage, pack, today), states, ready),
      newLimit: limits.newPerRound,
      limit: limits.size,
      states,
      today,
      rng: deps.rng,
    });
  } else if (request.kind === 'scope') {
    const drill = drillOf(request.scope.drill);
    if (!drill) return null;
    source = 'scope';
    label = describeScope(pack, request.scope);
    picked = planRound({
      mode: 'scope',
      candidates: candidatesFor(pack, drill, today, request.scope.where, request.scope.ids),
      limit: limits.size,
      states,
      today,
      rng: deps.rng,
    });
  } else {
    source = 'retest';
    label = request.label;
    picked = planRound({
      mode: 'scope',
      candidates: request.items.map((i) => ({ itemId: i.question.itemId, drill: i.drill.id, axis: i.question.axis })),
      limit: limits.size,
      states,
      today,
      rng: deps.rng,
      only: new Set(request.items.map((i) => i.question.itemId)),
    });
  }

  const items: RoundItem[] = [];
  for (const candidate of picked) {
    const drill = drillOf(candidate.drill);
    const item = pack.byId.get(candidate.itemId);
    if (!drill || !item) continue;
    const state = states.get(stateKey(candidate.itemId, candidate.axis));
    const question = drill.build(item, { rng: deps.rng, pack: pack.meta, ...(state ? { state } : {}) });
    items.push({ question, drill, isNew: state === undefined });
  }
  if (items.length === 0) return null;
  return new RoundSession(deps, lang, source, label, items, states);
}

/** 現在開一輪「今天的複習」會出的題裡，幾題是到期的、幾題是還沒練過的。 */
export interface RoundMix {
  due: number;
  fresh: number;
}

/**
 * 現在開一輪「今天的複習」會出什麼（不含答錯之後再問的）：到期的幾題、新的幾題。
 * 語言首頁的第一步用它寫「到期 5 題、新的 3 題」。只是數，排法和 prepareRound 一模一樣。
 * 題數只看有哪些題到期、哪些還沒練過，和抽題的亂數無關，所以這裡用固定的種子。
 */
export async function dueRoundMix(storage: StorageAdapter, pack: LoadedPack, today: string): Promise<RoundMix> {
  const states = new Map((await storage.getItemStates(pack.def.id)).map((s) => [stateKey(s.itemId, s.axis), s]));
  const limits = roundLimits(pack);
  const ready = await newItemReady(storage, pack, today);
  const picked = planRound({
    mode: 'due',
    candidates: readyOnly(allCandidates(pack, today), states, ready),
    core: pack.meta.core?.ids ?? [],
    fill: readyOnly(await fillCandidates(storage, pack, today), states, ready),
    newLimit: limits.newPerRound,
    limit: limits.size,
    states,
    today,
    rng: seededRng(1),
  });
  const fresh = picked.filter((c) => !states.has(stateKey(c.itemId, c.axis))).length;
  return { due: picked.length - fresh, fresh };
}

/** 現在開一輪「今天的複習」會有幾題。首頁用它寫「複習 N 題」。 */
export async function countDueRound(storage: StorageAdapter, pack: LoadedPack, today: string): Promise<number> {
  const mix = await dueRoundMix(storage, pack, today);
  return mix.due + mix.fresh;
}

/**
 * 網址上不是範圍條件的參數：src 是哪一種回合；path、back 只決定做完往哪裡走（畫面在看，src/app/back.ts）。
 * 這幾個名字不能和內容的欄位撞名：from（出自哪一篇）是內容的欄位，可以當範圍條件，所以不在這裡。
 */
const NOT_WHERE = new Set(['drill', 'src', 'path', 'back']);

/** 網址上的查詢參數 → 要開哪一輪。?src=due 或 ?drill=de.noun&theme=furniture,objects */
export function requestFromQuery(query: Readonly<Record<string, string>>): RoundRequest | null {
  const drill = query.drill;
  if (!drill) return query.src === 'due' || Object.keys(query).length === 0 ? { kind: 'due' } : null;
  const where: Where = {};
  let ids: string[] | undefined;
  for (const [key, raw] of Object.entries(query)) {
    if (NOT_WHERE.has(key)) continue;
    const values = raw.split(',').map((v) => v.trim()).filter(Boolean);
    if (values.length === 0) continue;
    if (key === 'ids') ids = values;
    else where[key] = values.length === 1 ? (values[0] as string) : values;
  }
  const scope: Scope = { drill };
  if (Object.keys(where).length > 0) scope.where = where;
  if (ids) scope.ids = ids;
  return { kind: 'scope', scope };
}

/** 範圍 → 網址上的查詢參數。 */
export function queryFromScope(scope: Scope): Record<string, string> {
  const query: Record<string, string> = { drill: scope.drill };
  for (const [key, want] of Object.entries(scope.where ?? {})) {
    if (typeof want === 'boolean') continue;
    query[key] = Array.isArray(want) ? want.join(',') : want;
  }
  if (scope.ids) query.ids = scope.ids.join(',');
  return query;
}
