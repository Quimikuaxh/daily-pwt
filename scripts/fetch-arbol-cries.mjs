import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { generateCries } from './fetch-cries.mjs'
import { isMain } from './lib/cli.mjs'
import { fromRoot } from './lib/paths.mjs'
import { ARBOL_CACHE, ARBOL_GENERATED, loadArbolAssetTargets } from './lib/arbol-assets.mjs'

if (isMain(import.meta.url)) {
  const sharedPath = fromRoot('src', 'generated', 'cries-index.json')
  const missing = await generateCries({
    spriteIds: loadArbolAssetTargets().spriteIds,
    indexPath: resolve(ARBOL_GENERATED, 'cries-index.json'),
    cacheDirectory: resolve(ARBOL_CACHE, 'cries'),
    manifestPath: resolve(ARBOL_GENERATED, 'cries-manifest.json'),
    sharedIndex: existsSync(sharedPath) ? JSON.parse(readFileSync(sharedPath, 'utf8')) : {},
    offline: process.argv.includes('--offline'),
  })
  if (missing.length) process.exitCode = 1
}
