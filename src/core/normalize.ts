/**
 * 打字比對前的正規化，沿用舊頁面的規則：
 * 「…」當空白、去頭尾空白、轉小寫、連續空白併成一個、去掉 . , ! ?
 *
 * 另外做兩件不影響對錯的事：統一成 NFC（有些鍵盤打出來的 ä 是 a 加變音符）；
 * 去掉標點之後再整理一次空白（「steige ... ein」「Hallo , du」才不會多出一格）。
 */
export function norm(value: string | null | undefined): string {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/…/g, ' ')
    .toLowerCase()
    .replace(/[.,!?]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 再放寬一點：ß 可以打 ss。ä ö ü 不接受 ae oe ue。 */
export function normLoose(value: string | null | undefined): string {
  return norm(value).replace(/ß/g, 'ss');
}

export function sameLoose(a: string | null | undefined, b: string | null | undefined): boolean {
  return normLoose(a) === normLoose(b);
}
