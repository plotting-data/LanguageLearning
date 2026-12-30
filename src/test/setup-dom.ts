// jsdom 測試的共用設定。
import { cleanup } from '@testing-library/preact';
import { afterEach } from 'vitest';

// jsdom 沒有實作 scrollTo；換頁時會叫它。
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
});
