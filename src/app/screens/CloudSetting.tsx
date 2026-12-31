import { useRef, useState } from 'preact/hooks';
import { guessRepo, newTokenUrl } from '../../cloud/github';
import { CloudError, type CloudProblem } from '../../cloud/types';
import { toDay } from '../../core/day';
import { langName } from '../../packs/registry';
import { useApp } from '../context';
import { useCloudStatus } from '../hooks';
import { needsSignIn, type CloudPackInfo, type CloudStatus, type SyncProblem } from '../services/cloud';

// 設定頁的「不公開的教材」：登入、現在的狀態、現在更新、登出（docs/ARCHITECTURE.md 第 18 節）。
//
// 登入的入口只在這裡。首頁只有在登入失效時多一行小字，連到這一頁。
// 鑰匙只交給 services/cloud.ts，這個畫面不把它留在自己的狀態裡，也不顯示出來。

function when(iso: string | undefined): string {
  if (iso === undefined) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${toDay(date)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function packLine(pack: CloudPackInfo): string {
  const parts = [`${pack.sentences} 句`, `${pack.texts} 篇`];
  if (pack.words > 0) parts.push(`${pack.words} 個字`);
  return `${langName(pack.lang)} ${parts.join('、')}`;
}

/** 登入沒成功時，除了原因再多說一句怎麼辦。 */
const SIGN_IN_HINT: Partial<Record<CloudProblem, string>> = {
  auth: 'GitHub 的鑰匙是 github_pat_ 開頭的一長串英文和數字，按 Generate token 之後才會出現。回去複製整串再貼一次。',
  missing: '確認教材庫寫成「帳號/名字」，而且開鑰匙的時候有選到它。',
  forbidden: '開鑰匙的時候，Repository permissions 的 Contents 要選 Read-only。',
  network: '這台裝置上原本有的內容照樣可以用，等一下再試。',
};

/** 上次更新遇到的狀況，寫給使用者看的。都不擋任何畫面。 */
const PROBLEM_NOTE: Record<SyncProblem, string> = {
  auth: '這把鑰匙失效了（被刪掉，或到期了）。開一把新的，在下面重新登入就好。這台裝置上原本的教材還在，照樣可以用。',
  forbidden: '這把鑰匙的權限不夠讀內容。開一把新的（Contents 選 Read-only），在下面重新登入。這台裝置上原本的教材照樣可以用。',
  missing: '找不到這個教材庫，或這把鑰匙讀不到它了。確認之後在下面重新登入。這台裝置上原本的教材照樣可以用。',
  network: '剛剛連不上雲端，用的是這台裝置上的那一份。下次打開會再試。',
  content: '雲端的教材格式有問題，這次沒有套用，用的還是上一份。',
  version: '雲端的教材比這個版本的程式新。程式更新之後會再試，現在用的還是上一份。',
};

function SignInForm({ repo, onDone }: { repo: string | undefined; onDone(): void }) {
  const { cloud } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; hint: string | undefined }>();
  // 在 GitHub Pages 上從站自己的網址猜教材庫的名字；公開的程式裡不寫任何人的帳號。
  const suggested = repo ?? guessRepo(window.location.hostname, import.meta.env.BASE_URL) ?? '';

  const onSubmit = (event: Event) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    // 送出的當下才讀欄位：密碼管理員自動填的值不一定會觸發輸入事件。
    const field = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | null)?.value ?? '';
    setBusy(true);
    setError(undefined);
    cloud
      .signIn({ repo: field('username'), token: field('password') })
      .then(() => {
        form.reset();
        onDone();
      })
      .catch((cause: unknown) => {
        if (cause instanceof CloudError) setError({ message: cause.message, hint: SIGN_IN_HINT[cause.kind] });
        else setError({ message: cause instanceof Error ? cause.message : String(cause), hint: undefined });
      })
      .finally(() => setBusy(false));
  };

  return (
    <form class="stack" onSubmit={onSubmit} aria-label="登入">
      <label class="stack">
        <span class="small muted">教材庫（帳號/名字）</span>
        <input
          class="field"
          type="text"
          name="username"
          autocomplete="username"
          autocapitalize="off"
          autocorrect="off"
          spellcheck={false}
          placeholder="帳號/名字"
          defaultValue={suggested}
        />
      </label>
      <label class="stack">
        <span class="small muted">鑰匙</span>
        <input class="field" type="password" name="password" autocomplete="current-password" placeholder="貼上鑰匙" />
      </label>
      <div class="row">
        <button type="submit" class="btn" disabled={busy}>
          {busy ? '登入中…' : '登入'}
        </button>
      </div>
      {error !== undefined && (
        <p class="notice bad" role="alert">
          沒有登入：{error.message}
          {error.hint !== undefined && (
            <>
              <br />
              <span class="small">{error.hint}</span>
            </>
          )}
        </p>
      )}
      <p class="small muted">
        鑰匙要到 GitHub 開：
        <a href={newTokenUrl()} target="_blank" rel="noopener noreferrer">
          開一把新的鑰匙
        </a>
        。表單上 Repository access 選「Only select repositories」，只選放教材的那一個；權限已經填好（Contents：Read-only）。鑰匙只顯示一次，存進平常放密碼的地方。它只存在這台裝置上，只會送給 GitHub。
      </p>
    </form>
  );
}

function SignedIn({ status, onSignedIn }: { status: CloudStatus; onSignedIn(): void }) {
  const { cloud } = useApp();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const relogin = needsSignIn(status);

  const refresh = () => {
    setBusy(true);
    setNote('更新中…');
    const before = JSON.stringify(status.packs);
    void cloud
      .refresh({ force: true })
      .then((next) => {
        if (next.problem !== undefined) setNote(undefined);
        else setNote(JSON.stringify(next.packs) === before ? '已經是最新的。' : '抓到新的了。');
      })
      .finally(() => setBusy(false));
  };

  const signOut = () => {
    setBusy(true);
    void cloud.signOut().finally(() => setBusy(false));
  };

  return (
    <div class="stack">
      <p>
        已登入：<span class="repo-name">{status.repo}</span>
      </p>
      <p class="small" role="status">
        {status.packs.length > 0 ? `這台裝置上有：${status.packs.map(packLine).join('；')}。` : '這台裝置上還沒有不公開的教材。'}
        {status.checkedAt !== undefined && (
          <>
            <br />
            上次更新 {when(status.checkedAt)}
          </>
        )}
      </p>
      {status.problem !== undefined && <p class={relogin ? 'notice bad' : 'notice'}>{PROBLEM_NOTE[status.problem]}</p>}
      {relogin && (
        <SignInForm
          repo={status.repo}
          onDone={() => {
            setNote(undefined);
            onSignedIn();
          }}
        />
      )}

      {!confirming ? (
        <div class="row">
          <button type="button" class="btn" disabled={busy} onClick={refresh}>
            現在更新
          </button>
          <button type="button" class="btn" disabled={busy} onClick={() => setConfirming(true)}>
            登出…
          </button>
          <span class="small muted" role="status">
            {note}
          </span>
        </div>
      ) : (
        <div class="stack notice">
          <p class="small">
            登出會把這台裝置上的不公開教材一起刪掉。練習的進度和作答紀錄不會動，之後再登入就接得回來。確定嗎？
          </p>
          <div class="row">
            <button type="button" class="btn" disabled={busy} onClick={signOut}>
              確定登出
            </button>
            <button type="button" class="btn" onClick={() => setConfirming(false)}>
              先不要
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function CloudSetting() {
  const status = useCloudStatus();
  // 登入成功後表單會不見。把焦點移到這張卡的標題，不然用鍵盤或讀螢幕的軟體會掉回頁面最上面。
  const title = useRef<HTMLHeadingElement>(null);
  const focusTitle = () => title.current?.focus({ preventScroll: true });
  return (
    <section class="card stack" aria-label="不公開的教材">
      <h2 class="card-title" ref={title} tabIndex={-1}>
        不公開的教材
      </h2>
      <p class="muted small">
        課本和課堂的教材放在要登入才讀得到的地方。在這台裝置登入一次，之後打開站就會自己更新；離線時用上次抓到的那一份。沒登入也照樣可以用公開的內容。
      </p>
      {status === undefined ? (
        <p class="small muted">讀取中…</p>
      ) : status.signedIn ? (
        <SignedIn status={status} onSignedIn={focusTitle} />
      ) : (
        <SignInForm repo={undefined} onDone={focusTitle} />
      )}
    </section>
  );
}
