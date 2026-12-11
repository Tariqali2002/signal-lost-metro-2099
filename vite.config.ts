import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/signal-lost-metro-2099/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
      },
      manifest: {
        name: 'SIGNAL LOST: METRO 2099',
        short_name: 'METRO 2099',
        description: '3D Tactical Fog-of-War Survival Shooter',
        theme_color: '#0B0F14',
        background_color: '#0B0F14',
        display: 'fullscreen',
        orientation: 'landscape',
        scope: '/signal-lost-metro-2099/',
        start_url: '/signal-lost-metro-2099/',
        icons: [
          { src: '/signal-lost-metro-2099/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/signal-lost-metro-2099/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  build: {
    target: 'esnext',
    minify: 'esbuild',
  },
});
