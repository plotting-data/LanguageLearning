// 一句話裡用星號標出來的那一塊：Sorry, *can I just jump in* here?
// 「說出口」的示範用它標出要練的說法：畫面上加粗，自評只看這一塊。純函式。

export interface MarkedPart {
  text: string;
  /** 這一段是標出來的。 */
  marked: boolean;
}

/**
 * 把一句話拆成標出來的和沒標的幾段，照原本的順序。星號本身不留。
 * 星號沒有成對（單數個）時，最後落單的那一個當成一般的字留著。
 */
export function splitMarked(text: string): MarkedPart[] {
  const pieces = text.split('*');
  // 成對的話，切出來的段數是單數（a*b*c → 3 段）；雙數就是最後一個星號落單。
  const paired = pieces.length % 2 === 1 ? pieces : [...pieces.slice(0, -2), `${pieces[pieces.length - 2] ?? ''}*${pieces[pieces.length - 1] ?? ''}`];
  const parts: MarkedPart[] = [];
  paired.forEach((piece, i) => {
    if (piece === '') return;
    parts.push({ text: piece, marked: i % 2 === 1 });
  });
  return parts;
}

/** 拿掉星號之後的那一句：顯示在結算頁、寫進作答紀錄、交給語音的都是它。 */
export function unmarked(text: string): string {
  return splitMarked(text)
    .map((part) => part.text)
    .join('');
}

/** 標出來的那幾塊，照順序。 */
export function markedSpans(text: string): string[] {
  return splitMarked(text)
    .filter((part) => part.marked)
    .map((part) => part.text);
}

/**
 * 標記寫得對不對。回傳問題的說明；沒有問題就是空的。
 * - 星號要成對。
 * - 至少標一塊；標的那一塊裡面要有字，前後不要留空白。
 */
export function markProblems(text: string): string[] {
  const count = text.split('*').length - 1;
  if (count === 0) return ['沒有用星號標出要練的那一塊，例如 Sorry, *can I just jump in* here?'];
  if (count % 2 === 1) return ['星號要成對：一塊的前後各一個'];
  const problems: string[] = [];
  for (const span of text.split('*').filter((_, i) => i % 2 === 1)) {
    if (span.trim() === '') problems.push('星號中間沒有字');
    else if (span !== span.trim()) problems.push(`星號要貼著字：「${span}」的前後不要留空白`);
  }
  return [...new Set(problems)];
}
