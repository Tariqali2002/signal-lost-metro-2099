import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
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
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  },
}),
],
build: {
target: 'esnext',
minify: 'esbuild',
},
});
