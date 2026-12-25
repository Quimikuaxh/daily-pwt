import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { RESOURCE_CACHE } from './src/offline/cacheName'
import { offlinePacksPlugin } from './scripts/lib/offline-packs.mjs'
import { buildVersionPlugin } from './scripts/lib/build-version.mjs'

// Sitio 100 % estático (RNF-07). Los ganchos ?date=, ?seed=, ?ai= solo existen con VITE_TEST_HOOKS=1 (DEC-17):
// sin la variable, `import.meta.env.VITE_TEST_HOOKS` queda como `undefined` y el código de los ganchos se elimina del build.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), offlinePacksPlugin(), buildVersionPlugin(), VitePWA({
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
      // La página va primero a la red (Jose, 17/12/2026; DEC-134): con conexión, cada apertura carga el index.html publicado y su código,
      // y lo guardado solo se usa sin red o si la red tarda más de 3 s. Servida desde el precaché, la primera apertura tras un despliegue
      // corría la versión anterior hasta que la nueva acababa de descargarse, y había que recargar varias veces para ver el reto correcto.
      // Sin `directoryIndex`, «/daily-pwt/» no coincide con el index.html del precaché y pasa por la ruta de red de `runtimeCaching`; el precaché lo
      // conserva como respaldo sin red.
      directoryIndex: '',
      // vite-plugin-pwa pone `navigateFallback: 'index.html'` si no se indica, y esa ruta serviría la página desde el precaché.
      navigateFallback: null,
      // Actualización automática: la versión nueva toma el control sin esperar a cerrar pestañas; la página abierta no se recarga (nunca a
      // mitad de un combate). La página y su código nuevos llegan por la ruta de red de `runtimeCaching` (DEC-134).
      skipWaiting: true,
      clientsClaim: true,
      cleanupOutdatedCaches: true,
      runtimeCaching: [{
        urlPattern: ({ request, url }) => request.mode === 'navigate' && !url.pathname.endsWith('/privacidad.html'),
        handler: 'NetworkFirst',
        options: { cacheName: 'daily-pwt-paginas', networkTimeoutSeconds: 3, expiration: { maxEntries: 5 }, precacheFallback: { fallbackURL: 'index.html' } },
      }, {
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
