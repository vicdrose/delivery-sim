import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

const isElectron = process.env.ELECTRON_BUILD === '1';
const plugins = [vue()];

if (!isElectron) {
  plugins.push(
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        skipWaiting: true,
        clientsClaim: true
      },
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'SNACKRUN — Delivery Simulator',
        short_name: 'SNACKRUN',
        description: 'A low-poly delivery driving simulator',
        theme_color: '#1a1a2e',
        background_color: '#1a1a2e',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      }
    })
  );
}

export default defineConfig({
  plugins,
  base: './',
  server: {
    port: 5173,
    strictPort: false
  },
  build: {
    chunkSizeWarningLimit: 1600
  }
});
