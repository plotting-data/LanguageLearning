import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/newsreader/latin-400.css';
import '@fontsource/newsreader/latin-500.css';
import '@fontsource/newsreader/latin-600.css';
import '../ui/tokens.css';
import '../ui/base.css';

import { render } from 'preact';
import { systemClock } from '../core/day';
import { systemRng } from '../core/rng';
import { browserSpeechEnv, createTts } from '../speech/tts';
import type { CloudFetch } from '../cloud/types';
import { CLOUD_LANGS, loadLangPack } from '../packs/registry';
import { openIdbStorage } from '../storage/idb';
import { App } from './App';
import { AppContext, type AppServices } from './context';
import { setupPwa } from './pwa';
import { createCloudService } from './services/cloud';
import { createContentService } from './services/content';

function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // 舊一點的瀏覽器沒有 randomUUID。
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * 問雲端用的 fetch。
 * - no-store：不公開的教材不留在瀏覽器的 HTTP 快取裡，只存在站自己的儲存。
 * - 等太久就放棄，當成這次沒連上；下次打開或回到前景會再問。
 */
const cloudFetch: CloudFetch = (url, init) => {
  const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(20_000) : undefined;
  return fetch(url, { headers: init.headers, cache: 'no-store', ...(signal ? { signal } : {}) });
};

async function boot(root: HTMLElement): Promise<void> {
  const update = setupPwa();

  let services: AppServices;
  try {
    const storage = await openIdbStorage();
    const cloud = createCloudService({
      storage,
      fetch: cloudFetch,
      clock: systemClock,
      // 只有有不公開教材的語言才去問雲端（現在是德文）。
      langs: CLOUD_LANGS,
    });
    services = {
      storage,
      tts: createTts(browserSpeechEnv()),
      // 內容＝公開的 content/ 加上這台裝置上次從雲端抓到的那一份。載入時不問雲端。
      content: createContentService(import.meta.env.BASE_URL, (url, init) => fetch(url, init), loadLangPack, cloud),
      cloud,
      clock: systemClock,
      rng: systemRng,
      newId,
      version: __APP_VERSION__,
      builtAt: __BUILD_TIME__,
      update,
    };
  } catch (error) {
    render(
      <div class="page">
        <p class="notice bad">
          這個瀏覽器現在不能存資料，所以沒辦法使用。如果開著無痕模式，請關掉再試。
          <br />
          <span class="small">{error instanceof Error ? error.message : String(error)}</span>
        </p>
      </div>,
      root,
    );
    return;
  }

  // 請瀏覽器不要在空間不夠時清掉這裡的資料。不保證會答應。
  void navigator.storage?.persist?.().catch(() => undefined);

  render(
    <AppContext.Provider value={services}>
      <App />
    </AppContext.Provider>,
    root,
  );
}

const root = document.getElementById('app');
if (root) void boot(root);
