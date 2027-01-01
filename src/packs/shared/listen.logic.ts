import type { PackMeta, Phrase } from '../../content/schema/shared';
import { matchesWhere, type DrillLogic, type Question } from '../../core/drill';

// 先播音再作答：聲音先出來，畫面上沒有字；按了才看到字和意思；自己按聽懂了沒。
// 這是跨語言共用的練習，語言包只給 id 和名字（docs/ARCHITECTURE.md 第 7 節）。
//
// - 題目是聲音：say(q, 'prompt') 回要念的那一句，由引擎播，這裡不發聲。
// - 自評：對錯由使用者判斷，這裡不比對任何東西。
// - 練的是「聽得懂就好」，所以狀態記在 read 那一軸。

export interface ListenPayload {
  /** 念出來的字：題目和正解念的是同一句。 */
  say: string;
  /** 看答案時顯示的那一句。 */
  text: string;
  zh: string;
  /** 口語裡實際聽到的樣子。 */
  spoken?: string;
  note?: string;
}

export type ListenQuestion = Question<ListenPayload>;

export interface ListenResponse {
  /** 使用者看了答案之後自己按的：聽懂了沒。 */
  ok: boolean;
}

export interface ListenOptions {
  /** 「語言.名稱」，例如 fr.listen。 */
  id: string;
  /** 顯示在語言首頁和回合上面的名字。 */
  label: string;
  /** 出哪一種內容。沒寫就是小句子（phrase）。 */
  itemType?: string;
}

export function listenLogic(options: ListenOptions): DrillLogic<Phrase, ListenPayload, ListenResponse, PackMeta> {
  const { id, label } = options;
  return {
    id,
    itemType: options.itemType ?? 'phrase',
    label,
    axis: 'read',
    input: 'tap',
    selfRated: true,

    pool(items, where) {
      return items.filter((item) => matchesWhere(item, where));
    },

    build(item) {
      const payload: ListenPayload = { say: item.say ?? item.text, text: item.text, zh: item.zh };
      if (item.spoken !== undefined) payload.spoken = item.spoken;
      if (item.note !== undefined) payload.note = item.note;
      return { qid: `${id}:${item.id}`, itemId: item.id, drill: id, axis: 'read', payload };
    },

    judge(q, response) {
      return { ok: response.ok, expected: q.payload.text };
    },

    // 題目就是聲音；看答案時再念一次同一句。
    say(q) {
      return q.payload.say;
    },

    // 結算列和其他練習一樣：上面是中文，下面是這個語言的那一句。
    summarize(q) {
      return { prompt: q.payload.zh, answer: q.payload.text };
    },

    typed() {
      return '';
    },
  };
}
