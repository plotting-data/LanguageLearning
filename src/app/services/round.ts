import { toDay, type Clock } from '../../core/day';
import type { Question, Scope, Verdict, Where } from '../../core/drill';
import { PLAN_STATE_ID, PLAN_STATE_KIND, currentSegmentIndex, readPlanProgress, segmentScopes } from '../../core/plan';
import {
  effectiveOk,
  isRoundComplete,
  planRound,
  reduceRound,
  roundScore,
  startRoundState,
  type Candidate,
  type RoundState,
} from '../../core/round';
import type { Rng } from '../../core/rng';
import { applyAnswer } from '../../core/srs';
import { stateKey, type Attempt, type ItemState, type LangId, type RoundSource, type Status } from '../../core/types';
import type { Drill } from '../../packs/types';
import type { StorageAdapter } from '../../storage/adapter';
import type { LoadedPack } from './content';

// 回合引擎和儲存的接點。
// drill 只管出題與判題；這裡負責抽題、算到期、寫紀錄、結算、重測、標記。
//
// 寫入規則：
// - 每答一題就寫一筆 attempt 並更新該題狀態，對錯都寫。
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

/** 這個語言全部可以出的題（今天的複習從這裡面挑到期的）。 */
export function allCandidates(pack: LoadedPack, today: string): Candidate[] {
  return pack.def.drills.flatMap((drill) => candidatesFor(pack, drill, today));
}

/** 週計畫目前這一段的範圍：到期不滿 10 題時，從這裡挑沒練過的補。 */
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
  /** 和 state.results 同一個順序。 */
  readonly answers: AnswerRecord[] = [];
  private finishedAt: string | undefined;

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
    return this.state.phase === 'summary' ? undefined : this.items[this.state.index];
  }

  private beforeOf(item: RoundItem): ItemState | undefined {
    return this.before.get(stateKey(item.question.itemId, item.question.axis));
  }

  /**
   * 判這一題。判題、算新狀態、推進流程都是同步的，
   * 呼叫端才能在同一個點擊（或按鍵）的呼叫裡接著發聲。寫入在背景做，完成與否看 saved。
   *
   * 自評的練習（drill.selfRated）在作答前就看過答案了，所以判完直接推到下一題，不停在回饋。
   */
  answer(response: unknown): { verdict: Verdict; saved: Promise<void> } {
    const item = this.current;
    if (!item || this.state.phase !== 'ask') throw new Error('現在不是作答的時候');
    const { question, drill } = item;
    const verdict = drill.judge(question, response);
    const now = this.deps.clock.now();
    const today = toDay(now);
    const at = now.toISOString();

    const state = applyAnswer(this.beforeOf(item), {
      lang: this.lang,
      itemId: question.itemId,
      axis: question.axis,
      ok: verdict.ok,
      today,
      now: at,
      ...(question.variant !== undefined ? { variant: question.variant } : {}),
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
    };

    this.answers.push({ typed: attempt.typed, verdict, attempt });
    this.state = reduceRound(this.state, { type: 'answered', itemId: question.itemId, ok: verdict.ok });
    if (isRoundComplete(this.state)) this.finishedAt = at;
    if (drill.selfRated) this.state = reduceRound(this.state, { type: 'next' });

    const saved = this.deps.storage.recordAnswer({ attempt, state }).then(() => this.saveRecordIfComplete());
    return { verdict, saved };
  }

  next(): void {
    this.state = reduceRound(this.state, { type: 'next' });
  }

  /**
   * 覆寫第 index 題的判定：打錯字的標會、猜對的標弱。mark 給 undefined 是取消覆寫。
   * 狀態從「開始這一輪時」重新算，所以標來標去結果都一致。
   */
  async mark(index: number, mark: Status | undefined): Promise<void> {
    const record = this.answers[index];
    const item = this.items[index];
    if (!record || !item) return;
    this.state = reduceRound(this.state, { type: 'marked', index, mark });
    const result = this.state.results[index];
    if (!result) return;

    const state = applyAnswer(this.beforeOf(item), {
      lang: this.lang,
      itemId: item.question.itemId,
      axis: item.question.axis,
      ok: effectiveOk(result),
      today: record.attempt.day,
      now: this.deps.clock.now().toISOString(),
      ...(item.question.variant !== undefined ? { variant: item.question.variant } : {}),
    });
    await this.deps.storage.markAnswer({ attemptId: record.attempt.id, overridden: result.mark ?? null, state });
    await this.saveRecordIfComplete();
  }

  private async saveRecordIfComplete(): Promise<void> {
    if (!isRoundComplete(this.state) || this.finishedAt === undefined) return;
    const { correct, total } = roundScore(this.state);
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

  /** 答錯（覆寫之後還是錯）的題，給「只重測錯題」。 */
  wrongItems(): RoundItem[] {
    return this.state.results.filter((r) => !effectiveOk(r)).map((r) => this.items[r.index] as RoundItem);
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

  if (request.kind === 'due') {
    source = 'due';
    label = DUE_ROUND_LABEL;
    picked = planRound({
      mode: 'due',
      candidates: allCandidates(pack, today),
      fill: await fillCandidates(deps.storage, pack, today),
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
    items.push({ question, drill });
  }
  if (items.length === 0) return null;
  return new RoundSession(deps, lang, source, label, items, states);
}

/** 網址上的查詢參數 → 要開哪一輪。?src=due 或 ?drill=de.noun&theme=furniture,objects */
export function requestFromQuery(query: Readonly<Record<string, string>>): RoundRequest | null {
  const drill = query.drill;
  if (!drill) return query.src === 'due' || Object.keys(query).length === 0 ? { kind: 'due' } : null;
  const where: Where = {};
  let ids: string[] | undefined;
  for (const [key, raw] of Object.entries(query)) {
    if (key === 'drill' || key === 'src') continue;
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
