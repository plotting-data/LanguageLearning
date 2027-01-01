import { describe, expect, it } from 'vitest';
import { outsidePack } from './today';

// 一個語言在首頁開什麼：語言包 → 站裡的獨立頁面 → 使用者貼的舊頁面網址（docs/ARCHITECTURE.md 第 19 節）。
// 首頁的畫面測試用的是真的登記表，現在沒有「有語言包、站裡也有一頁」的語言；
// 這裡把查語言包和查站內頁面的函式換掉，把先後釘住。

const TRIP = { path: 'trip/ja/index.html', label: '行前八天' };
const PASTED = { ja: 'https://example.com/ja' };
const yes = () => true;
const no = () => false;

describe('首頁開什麼：語言包、站內的頁面、貼的舊頁面', () => {
  it('有語言包：走語言包。站裡還留著它的頁面、也貼過舊頁面，首頁都不拿來開', () => {
    // 日文語言包登記之後就是這樣：行前八天還在站裡，但首頁那天的按鈕是語言包的三步。
    expect(outsidePack('ja', PASTED, yes, () => TRIP)).toEqual({ sitePage: undefined, oldPage: undefined });
  });

  it('沒有語言包、站裡有它的頁面：開那一頁，不看貼的舊頁面', () => {
    expect(outsidePack('ja', PASTED, no, () => TRIP)).toEqual({ sitePage: TRIP, oldPage: undefined });
    expect(outsidePack('ja', {}, no, () => TRIP)).toEqual({ sitePage: TRIP, oldPage: undefined });
  });

  it('都沒有：用貼的舊頁面網址；沒貼、或不是 https 的，就什麼都沒有', () => {
    const none = () => undefined;
    expect(outsidePack('ja', PASTED, no, none)).toEqual({ sitePage: undefined, oldPage: 'https://example.com/ja' });
    expect(outsidePack('ja', {}, no, none)).toEqual({ sitePage: undefined, oldPage: undefined });
    expect(outsidePack('ja', { ja: 'javascript:alert(1)' }, no, none)).toEqual({ sitePage: undefined, oldPage: undefined });
  });

  it('照現在的登記：德文、英文走語言包，日文開行前八天，西文看貼的網址', () => {
    const pasted = { de: 'https://example.com/de', ja: 'https://example.com/ja', en: 'https://example.com/en', es: 'https://example.com/es' };
    expect(outsidePack('de', pasted)).toEqual({ sitePage: undefined, oldPage: undefined });
    expect(outsidePack('ja', pasted)).toEqual({ sitePage: TRIP, oldPage: undefined });
    // 英文有語言包了：之前貼的舊頁面網址留在設定裡，但首頁不拿來開。
    expect(outsidePack('en', pasted)).toEqual({ sitePage: undefined, oldPage: undefined });
    expect(outsidePack('es', pasted)).toEqual({ sitePage: undefined, oldPage: 'https://example.com/es' });
  });
});
