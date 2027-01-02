import type { LangId } from '../core/types';
import { hashFor } from './router';

// 從哪裡進去就回哪裡（docs/ARCHITECTURE.md 25.6）。
//
// 從語言首頁或計畫頁開始的東西，網址多帶一個 back：做完、離開就回那一頁，不是各畫面原本的預設
// （今天的路回首頁，檢視和指定範圍的一輪回語言首頁，文章回文章清單）。
// back 只決定往哪裡走；出哪些題、記什麼都一樣。
//
// 參數叫 back，不叫 from：from 是內容裡的欄位名（小句子、說法出自哪一篇），練習可以拿它當範圍條件
// （round?drill=en.chunk&from=tx101），撞名的話那個條件會被吃掉。

/** 要回哪裡。lang：這個語言的首頁；plan：這個語言的計畫頁。 */
export type Back = 'lang' | 'plan';

/** 網址上的 back。沒寫、或寫了不認得的，就是沒有（照畫面原本的預設）。 */
export function backOf(query: Readonly<Record<string, string>>): Back | undefined {
  return query.back === 'lang' || query.back === 'plan' ? query.back : undefined;
}

/** 接到下一個網址上的那一段。沒有就不帶。 */
export function backQuery(back: Back | undefined): Record<string, string> {
  return back === undefined ? {} : { back };
}

/** 回去的那個連結：網址和上面寫的字。langName 是這個語言的名字（還沒載入就給 undefined）。 */
export function backLink(lang: LangId, back: Back, langName: string | undefined): { href: string; label: string } {
  return back === 'plan' ? { href: hashFor([lang, 'plan']), label: '計畫' } : { href: hashFor([lang]), label: langName ?? '返回' };
}
