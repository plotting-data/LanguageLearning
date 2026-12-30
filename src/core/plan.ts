import type { Scope, Where } from './drill';
import type { Day } from './types';

// 週計畫（進度制）：分段的 checklist，驗收勾完才進下一段，不看日曆。
// 這個模組不引用 srs 與 schedule。

export interface PlanTaskLike {
  id: string;
  kind: string;
  link?: { drill?: string; where?: Where; ids?: string[] } | undefined;
}

export interface PlanSegmentLike {
  id: string;
  tasks: readonly PlanTaskLike[];
}

export interface PlanLike {
  segments: readonly PlanSegmentLike[];
}

/** 勾選紀錄：taskId → 勾的那天。存在 packState（kind 'plan'、id 'main'）。 */
export type PlanDone = Record<string, Day>;

export interface PlanProgress {
  done: PlanDone;
}

export const PLAN_STATE_KIND = 'plan';
export const PLAN_STATE_ID = 'main';

/** 這一段過了沒：驗收項全勾。沒有驗收項的段，全部勾完才算。空的段直接算過。 */
export function segmentPassed(segment: PlanSegmentLike, done: PlanDone): boolean {
  const checks = segment.tasks.filter((t) => t.kind === 'check');
  const gate = checks.length > 0 ? checks : segment.tasks;
  return gate.every((t) => done[t.id] !== undefined);
}

/** 目前在哪一段：第一個還沒過的段；全部過了就停在最後一段。沒有段回 -1。 */
export function currentSegmentIndex(plan: PlanLike, done: PlanDone): number {
  if (plan.segments.length === 0) return -1;
  const i = plan.segments.findIndex((s) => !segmentPassed(s, done));
  return i === -1 ? plan.segments.length - 1 : i;
}

/** 這一段裡所有「去練」連結的範圍（只取 drill 連結，去掉重複的）。 */
export function segmentScopes(segment: PlanSegmentLike): Scope[] {
  const seen = new Set<string>();
  const out: Scope[] = [];
  for (const task of segment.tasks) {
    const link = task.link;
    if (!link || typeof link.drill !== 'string') continue;
    const scope: Scope = { drill: link.drill };
    if (link.where) scope.where = link.where;
    if (link.ids) scope.ids = link.ids;
    const key = JSON.stringify(scope);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(scope);
  }
  return out;
}

export function readPlanProgress(value: unknown): PlanProgress {
  const done: PlanDone = {};
  if (value && typeof value === 'object') {
    const raw = (value as { done?: unknown }).done;
    if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof v === 'string') done[k] = v;
      }
    }
  }
  return { done };
}
