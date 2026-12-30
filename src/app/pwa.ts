import { registerSW } from 'virtual:pwa-register';
import type { UpdateControl } from './context';

// Service Worker 的註冊與更新。
//
// 目標：重新部署之後手機要能更新、不卡舊版。
// - 一有新版就自動套用並重載頁面。
// - 回合進行中先不重載（不然打到一半的題會不見），結算或離開回合之後才套用。
// - 回到前景時主動問一次有沒有新版；手機上的 PWA 常常好幾天不關，不問就不會更新。

export function setupPwa(): UpdateControl {
  let busy = false;
  let pending = false;
  let registration: ServiceWorkerRegistration | undefined;

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      pending = true;
      apply();
    },
    onRegisteredSW(_url, reg) {
      registration = reg;
    },
  });

  function apply(): void {
    if (!pending || busy) return;
    pending = false;
    void updateSW(true);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void registration?.update().catch(() => undefined);
  });

  return {
    setBusy(next) {
      busy = next;
      apply();
    },
    async check() {
      if (!registration) return 'unavailable';
      try {
        await registration.update();
      } catch {
        return 'unavailable';
      }
      return pending || registration.installing || registration.waiting ? 'updated' : 'none';
    },
  };
}
