import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calls } from '../test/pwa-register-stub';
import { setupPwa } from './pwa';

// 更新的時機：有新版就套用，但回合進行中先等。
// Service Worker 本身在這裡是假的（見 src/test/pwa-register-stub.ts）。

function fakeRegistration(over: Partial<ServiceWorkerRegistration> = {}) {
  return { update: vi.fn(async () => undefined), installing: null, waiting: null, ...over } as unknown as ServiceWorkerRegistration & {
    update: ReturnType<typeof vi.fn>;
  };
}

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('版本更新的時機', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('一載入就註冊 Service Worker', () => {
    setupPwa();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.options.immediate).toBe(true);
  });

  it('有新版、沒在回合中：馬上套用', () => {
    setupPwa();
    calls[0]?.options.onNeedRefresh?.();
    expect(calls[0]?.applied).toBe(1);
  });

  it('有新版、回合進行中：先等，離開回合才套用，而且只套用一次', () => {
    const update = setupPwa();
    update.setBusy(true);
    calls[0]?.options.onNeedRefresh?.();
    expect(calls[0]?.applied).toBe(0);
    update.setBusy(true);
    expect(calls[0]?.applied).toBe(0);
    update.setBusy(false);
    expect(calls[0]?.applied).toBe(1);
    update.setBusy(false);
    expect(calls[0]?.applied).toBe(1);
  });

  it('沒有新版時，離開回合不會重載', () => {
    const update = setupPwa();
    update.setBusy(true);
    update.setBusy(false);
    expect(calls[0]?.applied).toBe(0);
  });

  it('回到前景時主動檢查更新；退到背景時不檢查', () => {
    setupPwa();
    const registration = fakeRegistration();
    calls[0]?.options.onRegisteredSW?.('sw.js', registration);
    setVisibility('hidden');
    expect(registration.update).not.toHaveBeenCalled();
    setVisibility('visible');
    expect(registration.update).toHaveBeenCalledTimes(1);
  });

  it('檢查更新失敗（例如離線）不會丟錯', () => {
    setupPwa();
    const registration = fakeRegistration({ update: vi.fn(async () => Promise.reject(new Error('offline'))) });
    calls[0]?.options.onRegisteredSW?.('sw.js', registration);
    expect(() => setVisibility('visible')).not.toThrow();
  });

  it('手動檢查更新：沒有 Service Worker 時回報不能檢查', async () => {
    expect(await setupPwa().check()).toBe('unavailable');
  });

  it('手動檢查更新：有新版在等、或已是最新', async () => {
    const update = setupPwa();
    calls[0]?.options.onRegisteredSW?.('sw.js', fakeRegistration());
    expect(await update.check()).toBe('none');

    const second = setupPwa();
    calls[1]?.options.onRegisteredSW?.('sw.js', fakeRegistration({ waiting: {} as ServiceWorker }));
    expect(await second.check()).toBe('updated');

    const third = setupPwa();
    calls[2]?.options.onRegisteredSW?.('sw.js', fakeRegistration({ update: vi.fn(async () => Promise.reject(new Error('offline'))) }));
    expect(await third.check()).toBe('unavailable');
  });
});
