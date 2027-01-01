import { safeOutUrl } from './textpath.logic';
import './views.css';

// 網路上的資源：一個語言值得看的網站、頻道，和每個單元配的影片，集中列在語言首頁的最下面。
//
// 都是別人做的、放在他們自己網站上的東西：這裡只有連結，開新分頁。
// 檢視不記錄點了沒有，也不分語言：要列什麼由 src/app/ 傳進來。
//
// 連結的字只有名字，但整列都按得到（views.css 的 .res-link::after 把連結鋪滿那一列）：
// 讀螢幕的人聽到的名字短，手指按的地方夠大。

export interface ResourceLink {
  title: string;
  url: string;
  /** 一句說明：是什麼、程度、怎麼用。 */
  note?: string | undefined;
}

export interface UnitVideo {
  /** 單元（文章）的名字。 */
  unit: string;
  /** 那一支影片：要看的是什麼，和連結。 */
  title: string;
  url: string;
}

export interface ResourcesProps {
  /** 這個語言叫什麼（法文），說明裡用。 */
  langName: string;
  /** 每個單元配的影片。沒有就不列這一組。 */
  videos: readonly UnitVideo[];
  /** 其他值得看的網站和頻道。 */
  links: readonly ResourceLink[];
}

/** 只開 https 的連結；其他的不列。 */
function usable<T extends { url: string }>(items: readonly T[]): (T & { url: string })[] {
  return items.flatMap((item) => {
    const url = safeOutUrl(item.url);
    return url === undefined ? [] : [{ ...item, url }];
  });
}

export function Resources({ langName, videos, links }: ResourcesProps) {
  const unitVideos = usable(videos);
  const others = usable(links);
  if (unitVideos.length === 0 && others.length === 0) return null;
  return (
    <section class="stack resources" aria-label="網路上的資源">
      <h2 class="section-title">網路上的資源</h2>
      <p class="view-note">別人做的{langName}教材和節目，放在他們自己的網站上。點了會開新分頁。</p>
      {others.length > 0 && (
        <ul class="list res-list">
          {others.map((item) => (
            <li key={item.url} class="list-row res-row">
              <a class="res-link" href={item.url} target="_blank" rel="noopener noreferrer">
                {item.title}
              </a>
              {item.note !== undefined && <span class="muted small">{item.note}</span>}
            </li>
          ))}
        </ul>
      )}
      {unitVideos.length > 0 && (
        <div class="list">
          <details class="scopes">
            <summary class="list-row">
              <span class="grow">每個單元配的影片</span>
              <span class="muted small">{unitVideos.length} 支</span>
            </summary>
            <ul class="res-list">
              {/* 兩個單元可以配同一支影片，所以不拿網址當 key。 */}
              {unitVideos.map((video, i) => (
                <li key={i} class="list-row res-row">
                  <span class="muted small">{video.unit}</span>
                  <a class="res-link" href={video.url} target="_blank" rel="noopener noreferrer">
                    {video.title}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </section>
  );
}
