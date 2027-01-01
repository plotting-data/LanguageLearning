import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const root = import.meta.dirname;

// base 不寫死：GitHub Actions 依 repo 名帶 BASE_PATH（/<repo>/），本機是 /。
// 所有資源、JSON、Service Worker scope、manifest 都從這個值來。
function normalizeBase(value: string | undefined): string {
  if (!value || value === '/') return '/';
  return `/${value.replace(/^\/+|\/+$/g, '')}/`;
}
const base = normalizeBase(process.env.BASE_PATH);

function appVersion(): string {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
  let sha = process.env.GITHUB_SHA?.slice(0, 7);
  if (!sha) {
    try {
      sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] })
        .toString()
        .trim();
    } catch {
      sha = 'local';
    }
  }
  return `${pkg.version} (${sha})`;
}

function listJson(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) listJson(path, out);
    else if (name.endsWith('.json')) out.push(path);
  }
  return out;
}

/**
 * content/ 在 repo 最外層（內容與程式分離），不在 public/ 裡。
 * 開發時由這個外掛直接送出 <base>content/...；建置時原樣複製進 dist/content/。
 */
function contentPlugin(): Plugin {
  const dir = resolve(root, 'content');
  let resolvedBase = '/';
  return {
    name: 'langapp-content',
    configResolved(config) {
      resolvedBase = config.base;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0] ?? '';
        const prefix = `${resolvedBase}content/`;
        if (!url.startsWith(prefix)) return next();
        const file = resolve(dir, decodeURIComponent(url.slice(prefix.length)));
        const inside = file.startsWith(dir + sep);
        if (!inside || !file.endsWith('.json') || !existsSync(file) || !statSync(file).isFile()) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const file of listJson(dir)) {
        this.emitFile({
          type: 'asset',
          fileName: `content/${relative(dir, file).split(sep).join('/')}`,
          source: readFileSync(file),
        });
      }
    },
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    // 建置時間。畫面上用裝置的時區顯示。
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    target: 'es2022',
  },
  plugins: [
    preact(),
    contentPlugin(),
    VitePWA({
      // prompt：新版先等著，由 src/app/pwa.ts 決定什麼時候套用（回合進行中不重載）。
      registerType: 'prompt',
      injectRegister: false,
      // 圖示已經被下面的 globPatterns 收進 precache，不用再列一次。
      includeManifestIcons: false,
      manifest: {
        name: '語言練習',
        short_name: '語言練習',
        description: '個人語言練習',
        lang: 'zh-Hant',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F3F4F6',
        theme_color: '#F3F4F6',
        // start_url 和 scope 不寫：外掛會用 Vite 的 base 填。
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 程式、樣式、字型、圖示放進 precache，離線也能開。
        // public/trip/ 底下的獨立靜態頁（日文的行前八天，docs/ARCHITECTURE.md 第 19 節）是 html，也在裡面。
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // content/ 不放進 precache：它走 network-first，改了內容不必等程式改版。
        globIgnores: ['content/**'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        // 這兩個資料夾底下的網址，precache 對不到時去問網路，不要換成站的 index.html。
        navigateFallbackDenylist: [new RegExp(`^${escapeRegExp(base)}content/`), new RegExp(`^${escapeRegExp(base)}trip/`)],
        runtimeCaching: [
          {
            urlPattern: new RegExp(`${escapeRegExp(base)}content/.+\\.json$`),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'content',
              // 網路太慢就先用上次存的。
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 200 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
});
