import type { Scope } from '../../core/drill';
import { countDue } from '../../core/srs';
import { PLAN_STATE_ID, PLAN_STATE_KIND, currentSegmentIndex, readPlanProgress } from '../../core/plan';
import { stateKey, type Day, type ItemState } from '../../core/types';
import type { Drill } from '../../packs/types';
import type { StorageAdapter } from '../../storage/adapter';
import type { LoadedPack } from './content';
import { allCandidates, fillCandidates } from './round';

// 首頁和語言首頁上的數字。只有「到期 N」和各範圍練了幾題；
// 不算逾期幾天，也沒有 streak、分數。

export interface LangSummary {
  /** 到期日 ≤ 今天、而且有 drill 可出的題數。 */
  due: number;
  /** 週計畫目前這一段還有幾題沒練過。今天的複習一輪最多加進 3 題新的。 */
  fresh: number;
  /** 週計畫目前在哪一段。 */
  segmentTitle: string | undefined;
  /** 鍵是 stateKey(itemId, axis)。 */
  states: ReadonlyMap<string, ItemState>;
}

export async function summarizeLang(storage: StorageAdapter, pack: LoadedPack, today: Day): Promise<LangSummary> {
  const list = await storage.getItemStates(pack.def.id);
  const states = new Map(list.map((s) => [stateKey(s.itemId, s.axis), s]));
  const drillable = new Set(allCandidates(pack, today).map((c) => stateKey(c.itemId, c.axis)));
  const fill = await fillCandidates(storage, pack, today);
  const fresh = new Set(fill.filter((c) => !states.has(stateKey(c.itemId, c.axis))).map((c) => c.itemId)).size;

  let segmentTitle: string | undefined;
  if (pack.plan) {
    const saved = await storage.getPackState(pack.def.id, PLAN_STATE_KIND, PLAN_STATE_ID);
    segmentTitle = pack.plan.segments[currentSegmentIndex(pack.plan, readPlanProgress(saved?.value).done)]?.title;
  }

  return {
    due: countDue(list, today, (s) => drillable.has(stateKey(s.itemId, s.axis))),
    fresh,
    segmentTitle,
    states,
  };
}

export interface ScopeRow {
  scope: Scope;
  label: string;
  total: number;
  practiced: number;
  weak: number;
}

/** 一個條件可以分成哪幾組。顯示名查 pack.json；查不到的條件（句子的 lesson）就列出題目裡實際出現的值。 */
function groupsFor(pack: LoadedPack, drill: Drill, key: string): { value: string; label: string }[] {
  // 主題照 pack.json 的順序；其他條件照 labels 裡那一組的順序。
  if (key === 'theme') return pack.meta.themes.map((t) => ({ value: t.id, label: t.label }));
  const labels = pack.meta.labels[key];
  if (labels) return Object.entries(labels).map(([value, label]) => ({ value, label }));
  const seen = new Set<string>();
  for (const item of pack.itemsOf(drill.itemType)) {
    const have = (item as unknown as Record<string, unknown>)[key];
    for (const value of Array.isArray(have) ? have : [have]) if (typeof value === 'string') seen.add(value);
  }
  return [...seen].map((value) => ({ value, label: value }));
}

/** 語言首頁上一個練習底下的各個範圍：先是「全部」，再依 drill.browseBy 的每個條件分組。 */
export function scopeRows(pack: LoadedPack, drill: Drill, states: ReadonlyMap<string, ItemState>): ScopeRow[] {
  const items = pack.itemsOf(drill.itemType);
  const row = (scope: Scope, label: string): ScopeRow => {
    const pool = drill.pool(items, scope.where);
    let practiced = 0;
    let weak = 0;
    for (const item of pool) {
      const state = states.get(stateKey(item.id, drill.axis));
      if (!state) continue;
      practiced++;
      if (state.status === 'weak') weak++;
    }
    return { scope, label, total: pool.length, practiced, weak };
  };

  const rows = [row({ drill: drill.id }, '全部')];
  for (const key of drill.browseBy ?? []) {
    for (const group of groupsFor(pack, drill, key)) {
      const r = row({ drill: drill.id, where: { [key]: group.value } }, group.label);
      if (r.total > 0) rows.push(r);
    }
  }
  return rows;
}
