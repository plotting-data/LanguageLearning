// 今天的路：三步各做完了沒。全部從既有的紀錄推導，不另外存「今天做到哪」。
// 純函式：需要的事實由呼叫端（src/app/services/today.ts）查好傳進來，
// 所以這個模組不引用 srs、plan、schedule，也不碰儲存。

/** say：拿那一篇的一句說出來。out：站外的那一步（去看一段）。一個語言只會有其中一種。 */
export type StepId = 'review' | 'text' | 'say' | 'out';

export interface DayPathInput {
  /** 彈性日只有第一步。 */
  flex: boolean;
  /** 今天已經做完一輪「今天的複習」。 */
  reviewedToday: boolean;
  /** 現在開一輪今天的複習會有幾題。0 就是沒有題可出。 */
  reviewCount: number;
  /** 今天這一篇做到哪：聽讀做完了沒、說了沒、站外的那一步做了沒。這個語言沒有文章就不給。 */
  text?: { done: boolean; said: boolean; out?: boolean | undefined } | undefined;
  /** 第三步是哪一種（src/core/path.ts 的 pathPlan）。沒給就是說一句。 */
  third?: 'say' | 'out' | undefined;
}

export interface DayStep {
  id: StepId;
  done: boolean;
}

export interface DayPath {
  steps: DayStep[];
  /** 下一步要做哪一個。都做完就沒有。 */
  next: StepId | undefined;
  /** 第一步做完了：今天算數。 */
  counted: boolean;
  allDone: boolean;
}

/**
 * - ① 複習：今天做完一輪就算；沒有題可出也算做完。
 * - ② 聽讀：今天這一篇有今天的紀錄。
 * - ③ 說一句（或去看一段）：那一筆標了「說了」（或「看了」）。
 * 彈性日、或這個語言沒有文章時，只有第一步。
 */
export function dayPath(input: DayPathInput): DayPath {
  const steps: DayStep[] = [{ id: 'review', done: input.reviewedToday || input.reviewCount === 0 }];
  if (!input.flex && input.text) {
    steps.push({ id: 'text', done: input.text.done });
    const third = input.third ?? 'say';
    const thirdDone = third === 'out' ? input.text.out === true : input.text.said;
    steps.push({ id: third, done: input.text.done && thirdDone });
  }
  const next = steps.find((step) => !step.done)?.id;
  return { steps, next, counted: steps[0]?.done === true, allDone: next === undefined };
}
