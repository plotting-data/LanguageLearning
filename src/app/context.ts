import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Clock } from '../core/day';
import type { Rng } from '../core/rng';
import type { Tts } from '../speech/tts';
import type { StorageAdapter } from '../storage/adapter';
import type { CloudService } from './services/cloud';
import type { ContentService } from './services/content';

// 畫面要用的東西都從這裡拿，不直接碰 IndexedDB、speechSynthesis、Date、Math.random。

/** 版本更新的控制：回合進行中先不要重載。 */
export interface UpdateControl {
  /** 回合進行中設成 true；結束或離開時設回 false，有等著的新版就會套用。 */
  setBusy(busy: boolean): void;
  /** 主動檢查有沒有新版。回傳檢查後的狀態說明。 */
  check(): Promise<'updated' | 'none' | 'unavailable'>;
}

export interface AppServices {
  storage: StorageAdapter;
  tts: Tts;
  content: ContentService;
  /** 不公開的教材：登入、登出、背景更新。畫面讀內容還是走 content，不直接問雲端。 */
  cloud: CloudService;
  clock: Clock;
  rng: Rng;
  newId: () => string;
  version: string;
  /** 建置時間（ISO）。 */
  builtAt: string;
  update: UpdateControl;
}

export const AppContext = createContext<AppServices | null>(null);

export function useApp(): AppServices {
  const app = useContext(AppContext);
  if (!app) throw new Error('AppContext 還沒準備好');
  return app;
}
