import { useEffect } from 'preact/hooks';
import type { ThemeChoice } from '../core/types';
import { hasLangPack } from '../packs/registry';
import { useApp } from './context';
import { useForeground, useSettings } from './hooks';
import { hashFor, useRoute } from './router';
import { ErrorsScreen } from './screens/Errors';
import { GrammarScreen } from './screens/Grammar';
import { Home } from './screens/Home';
import { LangHome } from './screens/LangHome';
import { PlanScreen } from './screens/Plan';
import { RoundScreen } from './screens/Round';
import { SentencesScreen } from './screens/Sentences';
import { Settings } from './screens/Settings';
import { TextScreen, TextsScreen } from './screens/Texts';
import { TodayScreen } from './screens/Today';

const THEME_COLORS = { light: '#F3F4F6', dark: '#141821' } as const;

/** 套用深色或淺色。auto 是跟系統走。 */
export function applyTheme(theme: ThemeChoice): void {
  const root = document.documentElement;
  if (theme === 'auto') delete root.dataset.theme;
  else root.dataset.theme = theme;
  // 瀏覽器外框的顏色也要跟著：auto 時兩個 meta 各管一種，強制時兩個都設成同一色。
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = (meta.getAttribute('media') ?? '').includes('dark') ? 'dark' : 'light';
    meta.content = THEME_COLORS[theme === 'auto' ? own : theme];
  }
}

function NotFound() {
  return (
    <div class="page">
      <p class="empty">沒有這一頁。</p>
      <a class="btn" href={hashFor([])}>
        回首頁
      </a>
    </div>
  );
}

/**
 * 不公開的教材：打開站、回到前景時在背景問一次雲端有沒有新的。
 * 不等它：畫面讀的是這台裝置上次抓到的那一份。沒登入的話什麼都不會送出去。
 *
 * 獨立成一個不畫任何東西的元件：回到前景時只有它重算。放在 App 裡的話整個畫面都會重畫，
 * 設定頁打到一半、還沒存的字就被蓋掉了。
 */
function CloudRefresher() {
  const { cloud } = useApp();
  const foreground = useForeground();
  useEffect(() => {
    void cloud.refresh();
  }, [cloud, foreground]);
  return null;
}

export function App() {
  return (
    <>
      <CloudRefresher />
      <Screen />
    </>
  );
}

/** 依網址決定是哪個畫面。 */
function Screen() {
  const route = useRoute();
  const [settings] = useSettings();
  const theme = settings?.theme;

  useEffect(() => {
    if (theme) applyTheme(theme);
  }, [theme]);

  // 換頁時回到最上面。
  const pathKey = route.path.join('/');
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathKey]);

  const [first, second, ...rest] = route.path;
  if (first === undefined) return <Home />;
  if (first === 'settings' && second === undefined) return <Settings />;
  if (hasLangPack(first) && rest.length === 0) {
    if (second === undefined) return <LangHome lang={first} />;
    if (second === 'round') return <RoundScreen lang={first} query={route.query} />;
    // 今天的路的第二、三步：聽讀今天這一篇、說一句。
    if (second === 'today') return <TodayScreen lang={first} query={route.query} />;
    // 檢視：只看、只聽，不出題。
    if (second === 'texts') return <TextsScreen lang={first} />;
    if (second === 'sentences') return <SentencesScreen lang={first} query={route.query} />;
    if (second === 'grammar') return <GrammarScreen lang={first} query={route.query} />;
    if (second === 'errors') return <ErrorsScreen lang={first} query={route.query} />;
    if (second === 'plan') return <PlanScreen lang={first} />;
  }
  if (hasLangPack(first) && second === 'text' && rest.length === 1) {
    // key：換一篇文章時整個畫面重來。
    return <TextScreen key={rest[0]} lang={first} id={rest[0] as string} query={route.query} />;
  }
  return <NotFound />;
}
