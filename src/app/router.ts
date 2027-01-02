import { useEffect, useState } from 'preact/hooks';

// hash 路由。GitHub Pages 沒有 SPA fallback，用 hash 的話 deep link 不會 404。
//   #/                        首頁
//   #/de                      德文首頁：今天可以做的三步、計畫到哪裡、自己挑著練
//   #/de/round?src=due        今天的複習
//   #/de/round?src=due&path=1 今天的路的第一步（結算頁接第二步）；多帶 back=lang 是從語言首頁開始的，做完回語言首頁
//   #/de/today                今天的路的第二、三步：聽讀今天這一篇、說一句；back=lang 同上
//   #/de/texts                文章清單
//   #/de/text/tx016?mode=listen   一篇文章（read、listen、retell、speak）；back=plan 是從計畫頁打開的
//   #/de/sentences?source=own 句子庫
//   #/de/grammar?family=語序  文法卡
//   #/de/errors               錯誤模式
//   #/de/plan                 計畫：文章和複習做到哪；原本的週計畫收在最下面
//   #/settings                設定

export interface Route {
  /** 路徑的各段，已解碼。首頁是空陣列。 */
  path: string[];
  query: Record<string, string>;
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '');
  const [pathPart = '', queryPart = ''] = raw.split('?', 2);
  const path = pathPart
    .split('/')
    .filter(Boolean)
    .map((segment) => safeDecode(segment));
  const query: Record<string, string> = {};
  for (const pair of queryPart.split('&')) {
    if (!pair) continue;
    const [key = '', value = ''] = pair.split('=', 2);
    query[safeDecode(key)] = safeDecode(value.replace(/\+/g, ' '));
  }
  return { path, query };
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** 組出 href 用的 hash。逗號留著不編碼，網址比較好讀。 */
export function hashFor(path: readonly string[], query: Readonly<Record<string, string>> = {}): string {
  const pathPart = path.map((segment) => encodeURIComponent(segment)).join('/');
  const pairs = Object.entries(query).map(
    ([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value).replace(/%2C/g, ',')}`,
  );
  return `#/${pathPart}${pairs.length > 0 ? `?${pairs.join('&')}` : ''}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(hash: string): void {
  window.location.hash = hash;
}
