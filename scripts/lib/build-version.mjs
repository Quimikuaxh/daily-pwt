/**
 * Versión publicada de la web (Jose, 25/12/2026). Cada build lleva un identificador propio en `__BUILD_ID__` y publica `version.json` con él;
 * antes de empezar un combate, la web lo pide a la red y, si es de otra versión, recarga en vez de empezar con el reto de la anterior
 * (`src/offline/publishedVersion.ts`). `version.json` no entra en el precaché: siempre se pide a la red.
 */
export function buildVersionPlugin() {
  const id = Date.now().toString(36)
  return {
    name: 'daily-pwt-build-version',
    config() {
      return { define: { __BUILD_ID__: JSON.stringify(id) } }
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: id }) })
    },
  }
}
