import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { LangId, Settings } from '../core/types';
import type { StoreName } from '../storage/adapter';
import { useApp } from './context';
import type { CloudStatus } from './services/cloud';
import type { LoadedPack } from './services/content';

export type Loadable<T> =
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  | { status: 'error'; error: Error };

/**
 * 跑一個非同步的讀取，deps 變了就重跑。
 * watch 列出的 store 有寫入時也重跑（畫面就會跟著資料更新）。
 */
export function useLoad<T>(load: () => Promise<T>, deps: readonly unknown[], watch: readonly StoreName[] = []): Loadable<T> {
  const { storage } = useApp();
  const [state, setState] = useState<Loadable<T>>({ status: 'loading' });
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const watchKey = watch.join(',');

  useEffect(() => {
    if (watchKey === '') return;
    const stores = watchKey.split(',');
    return storage.subscribe((change) => {
      if (change.stores.some((s) => stores.includes(s))) setTick((n) => n + 1);
    });
  }, [storage, watchKey]);

  useEffect(() => {
    let alive = true;
    loadRef
      .current()
      .then((value) => alive && setState({ status: 'ready', value }))
      .catch((error: unknown) => alive && setState({ status: 'error', error: error instanceof Error ? error : new Error(String(error)) }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return state;
}

/**
 * 回到前景的次數：頁面從背景回來、從上一頁回來、視窗重新拿到焦點時加一。
 *
 * 手機上這個站常常整晚留在記憶體裡。隔天打開時畫面沒有重新載入，
 * 「今天」就還是昨天。把這個數放進 useLoad 的 deps，回到前景時就會重算。
 * 靠的是瀏覽器的事件，不是計時器。
 */
export function useForeground(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const bump = () => setCount((n) => n + 1);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') bump();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', bump);
    window.addEventListener('focus', bump);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', bump);
      window.removeEventListener('focus', bump);
    };
  }, []);
  return count;
}

/** 一個語言的內容與定義。 */
export function usePack(lang: LangId): Loadable<LoadedPack> {
  const { content } = useApp();
  return useLoad(() => content.load(lang), [content, lang]);
}

/** 設定：讀出來、改了會存、別處改了也會跟著更新。 */
export function useSettings(): [Settings | undefined, (patch: Partial<Settings>) => void] {
  const { storage } = useApp();
  const loaded = useLoad(() => storage.getSettings(), [storage], ['settings']);
  const patch = useCallback(
    (change: Partial<Settings>) => {
      void storage.patchSettings(change);
    },
    [storage],
  );
  return [loaded.status === 'ready' ? loaded.value : undefined, patch];
}

/**
 * 不公開的教材現在的狀態：有沒有登入、這台裝置上有什麼、上次更新順不順利。
 * 登入、登出、背景更新完都會跟著變。只讀這台裝置的儲存，不問雲端；還沒讀到是 undefined。
 */
export function useCloudStatus(): CloudStatus | undefined {
  const { cloud } = useApp();
  const [tick, setTick] = useState(0);
  useEffect(() => cloud.subscribe(() => setTick((n) => n + 1)), [cloud]);
  const loaded = useLoad(() => cloud.status(), [cloud, tick]);
  return loaded.status === 'ready' ? loaded.value : undefined;
}
