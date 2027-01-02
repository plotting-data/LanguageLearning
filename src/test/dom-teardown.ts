import { act, cleanup } from '@testing-library/preact';

// jsdom 測試收尾用的兩個函式，由 setup-dom.ts 掛上去。
//
// 為什麼需要：Preact 把 effect、還有卸載時 effect 的清理，排到「下一個畫面之後」才跑
// （等 requestAnimationFrame，另外放一個 35 毫秒的計時器當保險）。測試裡沒有畫面可等，
// 而且一個測試檔跑完，測試環境會把 document、cancelAnimationFrame 這些全域的東西收掉。
// 那時候還排著的那一次一跑，就是一個沒有人接的錯（ReferenceError: document is not defined）：
// 測試全部通過，npm test 卻算失敗。2027-01-02 有一次部署就是這樣失敗的
// （來源是 Round.test.tsx 最後一個測試，回合畫面那個 keydown 的清理），重跑才過。
// 會不會撞上要看環境收掉和那個計時器誰先到，所以是偶發的。
//
// 做法是讓測試結束時不留任何還沒跑的：
// 1. 測試裡 Preact 不等畫面，排到下一輪事件迴圈就跑（afterPaintInTests）。
// 2. 每個測試結束時在 act 裡卸載，卸載時排的清理在 act 結束前就跑完；
//    再等一輪事件迴圈，把 act 外面排著的那一次也跑掉（unmountAll）。

/**
 * 給 Preact 的 options.requestAnimationFrame 用：什麼時候跑排著的 effect。
 * 測試裡不等畫面，下一輪事件迴圈就跑。act() 進行中用的是 act 自己的那一個，結束後會換回這一個。
 */
export function afterPaintInTests(callback: () => void): void {
  setTimeout(callback, 0);
}

/**
 * 把畫面上的東西都卸載，而且回來的時候 effect 的清理都跑完了。
 *
 * - 函式庫的 cleanup() 不在 act 裡卸載，清理會留到之後才跑；所以這裡包一層 act。
 * - act 只跑得到它進行中排的那一次。在它之前、不在 act 裡排的（例如服務的 promise 回來之後的更新，
 *   或測試中途被拿掉的元件）是用 afterPaintInTests 排的；等一輪事件迴圈，先排的會先跑完。
 *
 * 用了假的計時器（vi.useFakeTimers）的測試，要在結束前換回真的，不然這裡會等不到。
 */
export async function unmountAll(): Promise<void> {
  await act(() => {
    cleanup();
  });
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}
