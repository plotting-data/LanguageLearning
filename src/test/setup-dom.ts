// jsdom 測試的共用設定。
import { options } from 'preact';
import { afterEach } from 'vitest';
import { afterPaintInTests, unmountAll } from './dom-teardown';

// jsdom 沒有實作 scrollTo；換頁時會叫它。
window.scrollTo = () => {};

// 測試裡 Preact 不等畫面，而且每個測試結束時不留任何還沒跑的 effect 或清理。
// 為什麼、怎麼做寫在 dom-teardown.ts；dom-teardown.test.tsx 守著這兩行。
options.requestAnimationFrame = afterPaintInTests;

afterEach(unmountAll);
