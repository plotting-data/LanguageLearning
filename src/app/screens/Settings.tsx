import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import { toDay } from '../../core/day';
import { countData, type DataCounts, type ExportFile, type ImportMode, type ImportReport } from '../../core/transfer';
import { SPEECH_RATES, type LangId, type Settings as SettingsData, type ThemeChoice } from '../../core/types';
import { AVAILABLE_LANGS, LANGS, hasLangPack, loadLangPack, sitePageOf } from '../../packs/registry';
import type { LangPack } from '../../packs/types';
import { useApp } from '../context';
import { useLoad, useSettings } from '../hooks';
import { hashFor } from '../router';
import { chooseVoice, ensureDefaultVoice, otherVoicesInUse, speakOptions, voiceInUse } from '../services/speech';
import { isRoboticVoice, voiceGrade } from '../../speech/tts';
import { safeOldPage } from '../services/today';
import { buildExport, downloadText, readImport, shareText } from '../services/transfer';
import { CloudSetting } from './CloudSetting';

// 設定：首頁（那一句、舊頁面的網址）、不公開的教材（登入）、語音、外觀、匯出匯入、版本。

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const COUNT_LABELS: [keyof DataCounts, string][] = [
  ['itemStates', '題目狀態'],
  ['attempts', '作答紀錄'],
  ['rounds', '回合'],
  ['flags', '有疑問'],
  ['packStates', '週計畫等'],
  ['touches', '今天碰過'],
];

function CountList({ counts }: { counts: DataCounts }) {
  return (
    <p class="small">
      {COUNT_LABELS.map(([key, label]) => `${label} ${counts[key]}`).join(' · ')}
    </p>
  );
}

/**
 * 首頁用的兩樣東西：
 * - 自己寫的那一句（每天＿＿之後做三步）。事先講好什麼時候做，顯示在「開始」下面。
 * - 還沒有語言包的語言，舊頁面的網址。只存在這台裝置上（和匯出檔裡），不進公開的 repo。
 *   站裡已經有一頁可以開的語言（日文的行前八天，docs/ARCHITECTURE.md 第 19 節）沒有這一格：
 *   首頁開的是站內那一頁，貼了也用不到。之前存的網址不動，那一行說明裡留一個連結開得到。
 * 打完離開那一格（或按 Enter）才存。
 */
function HomeSetting({ settings, patch }: { settings: SettingsData; patch(change: Partial<SettingsData>): void }) {
  // 打了但不合格、所以沒有存的網址。留在格子裡讓使用者改，不要一按就清掉。
  const [rejected, setRejected] = useState<Partial<Record<LangId, string>>>({});
  const others = LANGS.filter((l) => !hasLangPack(l.id));
  const pasted = others.filter((l) => sitePageOf(l.id) === undefined);
  const inSite = others.filter((l) => sitePageOf(l.id) !== undefined);

  const saveOldPage = (lang: LangId, raw: string) => {
    const value = raw.trim();
    const { [lang]: _old, ...rest } = settings.oldPages;
    const { [lang]: _bad, ...stillRejected } = rejected;
    if (value === '') {
      setRejected(stillRejected);
      patch({ oldPages: rest });
      return;
    }
    const url = safeOldPage(value);
    if (url === undefined) {
      setRejected({ ...stillRejected, [lang]: raw });
      return;
    }
    setRejected(stillRejected);
    patch({ oldPages: { ...rest, [lang]: url } });
  };

  return (
    <section class="card stack" aria-label="首頁">
      <h2 class="card-title">首頁</h2>
      <label class="stack">
        <span class="small muted">每天什麼時候做？自己寫一句，會顯示在「開始」下面。</span>
        <input
          class="field"
          type="text"
          name="anchor"
          maxLength={60}
          autocomplete="off"
          placeholder="例：早上咖啡之後做三步"
          value={settings.anchor}
          onChange={(event) => patch({ anchor: event.currentTarget.value.trim() })}
        />
      </label>
      {others.length > 0 && (
        <div class="stack">
          {pasted.length > 0 && (
            <span class="small muted">
              還在舊頁面練的語言：貼上舊頁面的網址，首頁就能直接開。網址只存在這台裝置上。
            </span>
          )}
          {pasted.map((l) => (
            <div key={l.id} class="stack">
              <label class="stack">
                <span>{l.name}的舊頁面</span>
                <input
                  class="field"
                  type="url"
                  inputMode="url"
                  name={`old-${l.id}`}
                  autocomplete="off"
                  autocapitalize="off"
                  placeholder="https://…"
                  value={rejected[l.id] ?? settings.oldPages[l.id] ?? ''}
                  aria-invalid={rejected[l.id] !== undefined}
                  aria-describedby={rejected[l.id] !== undefined ? `old-${l.id}-error` : undefined}
                  onChange={(event) => saveOldPage(l.id, event.currentTarget.value)}
                />
              </label>
              {/* 錯誤訊息放在 label 外面，不然它會變成這一格名字的一部分。 */}
              {rejected[l.id] !== undefined && (
                <p id={`old-${l.id}-error`} class="notice bad">
                  網址要以 https:// 開頭，中間不能有空白。這一格沒有存。
                </p>
              )}
            </div>
          ))}
          {inSite.map((l) => {
            const saved = safeOldPage(settings.oldPages[l.id]);
            return (
              <p key={l.id} class="small muted">
                {l.name}不用貼：首頁直接開站裡的「{sitePageOf(l.id)?.label}」。
                {saved !== undefined && (
                  <>
                    之前貼的網址還留著，從這裡開：
                    <a href={saved} target="_blank" rel="noopener noreferrer">
                      {l.name}的舊頁面
                    </a>
                  </>
                )}
              </p>
            );
          })}
        </div>
      )}
    </section>
  );
}

/**
 * 手機上下載聲音的地方。名字照蘋果的繁體中文使用手冊寫（2027-01-01 查的）：
 * 新的系統叫「閱讀與朗讀」，iOS 18 以前叫「語音內容」。站沒辦法替使用者下載。
 */
const VOICE_SETTINGS_PATH = '手機的「設定」>「輔助使用」>「閱讀與朗讀」（舊一點的系統叫「語音內容」）>「聲音」';

function VoiceSetting({ lang, pack, settings }: { lang: LangId; pack: LangPack; settings: SettingsData }) {
  const { storage, tts } = useApp();
  const [, refresh] = useReducer((n: number, _action: number) => n + 1, 0);
  const [note, setNote] = useState<string>();

  // voice 清單是非同步來的：來了就重畫，並且再替這個語言決定一次預設的聲音。
  useEffect(() => {
    const onVoices = () => {
      refresh(0);
      void ensureDefaultVoice(storage, tts, lang, pack.speech).catch(() => undefined);
    };
    onVoices();
    return tts.onVoices(onVoices);
  }, [storage, tts, lang, pack]);

  // 機械聲排到後面，名字後面標出來；其他的照裝置給的順序。
  const listed = tts.voices(pack.speech.locale);
  const voices = [...listed.filter((v) => !isRoboticVoice(v)), ...listed.filter((v) => isRoboticVoice(v))];
  // 現在會用哪一個念：存著的那個在這台裝置上就是它；還沒存、或存的那個現在不在清單上，就是站挑的那一個。
  // 選單顯示的是這一個，所以看到的永遠是按試聽會聽到的。
  const inUse = voiceInUse(listed, settings.voices[lang], pack.speech);
  const hasHuman = voices.some((v) => !isRoboticVoice(v));
  // 對話裡每個人一個聲音的語言（語言包有列 speech.cast；現在是英文）：上面選的是使用者當的那個人，
  // 其他人的聲音是站從別的人聲裡挑的。這裡只寫出來是哪幾個，不另外給選單。
  const others = pack.speech.cast !== undefined && hasHuman ? otherVoicesInUse(listed, settings.voices[lang], pack.speech) : undefined;

  if (!tts.supported) return <p class="notice">這個瀏覽器不支援語音。</p>;
  if (voices.length === 0) {
    return (
      <p class="notice">
        {tts.voicesLoaded()
          ? `這台裝置沒有${pack.name}語音。到${VOICE_SETTINGS_PATH}下載${pack.name}的聲音之後，再回來選。`
          : '正在讀取這台裝置的語音…'}
      </p>
    );
  }

  return (
    <div class="stack">
      <label class="stack">
        <span class="small muted">{pack.name}的聲音</span>
        <select
          class="select"
          value={inUse?.uri ?? ''}
          onChange={(event) => {
            // 自己選的：記下來，站之後不會換掉它。
            void chooseVoice(storage, lang, event.currentTarget.value).catch(() => setNote('沒有存成功，再選一次。'));
          }}
        >
          {voices.map((voice) => (
            <option key={voice.uri} value={voice.uri}>
              {voice.name}（{voice.lang}）{isRoboticVoice(voice) ? '（機械聲）' : ''}
            </option>
          ))}
        </select>
      </label>
      {/* 現在用的是機械聲：說明怎麼換成人聲。站沒辦法替使用者下載聲音。 */}
      {inUse !== undefined && isRoboticVoice(inUse) && (
        <p class="notice">
          {hasHuman
            ? '現在選的是機械聲。清單裡沒有標「機械聲」的是人聲，換一個再按試聽。'
            : `這台裝置上${pack.name}只有機械聲。要聽到人聲，先到${VOICE_SETTINGS_PATH}下載${pack.name}的聲音，再回來選。`}
        </p>
      )}
      {others !== undefined && (
        <p class="small muted">
          {others.length > 0
            ? `對話裡其他人的聲音：${others.map((v) => v.name).join('、')}。`
            : `這台裝置上${pack.name}只有一個人聲，所以對話裡每個人都是同一個聲音。到${VOICE_SETTINGS_PATH}再下載一個${pack.name}的聲音，對方就會換成另一個。`}
        </p>
      )}
      <div class="row">
        <button
          type="button"
          class="btn"
          onClick={() => {
            const result = tts.speakNow(pack.speech.sample, speakOptions(settings, lang, pack.speech));
            setNote(result === 'spoken' ? undefined : '這個聲音現在念不出來。');
          }}
        >
          🔊 試聽
        </button>
        {note && <span class="small muted">{note}</span>}
      </div>
    </div>
  );
}

/**
 * 有語言現在用的是裝置內建的一般版本時，語音那一塊多一行收著的說明：怎麼下載品質比較高的版本。
 * 每個語言的路徑都一樣，所以只寫一次，寫明是哪幾個語言；平常收著，設定頁不會多一大段字。
 */
function VoiceQualityTip({ packs, settings }: { packs: readonly LangPack[]; settings: SettingsData }) {
  const { tts } = useApp();
  const [, refresh] = useReducer((n: number, _action: number) => n + 1, 0);
  useEffect(() => tts.onVoices(() => refresh(0)), [tts]);

  const basic = packs.filter((pack) => {
    const inUse = voiceInUse(tts.voices(pack.speech.locale), settings.voices[pack.id], pack.speech);
    return inUse !== undefined && !isRoboticVoice(inUse) && voiceGrade(inUse) >= 2;
  });
  if (basic.length === 0) return null;
  return (
    <details class="tip">
      <summary>想要更自然的聲音？</summary>
      <p class="small muted">
        {basic.map((pack) => pack.name).join('、')}現在用的是手機內建的一般版本。到{VOICE_SETTINGS_PATH}，可以下載品質比較高的版本；下載好之後回到這裡，清單裡就會有。
      </p>
    </details>
  );
}

type ImportStage =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; file: ExportFile; filename: string }
  | { kind: 'confirm-replace'; file: ExportFile; filename: string }
  | { kind: 'working' }
  | { kind: 'done'; report: ImportReport };

function Transfer() {
  const { storage, clock, version } = useApp();
  const [exportNote, setExportNote] = useState<string>();
  const [stage, setStage] = useState<ImportStage>({ kind: 'idle' });
  const fileRef = useRef<HTMLInputElement>(null);

  const doExport = async (how: 'download' | 'share') => {
    try {
      const out = await buildExport(storage, clock, version);
      if (how === 'share' && (await shareText(out.filename, out.text))) {
        setExportNote(`已交給分享面板：${out.filename}`);
        return;
      }
      downloadText(out.filename, out.text);
      setExportNote(`已匯出 ${out.filename}`);
    } catch (error) {
      setExportNote(`匯出失敗：${messageOf(error)}`);
    }
  };

  const onPick = async (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const picked = input.files?.[0];
    input.value = '';
    if (!picked) return;
    setStage({ kind: 'reading' });
    try {
      const parsed = await readImport(await picked.text());
      setStage(parsed.ok ? { kind: 'ready', file: parsed.file, filename: picked.name } : { kind: 'error', message: parsed.message });
    } catch (error) {
      setStage({ kind: 'error', message: `讀不了這個檔：${messageOf(error)}` });
    }
  };

  const doImport = async (file: ExportFile, mode: ImportMode) => {
    setStage({ kind: 'working' });
    try {
      setStage({ kind: 'done', report: await storage.importAll(file, mode) });
    } catch (error) {
      setStage({ kind: 'error', message: `匯入失敗，原本的資料沒有動：${messageOf(error)}` });
    }
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <section class="card stack" aria-label="資料">
      <h2 class="card-title">資料</h2>
      <p class="muted small">
        所有進度都只存在這台裝置的這個瀏覽器裡。換裝置、或想留一份備份時，用匯出和匯入。匯出檔裡沒有登入用的鑰匙，也沒有整份不公開的教材；練過的句子會留在作答紀錄裡。
      </p>

      <div class="row">
        <button type="button" class="btn" onClick={() => void doExport('download')}>
          匯出
        </button>
        {canShare && (
          <button type="button" class="btn" onClick={() => void doExport('share')}>
            匯出並分享
          </button>
        )}
        <button type="button" class="btn" onClick={() => fileRef.current?.click()}>
          匯入…
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void onPick(e)} />
      </div>
      {exportNote && <p class="small muted">{exportNote}</p>}

      {stage.kind === 'reading' && <p class="small muted">讀取中…</p>}
      {stage.kind === 'working' && <p class="small muted">匯入中…</p>}
      {stage.kind === 'error' && <p class="notice bad">{stage.message}</p>}

      {(stage.kind === 'ready' || stage.kind === 'confirm-replace') && (
        <div class="stack notice">
          <p>
            <strong>{stage.filename}</strong>
          </p>
          <p class="small">
            匯出時間 {stage.file.exportedAt.slice(0, 16).replace('T', ' ')} · 格式版本 {stage.file.version}
          </p>
          <CountList counts={countData(stage.file.data)} />
          {stage.kind === 'ready' ? (
            <>
              <p class="small">
                合併：兩邊的資料都留，同一題取比較新的，設定保留這台裝置的。
                <br />
                覆蓋：先清掉這台裝置上的資料，再放進這個檔的內容。
              </p>
              <div class="row">
                <button type="button" class="btn pri" onClick={() => void doImport(stage.file, 'merge')}>
                  合併
                </button>
                <button type="button" class="btn" onClick={() => setStage({ ...stage, kind: 'confirm-replace' })}>
                  覆蓋…
                </button>
                <button type="button" class="btn" onClick={() => setStage({ kind: 'idle' })}>
                  取消
                </button>
              </div>
            </>
          ) : (
            <>
              <p class="small">
                <strong>覆蓋會清掉這台裝置上現有的全部進度與設定，而且不能復原。</strong>確定嗎？
              </p>
              <div class="row">
                <button type="button" class="btn pri" onClick={() => void doImport(stage.file, 'replace')}>
                  確定覆蓋
                </button>
                <button type="button" class="btn" onClick={() => setStage({ ...stage, kind: 'ready' })}>
                  先不要
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {stage.kind === 'done' && (
        <div class="stack notice good">
          <p>{stage.report.mode === 'merge' ? '合併完成。' : '覆蓋完成。'}現在這台裝置上有：</p>
          <CountList counts={stage.report.result} />
        </div>
      )}
    </section>
  );
}

const THEME_LABELS: [ThemeChoice, string][] = [
  ['auto', '跟系統'],
  ['light', '淺色'],
  ['dark', '深色'],
];

export function Settings() {
  const { version, builtAt, update } = useApp();
  const [settings, patch] = useSettings();
  // 建置時間用這台裝置的時區顯示。
  const built = new Date(builtAt);
  const builtLabel = Number.isNaN(built.getTime())
    ? ''
    : `${toDay(built)} ${String(built.getHours()).padStart(2, '0')}:${String(built.getMinutes()).padStart(2, '0')}`;
  const packs = useLoad(() => Promise.all(AVAILABLE_LANGS.map((l) => loadLangPack(l.id))), []);
  const [updateNote, setUpdateNote] = useState<string>();

  const checkUpdate = async () => {
    setUpdateNote('檢查中…');
    const result = await update.check();
    setUpdateNote(
      result === 'updated'
        ? '有新版，正在更新。'
        : result === 'none'
          ? '已經是最新版。'
          : '現在沒辦法檢查更新（開發模式，或瀏覽器不支援離線功能）。',
    );
  };

  return (
    <div class="page">
      <header class="topbar">
        <a class="back" href={hashFor([])}>
          ‹ 首頁
        </a>
        <h1 class="title">設定</h1>
      </header>
      <main class="stack">
        {!settings ? (
          <p class="empty">載入中…</p>
        ) : (
          <>
            <HomeSetting settings={settings} patch={patch} />

            <CloudSetting />

            <section class="card stack" aria-label="語音">
              <h2 class="card-title">語音</h2>
              {packs.status === 'ready' &&
                packs.value.map((pack) => <VoiceSetting key={pack.id} lang={pack.id} pack={pack} settings={settings} />)}
              {packs.status === 'ready' && <VoiceQualityTip packs={packs.value} settings={settings} />}
              <div class="stack">
                <span class="small muted">語速</span>
                <div class="seg" role="group" aria-label="語速">
                  {SPEECH_RATES.map((rate) => (
                    <button key={rate} type="button" aria-pressed={settings.rate === rate} onClick={() => patch({ rate })}>
                      {rate}
                    </button>
                  ))}
                </div>
              </div>
              <label class="switch">
                <input
                  type="checkbox"
                  checked={settings.speakAnswer}
                  onChange={(event) => patch({ speakAnswer: event.currentTarget.checked })}
                />
                <span>答完念一次正解</span>
              </label>
            </section>

            <section class="card stack" aria-label="外觀">
              <h2 class="card-title">外觀</h2>
              <div class="seg" role="group" aria-label="深色或淺色">
                {THEME_LABELS.map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={settings.theme === value} onClick={() => patch({ theme: value })}>
                    {label}
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        <Transfer />

        <section class="card stack" aria-label="版本">
          <h2 class="card-title">版本</h2>
          <p class="small muted">
            {version}
            {builtLabel && ` · ${builtLabel} 建置`}
          </p>
          <div class="row">
            <button type="button" class="btn" onClick={() => void checkUpdate()}>
              檢查更新
            </button>
            {updateNote && <span class="small muted">{updateNote}</span>}
          </div>
        </section>
      </main>
    </div>
  );
}
