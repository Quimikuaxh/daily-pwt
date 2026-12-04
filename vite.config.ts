import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { RESOURCE_CACHE } from './src/offline/cacheName'
import { offlinePacksPlugin } from './scripts/lib/offline-packs.mjs'

// Sitio 100 % estático (RNF-07). Los ganchos ?date=, ?seed=, ?ai= solo existen con VITE_TEST_HOOKS=1 (DEC-17):
// sin la variable, `import.meta.env.VITE_TEST_HOOKS` queda como `undefined` y el código de los ganchos se elimina del build.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), offlinePacksPlugin(), VitePWA({
    // Jugar sin conexión (PRD §0, 04/12/2026; DEC-123). El registro lo hace `src/offline/registerOffline.ts` (sin el script del plugin) y
    // el manifest es el nuestro (`public/manifest.webmanifest`).
    injectRegister: false,
    manifest: false,
    registerType: 'autoUpdate',
    workbox: {
      // Paquete base: el código de todos los modos, la interfaz, los efectos y las fuentes (~20 MB, una vez).
      globPatterns: ['**/*.{js,css,html,webmanifest,svg,ttf,woff2}', 'ui/**/*.{png,webp,gif,json,jpg}', 'audio/sfx/**/*.{m4a,mp3,ogg}', '*.png', 'offline-packs.json'],
      globIgnores: ['maquetas.html', 'sprites/**', 'audio/music/**', 'audio/cries*/**', 'og.png'],
      // El worker del combate pesa ~7 MB.
      maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
      navigateFallback: 'index.html',
      navigateFallbackDenylist: [/privacidad\.html$/],
      // Actualización automática: la versión nueva toma el control sin esperar a cerrar pestañas; la página abierta no se recarga (nunca a
      // mitad de un combate) y la versión nueva entra al volver a abrir la web.
      skipWaiting: true,
      clientsClaim: true,
      cleanupOutdatedCaches: true,
      runtimeCaching: [{
        // Lo que se ve con red se guarda al verlo: sprites, música y gritos. Los paquetes de cada modo usan la misma caché.
        urlPattern: ({ url }) => /\/(sprites|audio)\//.test(url.pathname),
        handler: 'CacheFirst',
        options: { cacheName: RESOURCE_CACHE, expiration: { maxEntries: 20000, purgeOnQuotaError: true }, cacheableResponse: { statuses: [0, 200] } },
      }],
    },
  })],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    // Sin `modulepreload` para las importaciones dinámicas (las del HTML inicial se quedan): los trozos que se traen en reposo
    // (combate, ventanas, campaña) llevaban sus dependencias precargadas y, con la máquina cargada, WebKit avisaba en consola de
    // «preloaded but not used within a few seconds» (E2E-01 y E2E-19 fallaban a ratos, también en main). Se piden igual al importar.
    modulePreload: { resolveDependencies: (_file, deps, { hostType }) => (hostType === 'html' ? deps : []) },
  },
})
