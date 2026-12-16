import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { Dex } from '@pkmn/sim'
import { isMain } from './lib/cli.mjs'
import { fromRoot } from './lib/paths.mjs'

/**
 * Datos de tamaño de cada Pokémon con modelo 3D frontal del Árbol (Jose, 16/12/2026): altura de la Pokédex (m) y mediana del
 * alto de su silueta por fotograma (px del lienzo). @pkmn/dex no trae `heightm`; @pkmn/sim sí, y es la misma en todas las
 * generaciones. La mediana sale de los WebP publicados (Python con Pillow, como `gen:arbol-sprites3d`).
 */
export function buildArbolHeights(index, frameHeights) {
  const heights = {}
  for (const name of Object.keys(index).filter(key => key.endsWith('-front')).sort()) {
    const species = Dex.species.get(name.slice(0, -'-front'.length))
    if (!species.exists) continue
    if (!frameHeights[name]) throw new Error(`${name}: falta el alto por fotograma`)
    heights[species.id] = { heightm: species.heightm, frameHeight: frameHeights[name] }
  }
  return heights
}

function measureFrames(names) {
  const files = names.map(name => fromRoot('public', 'sprites', 'arbol3d', `${name}.webp`))
  const result = spawnSync('python3', ['-B', fromRoot('scripts/rom/measure_arbol_frames.py'), ...files], { encoding: 'utf8', maxBuffer: 1 << 24 })
  if (result.status !== 0) throw new Error(result.stderr || 'measure_arbol_frames.py falló')
  return JSON.parse(result.stdout)
}

if (isMain(import.meta.url)) {
  const index = JSON.parse(readFileSync(fromRoot('src', 'generated', 'arbol', 'sprites3d.json'), 'utf8'))
  const fronts = Object.keys(index).filter(key => key.endsWith('-front') && Dex.species.get(key.slice(0, -'-front'.length)).exists)
  const heights = buildArbolHeights(index, measureFrames(fronts))
  writeFileSync(fromRoot('src', 'generated', 'arbol', 'heights.json'), JSON.stringify(heights, null, 2) + '\n')
  console.log(`heights.json: ${Object.keys(heights).length} especies`)
}
