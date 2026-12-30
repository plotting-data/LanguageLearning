import type { Plan } from '../../content/schema/shared';
import { PLAN_STATE_ID, PLAN_STATE_KIND, readPlanProgress, type PlanDone } from '../../core/plan';
import type { Day, LangId } from '../../core/types';
import type { StorageAdapter } from '../../storage/adapter';

// 週計畫檢視和儲存的接點。勾選存在 packState（kind 'plan'、id 'main'、value { done }）。
// 這個檔只用 plan 模組；不引用 srs 和 schedule（三種時間互不引用）。

export async function loadPlanDone(storage: StorageAdapter, lang: LangId): Promise<PlanDone> {
  const saved = await storage.getPackState(lang, PLAN_STATE_KIND, PLAN_STATE_ID);
  return readPlanProgress(saved?.value).done;
}

/** 勾或取消勾一項之後的勾選紀錄。勾的日期是今天；取消就拿掉。 */
export function toggledDone(done: PlanDone, taskId: string, checked: boolean, today: Day): PlanDone {
  const next: PlanDone = { ...done };
  if (checked) next[taskId] = done[taskId] ?? today;
  else delete next[taskId];
  return next;
}

export async function savePlanDone(storage: StorageAdapter, lang: LangId, done: PlanDone, now: string): Promise<void> {
  await storage.setPackState({ lang, kind: PLAN_STATE_KIND, id: PLAN_STATE_ID, value: { done }, updatedAt: now });
}

/**
 * 每日加練今天做過了沒：今天的回合紀錄裡，範圍的顯示名含有 daily 的 match 就算。
 * 沒寫 match 的項目沒辦法對，一律當成還沒。從舊頁面匯入的回合不算。
 */
export async function dailyDoneToday(storage: StorageAdapter, lang: LangId, plan: Plan, today: Day): Promise<boolean[]> {
  const rounds = (await storage.listRounds(lang)).filter((round) => round.day === today && round.legacy !== true);
  return plan.daily.map((daily) => daily.match !== undefined && rounds.some((round) => round.scopeLabel.includes(daily.match as string)));
}
