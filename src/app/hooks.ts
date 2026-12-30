import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { LangId, Settings } from '../core/types';
import type { StoreName } from '../storage/adapter';
import { useApp } from './context';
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
