import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

// 測試分兩組：
//   node：純邏輯、schema、storage（fake-indexeddb）、speech（mock）、services、scripts
//   dom ：*.test.tsx，drill 的 view 與畫面（jsdom）
export default defineConfig({
  plugins: [preact()],
  resolve: {
    alias: {
      // Service Worker 的註冊是 vite-plugin-pwa 提供的虛擬模組，測試裡換成假的。
      'virtual:pwa-register': fileURLToPath(new URL('./src/test/pwa-register-stub.ts', import.meta.url)),
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify('test'),
    __BUILD_TIME__: JSON.stringify('2026-12-30T00:00:00.000Z'),
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['src/test/setup-dom.ts'],
        },
      },
    ],
  },
});
