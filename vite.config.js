import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      'react-is': fileURLToPath(new URL('./src/utils/reactIsShim.js', import.meta.url)),
    },
  },
  server: {
    host: true,
  },
  plugins: [
    react(),
    ViteImageOptimizer({
      png: { quality: 80 },
      jpeg: { quality: 80 },
      jpg: { quality: 80 },
    }),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        navigateFallbackDenylist: [/^\/prototipo-blanco/, /^\/api/],
        globIgnores: ['**/prototipo-blanco/**']
      },
      includeAssets: ['favicon.svg', 'antana-logo-oficial.png', 'hero-burger.webp', 'anim_planet.png'],
      manifest: {
        name: 'Antana Hamburguesería',
        short_name: 'Antana',
        description: 'Las mejores hamburguesas de la ciudad',
        theme_color: '#080808',
        background_color: '#080808',
        display: 'standalone',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
})
