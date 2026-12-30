import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// base './' + HashRouter → GitHub Pages 하위 경로(/paybackmydish/)에서도 그대로 동작
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'samples/*.jpg'],
      manifest: {
        name: '내음식값줘 · PayBackMyDish',
        short_name: '내음식값줘',
        description: '출고 원본 사진 증빙 + 컴플레인 비교 + 한글 소명 PDF',
        lang: 'ko',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f172a',
        theme_color: '#0f172a',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,jpg,svg,webmanifest}'],
        // 멘토링·심사·베타 자료는 PWA 캐시·앱 셸 폴백에서 제외해 항상 네트워크의 HTML을 그대로 보여 준다.
        globIgnores: ['mentoring/**', 'modoo/**', 'beta/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/(?:mentoring|modoo|beta)(?:\/|$)/],
      },
    }),
  ],
});
