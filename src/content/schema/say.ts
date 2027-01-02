import { lineWords } from '../../core/gloss';

// 另外寫的念法（say）和原文差多少。各語言的內容檢查共用（法文、英文）。
//
// say 只是把合成語音念不對的那個字換個拼法（法文的 plus → plu、英文的 live → lyve），
// 所以應該和原文幾乎一樣。差很多的多半是原文改過、念法忘了跟著改：聽到的就會和看到的不是同一句。
//
// 這個檔在執行期不載入。

/** 幾個字以上的句子，念法可以換掉原文的兩個字；比它短的只能換一個。 */
export const SAY_LONG = 8;

/** 兩個字的拼法差幾個字母（編輯距離）。 */
function spellingDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min((prev[j] as number) + 1, (cur[j - 1] as number) + 1, (prev[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length] as number;
}

/**
 * 換上的字是不是原本那個字換個拼法：一個是另一個的開頭（plus → plu、h → heures），或只差幾個字母（content → contant）。
 * 換成阿拉伯數字的也算（dix-neuf → 19）：拼出來的數字語音有時念不對，寫成數字它反而念得對。
 */
function respelled(from: string, to: string): boolean {
  if (/^\d+$/.test(to)) return true;
  return to.startsWith(from) || from.startsWith(to) || spellingDistance(from, to) <= Math.max(2, Math.ceil(from.length / 2));
}

/**
 * 另外寫的念法有沒有問題。回傳問題的說明；沒有問題就是空的。
 * - 原文的字最多換掉一個（long 個字以上的句子可以換兩個）；寫成數字的（19）換成字不算在裡面。
 * - 換上的字要是原本那個字換個拼法，或是把拼出來的數字寫成阿拉伯數字；換掉的一個字可以念成兩個字，一個數字可以念成四個字。
 * 只換一個字、拼法又剛好很像的舊念法擋不到（Ça roule 和 Ça coule），所以校對的人還是要讀 say。
 */
export function sayProblems(text: string, say: string, long: number = SAY_LONG): string[] {
  if (say === text) return ['say 和 text 一樣，不用寫'];
  const words = lineWords(text);
  const added = lineWords(say);
  const gone: string[] = [];
  let numbers = 0;
  for (const word of words) {
    const at = added.indexOf(word);
    if (at !== -1) added.splice(at, 1);
    else if (/^\d+$/.test(word)) numbers += 1;
    else gone.push(word);
  }
  const maxGone = words.length >= long ? 2 : 1;
  const fewEnough = gone.length <= maxGone && added.length <= gone.length * 2 + numbers * 4;
  if (fewEnough && gone.every((word) => added.some((other) => respelled(word, other)))) return [];
  const what = [gone.length > 0 ? `text 的「${gone.join('、')}」不在 say 裡` : '', added.length > 0 ? `say 多了「${added.join('、')}」` : ''].filter((part) => part !== '').join('，');
  return [`say 和 text 差太多：${what}。say 只把念不對的那一兩個字換個拼法；text 改過之後 say 沒有跟著改？`];
}
