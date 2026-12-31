import { checkAccess, fetchPack, looksLikeKey, parseRepo } from '../../cloud/github';
import { CloudError, type CloudFetch, type CloudProblem, type CloudSession, type PackFetch } from '../../cloud/types';
import { countPrivate } from '../../content/private';
import type { PrivatePack, PrivatePackParse } from '../../content/schema/private';
import { PRIVATE_PACK_FORMAT, PRIVATE_PACK_VERSION } from '../../content/version';
import type { Clock } from '../../core/day';
import type { LangId } from '../../core/types';
import type { StorageAdapter } from '../../storage/adapter';

// 不公開的教材：登入、登出、在背景問雲端有沒有新的（docs/ARCHITECTURE.md 第 18 節）。
//
// 這個檔把三樣東西接起來：和雲端講話的那一層（src/cloud/）、這台裝置的儲存、內容的形狀。
// 畫面不直接問雲端：它讀的永遠是這台裝置上次抓到的那一份（stored()），所以雲端變慢、
// 連不上、鑰匙失效，都不會擋住任何畫面。
//
// 這台裝置上存三樣東西，都走 StorageAdapter 的 getLocal／setLocal（不進匯出檔，匯入也不動）：
//   cloud.session      登入用的東西（教材庫的名字、鑰匙）
//   cloud.pack.<lang>  每個語言上次抓到的那一包，加上它的版本記號
//   cloud.state        上次更新的結果

const SESSION_KEY = 'cloud.session';
const STATE_KEY = 'cloud.state';
const packKey = (lang: LangId) => `cloud.pack.${lang}`;

/** version：雲端的那一包格式比這個版本的程式新。 */
export type SyncProblem = CloudProblem | 'version';

/** 要使用者自己處理（重新登入）才會好的狀況。遇到之後站不再自己去試，免得一直拿失效的鑰匙去問。 */
const NEEDS_USER: readonly SyncProblem[] = ['auth', 'forbidden', 'missing'];

export function needsSignIn(status: CloudStatus): boolean {
  return status.signedIn && status.problem !== undefined && NEEDS_USER.includes(status.problem);
}

export interface CloudPackInfo {
  lang: LangId;
  sentences: number;
  texts: number;
  words: number;
  /** 這一包是什麼時候抓下來的（ISO）。 */
  fetchedAt: string;
}

export interface CloudStatus {
  signedIn: boolean;
  /** 教材庫的名字。沒登入就沒有。 */
  repo: string | undefined;
  /** 這台裝置上現在有的不公開教材。 */
  packs: CloudPackInfo[];
  /** 上次問到雲端是什麼時候（ISO）。連不上的那幾次不算。 */
  checkedAt: string | undefined;
  /** 上次更新遇到的狀況。沒有就是順利。 */
  problem: SyncProblem | undefined;
}

/** 這台裝置上的一包，加上它的記號：記號變了才表示內容換過。 */
export interface StoredPrivate {
  stamp: string;
  pack: PrivatePack;
}

export interface CloudService {
  status(): Promise<CloudStatus>;
  /**
   * 登入：先確認這把鑰匙讀得到教材庫，讀得到才存下來，接著抓第一次。
   * 讀不到就丟 CloudError，什麼都不存。
   */
  signIn(input: { repo: string; token: string }): Promise<CloudStatus>;
  /** 登出：刪掉鑰匙和這台裝置上的不公開教材。練習的進度不動。 */
  signOut(): Promise<void>;
  /**
   * 問雲端有沒有新的。不會丟錯，結果看回傳的狀態。
   * 遇過要重新登入才會好的狀況之後，要 force 才會再去問（設定頁的按鈕）。
   */
  refresh(options?: { force?: boolean }): Promise<CloudStatus>;
  /** 這台裝置上這個語言的那一包。只讀儲存，不問雲端。 */
  stored(lang: LangId): Promise<StoredPrivate | undefined>;
  /** 狀態變了（登入、登出、更新完）就通知。回傳取消訂閱的函式。 */
  subscribe(listener: () => void): () => void;
}

interface StoredPack {
  etag: string | undefined;
  fetchedAt: string;
  pack: PrivatePack;
}

interface StoredState {
  checkedAt?: string;
  problem?: SyncProblem;
}

/** 問了一輪雲端的結果，還沒寫進這台裝置。 */
interface Asked {
  now: string;
  /** 至少有一個語言問到了。 */
  reached: boolean;
  problem?: SyncProblem;
  /** 問到一半停下來的原因（鑰匙不對、讀不到、連不上）。 */
  error?: CloudError;
  /** next 是 undefined：那個語言的檔拿掉了。 */
  changes: { lang: LangId; next: StoredPack | undefined }[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export interface CloudDeps {
  storage: StorageAdapter;
  fetch: CloudFetch;
  clock: Clock;
  /** 有語言包的語言：只問這幾個。 */
  langs: readonly LangId[];
  /** 驗抓下來的那一包。預設是用到才載入 zod 的 schema；測試可以換掉。 */
  validate?: (raw: unknown) => Promise<PrivatePackParse>;
}

export function createCloudService(deps: CloudDeps): CloudService {
  const { storage, fetch: fetchImpl, clock, langs } = deps;
  const validate = deps.validate ?? (async (raw: unknown) => (await import('../../content/schema/private')).parsePrivatePack(raw));
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };

  // 寫進這台裝置的動作一件一件排著做。問雲端的那一段不排隊：有一個請求卡住的時候，登出也不用等它。
  let tail: Promise<unknown> = Promise.resolve();
  const write = <T>(work: () => Promise<T>): Promise<T> => {
    const next = tail.then(work, work);
    tail = next.catch(() => undefined);
    return next;
  };
  /**
   * 登入、登出一次就加一。問雲端之前記下是第幾次，問完要寫的時候如果已經變了，那個結果就作廢：
   * 不然登出之後，還在路上的更新會把教材又寫回這台裝置。
   */
  let epoch = 0;
  /**
   * 現在登入的還是不是當初拿去問的那一把。光看 epoch 不夠：更新可能在登入、登出「之後」才開始，
   * 但讀到的還是舊的那一把；另一個分頁登出或換鑰匙，這裡的 epoch 也不會變。
   * 沒有這一條，舊鑰匙的「失效」會蓋掉剛登入成功的新鑰匙。
   */
  const stillCurrent = async (asked: CloudSession): Promise<boolean> => {
    const now = await readSession();
    return now !== undefined && now.repo === asked.repo && now.token === asked.token;
  };

  const readSession = async (): Promise<CloudSession | undefined> => {
    const raw = await storage.getLocal(SESSION_KEY);
    if (!isObject(raw) || typeof raw.repo !== 'string' || typeof raw.token !== 'string') return undefined;
    return { repo: raw.repo, token: raw.token };
  };

  const readState = async (): Promise<StoredState> => {
    const raw = await storage.getLocal(STATE_KEY);
    if (!isObject(raw)) return {};
    const state: StoredState = {};
    if (typeof raw.checkedAt === 'string') state.checkedAt = raw.checkedAt;
    if (typeof raw.problem === 'string') state.problem = raw.problem as SyncProblem;
    return state;
  };

  /** 存著的那一包。形狀不是這個版本認得的（之後格式改版）就當作沒有，下一次會重抓。 */
  const readPack = async (lang: LangId): Promise<StoredPack | undefined> => {
    const raw = await storage.getLocal(packKey(lang));
    if (!isObject(raw) || typeof raw.fetchedAt !== 'string' || !isObject(raw.pack)) return undefined;
    const pack = raw.pack;
    if (pack.format !== PRIVATE_PACK_FORMAT || pack.version !== PRIVATE_PACK_VERSION || pack.lang !== lang || !isObject(pack.items)) {
      return undefined;
    }
    return { etag: typeof raw.etag === 'string' ? raw.etag : undefined, fetchedAt: raw.fetchedAt, pack: pack as unknown as PrivatePack };
  };

  const clearPacks = async (): Promise<void> => {
    for (const lang of langs) {
      if ((await storage.getLocal(packKey(lang))) !== undefined) await storage.setLocal(packKey(lang), undefined);
    }
  };

  const statusNow = async (): Promise<CloudStatus> => {
    const session = await readSession();
    const state = await readState();
    const packs: CloudPackInfo[] = [];
    for (const lang of session ? langs : []) {
      const have = await readPack(lang);
      if (!have) continue;
      const count = countPrivate(have.pack);
      packs.push({ lang, sentences: count.sentence, texts: count.text, words: count.word, fetchedAt: have.fetchedAt });
    }
    return {
      signedIn: session !== undefined,
      repo: session?.repo,
      packs,
      checkedAt: session ? state.checkedAt : undefined,
      problem: session ? state.problem : undefined,
    };
  };

  /**
   * 每個語言問一次，把要改的收集起來，先不寫。
   * 抓不到、驗不過的不會列進 changes，所以原本那一份不會被動到。
   */
  const ask = async (session: CloudSession, keepEtag: boolean): Promise<Asked> => {
    const now = clock.now().toISOString();
    const asked: Asked = { now, reached: false, changes: [] };
    for (const lang of langs) {
      const have = keepEtag ? await readPack(lang) : undefined;
      let result: PackFetch;
      try {
        result = await fetchPack(fetchImpl, session, lang, have?.etag);
        // 沒有這個檔：可能是這個語言還沒有教材，也可能是整個教材庫讀不到了。問一次才分得出來。
        if (result.status === 'none') await checkAccess(fetchImpl, session);
      } catch (error) {
        asked.error = error instanceof CloudError ? error : new CloudError('network', '現在連不上雲端。');
        asked.problem = asked.error.kind;
        break;
      }
      asked.reached = true;
      if (result.status === 'same') continue;
      if (result.status === 'none') {
        // 教材庫讀得到，但這個語言的檔拿掉了：這台裝置上的也跟著拿掉。
        asked.changes.push({ lang, next: undefined });
        continue;
      }
      let parsed: PrivatePackParse;
      try {
        parsed = await validate(result.raw);
      } catch {
        // 驗證用的程式載不到（剛更新完就離線）：當成這次沒連上。
        asked.problem = 'network';
        continue;
      }
      if (!parsed.ok) {
        asked.problem = parsed.newer ? 'version' : 'content';
        continue;
      }
      if (parsed.pack.lang !== lang) {
        asked.problem = 'content';
        continue;
      }
      asked.changes.push({ lang, next: { etag: result.etag, fetchedAt: now, pack: parsed.pack } });
    }
    return asked;
  };

  /** 把問到的結果寫進這台裝置。 */
  const apply = async (asked: Asked): Promise<CloudStatus> => {
    for (const { lang, next } of asked.changes) {
      if (next === undefined && (await storage.getLocal(packKey(lang))) === undefined) continue;
      await storage.setLocal(packKey(lang), next);
    }
    const before = await readState();
    const state: StoredState = {};
    const checkedAt = asked.reached ? asked.now : before.checkedAt;
    if (checkedAt !== undefined) state.checkedAt = checkedAt;
    if (asked.problem !== undefined) state.problem = asked.problem;
    await storage.setLocal(STATE_KEY, state);
    return statusNow();
  };

  let refreshing: Promise<CloudStatus> | undefined;
  /** 正在問的時候又有人叫了 refresh()。 */
  let askAgain = false;

  return {
    status: statusNow,

    async signIn(input) {
      const repo = parseRepo(input.repo);
      const token = input.token.trim();
      if (repo === undefined) throw new CloudError('missing', '教材庫要寫成「帳號/名字」，例如 someone/site-private。');
      if (token === '') throw new CloudError('auth', '還沒有貼鑰匙。');
      if (!looksLikeKey(token)) throw new CloudError('auth', '貼上的不像一把鑰匙。');
      const mine = ++epoch;
      const session: CloudSession = { repo, token };
      // 同一個教材庫重新登入：帶著上次的版本記號問，沒變就不用重抓。換了一個就從頭抓。
      const sameRepo = (await readSession())?.repo === repo;
      // 先問，讀得到教材才存。開鑰匙時忘了選 repo、忘了給 Contents 的權限，都是在這裡擋下來，
      // 不會變成「已登入、但什麼都讀不到」。
      const asked = await ask(session, sameRepo);
      if (asked.error) throw asked.error;
      const status = await write(async () => {
        if (mine !== epoch) return statusNow();
        if (!sameRepo) await clearPacks();
        await storage.setLocal(SESSION_KEY, session);
        return apply(asked);
      });
      notify();
      return status;
    },

    async signOut() {
      epoch++;
      await write(async () => {
        await storage.setLocal(SESSION_KEY, undefined);
        await clearPacks();
        await storage.setLocal(STATE_KEY, undefined);
      });
      notify();
    },

    refresh(options) {
      if (refreshing) {
        askAgain = true;
        return refreshing;
      }
      askAgain = false;
      const once = async (): Promise<CloudStatus> => {
        const mine = epoch;
        const session = await readSession();
        if (!session) {
          // 沒有登入就不該留著教材。正常不會有；另一個分頁登出時剛好在更新，才可能留下。
          await write(async () => ((await readSession()) ? undefined : clearPacks()));
          return statusNow();
        }
        const state = await readState();
        if (options?.force !== true && state.problem !== undefined && NEEDS_USER.includes(state.problem)) return statusNow();
        const asked = await ask(session, true);
        const status = await write(async () => (mine === epoch && (await stillCurrent(session)) ? apply(asked) : statusNow()));
        notify();
        return status;
      };
      const work = (async () => {
        const status = await once();
        // 還在問的時候又被叫了一次（手機從背景回來）：那個請求多半在鎖螢幕時就斷了。
        // 所以它失敗的話再問一次，只多這一次。
        return askAgain && status.problem === 'network' ? once() : status;
      })().catch(() => statusNow());
      refreshing = work.finally(() => {
        refreshing = undefined;
      });
      return refreshing;
    },

    async stored(lang) {
      // 沒有登入就當作沒有：登出之後，不管什麼原因留下來的都不拿來用。
      if (!(await readSession())) return undefined;
      const have = await readPack(lang);
      return have ? { stamp: `${have.fetchedAt}|${have.etag ?? ''}`, pack: have.pack } : undefined;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
