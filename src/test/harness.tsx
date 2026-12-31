import { render } from '@testing-library/preact';
import type { ComponentChildren } from 'preact';
import { AppContext, type AppServices } from '../app/context';
import { createCloudService } from '../app/services/cloud';
import { GERMAN_VOICES, createMockSpeech, type MockSpeech, type MockVoice } from '../speech/mock';
import { createTts } from '../speech/tts';
import { MemoryStorage } from '../storage/memory';
import { counterIds, fixedClock, testContent, testRng } from './fixtures';

// 畫面測試用：一整組假的服務（記憶體儲存、假語音、固定時鐘、固定亂數）。

export interface TestServices extends AppServices {
  storage: MemoryStorage;
  clock: ReturnType<typeof fixedClock>;
  speech: MockSpeech;
  /** update.setBusy() 被叫的紀錄。 */
  busyLog: boolean[];
}

export function makeServices(options: { voices?: MockVoice[]; overrides?: Partial<AppServices> } = {}): TestServices {
  const speech = createMockSpeech(options.voices ?? GERMAN_VOICES);
  const busyLog: boolean[] = [];
  const storage = new MemoryStorage();
  const clock = fixedClock('2026-12-30T09:00:00');
  return {
    storage,
    tts: createTts(speech.env),
    content: testContent(),
    // 預設沒有登入；真的去問雲端就是測試寫錯了。要測雲端的畫面自己用 overrides 換掉。
    cloud: createCloudService({
      storage,
      clock,
      langs: ['de'],
      fetch: async () => {
        throw new Error('測試裡沒有雲端');
      },
    }),
    clock,
    rng: testRng(),
    newId: counterIds(),
    version: 'test',
    builtAt: '2026-12-30T00:00:00.000Z',
    update: {
      setBusy: (busy) => void busyLog.push(busy),
      check: async () => 'none',
    },
    speech,
    busyLog,
    ...options.overrides,
  } as TestServices;
}

export function renderWith(services: AppServices, ui: ComponentChildren) {
  return render(<AppContext.Provider value={services}>{ui}</AppContext.Provider>);
}
