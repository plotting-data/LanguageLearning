import { render, screen } from '@testing-library/preact';
import { options } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterPaintInTests, unmountAll } from './dom-teardown';

// jsdom 測試的收尾（src/test/dom-teardown.ts、setup-dom.ts）。
// 要守住的事：一個測試結束時，Preact 沒有任何還沒跑的 effect 或清理。
// 留著的話，測試檔跑完、環境把 document 收掉之後它才跑，就是一個沒有人接的錯，
// 測試全過、npm test 卻失敗（2027-01-02 有一次部署就是這樣）。

/** 每個探針各自記：effect 跑了幾次、清理跑了幾次。 */
const log = { ran: 0, cleaned: 0 };

/** 和回合畫面那個 effect 同一種：掛一個 document 的事件，清理時拿掉。 */
function Probe({ label = 'probe' }: { label?: string }) {
  useEffect(() => {
    const onKeyDown = () => {};
    document.addEventListener('keydown', onKeyDown);
    log.ran += 1;
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      log.cleaned += 1;
    };
  }, []);
  return <p>{label}</p>;
}

/** 下一輪事件迴圈。 */
function nextTurn(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('jsdom 測試的收尾', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('unmountAll 回來的時候，effect 的清理已經跑完了', async () => {
    const before = { ...log };
    render(<Probe />);
    expect(log.ran).toBe(before.ran + 1);
    await unmountAll();
    expect(log.cleaned).toBe(before.cleaned + 1);
    expect(screen.queryByText('probe')).toBeNull();
  });

  // 下面兩個測試是一組：前一個不自己卸載，後一個一開始就看它的清理跑了沒。
  // 共用設定的 afterEach 如果沒有等清理跑完，後一個會失敗。
  let cleanedBeforeLeftover = 0;

  it('（準備）留一個沒有卸載的元件給共用設定收', () => {
    cleanedBeforeLeftover = log.cleaned;
    render(<Probe label="leftover" />);
    expect(screen.getByText('leftover')).toBeTruthy();
  });

  it('共用設定在每個測試之後卸載，而且等清理跑完才開始下一個測試', () => {
    expect(screen.queryByText('leftover')).toBeNull();
    expect(log.cleaned).toBe(cleanedBeforeLeftover + 1);
  });

  it('測試裡 Preact 不等畫面：不在 act 裡的更新，effect 下一輪事件迴圈就跑，也不去叫 requestAnimationFrame', async () => {
    expect(options.requestAnimationFrame).toBe(afterPaintInTests);
    const frame = vi.spyOn(window, 'requestAnimationFrame');
    const seen: number[] = [];
    let bump: () => void = () => {};

    function Counter() {
      const [n, setN] = useState(0);
      bump = () => setN((value) => value + 1);
      useEffect(() => {
        seen.push(n);
      }, [n]);
      return <p>n={n}</p>;
    }

    render(<Counter />);
    expect(seen).toEqual([0]);
    // 不包 act：像服務的 promise 回來之後畫面自己更新那樣。
    bump();
    await nextTurn();
    await nextTurn();
    expect(screen.getByText('n=1')).toBeTruthy();
    expect(seen).toEqual([0, 1]);
    expect(frame).not.toHaveBeenCalled();
  });

  it('測試中途被拿掉的元件（不在 act 裡），它的清理在 unmountAll 之後也跑完了', async () => {
    const before = { ...log };
    let hide: () => void = () => {};

    function Host() {
      const [shown, setShown] = useState(true);
      hide = () => setShown(false);
      return <div>{shown ? <Probe label="inner" /> : <p>gone</p>}</div>;
    }

    render(<Host />);
    expect(log.ran).toBe(before.ran + 1);
    hide();
    await unmountAll();
    expect(log.cleaned).toBe(before.cleaned + 1);
  });
});
