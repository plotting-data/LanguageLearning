// 測試用：代替 vite-plugin-pwa 的 virtual:pwa-register。
// 記下 registerSW 收到的設定，以及「套用新版」被叫了幾次。

export interface StubOptions {
  immediate?: boolean;
  onNeedRefresh?: () => void;
  onRegisteredSW?: (url: string, registration: ServiceWorkerRegistration | undefined) => void;
}

export interface StubCall {
  options: StubOptions;
  /** updateSW() 每被叫一次就多一筆。 */
  applied: number;
}

export const calls: StubCall[] = [];

export function registerSW(options: StubOptions = {}): (reloadPage?: boolean) => Promise<void> {
  const call: StubCall = { options, applied: 0 };
  calls.push(call);
  return async () => {
    call.applied++;
  };
}
