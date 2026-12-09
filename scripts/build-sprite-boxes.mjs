import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isMain } from './lib/cli.mjs'
import { gifOpaqueBox } from './lib/gif.mjs'
import { fromRoot } from './lib/paths.mjs'
import { decodePng, opaqueBox } from './lib/png.mjs'

const SIDES = ['front', 'back']
const OUTPUT_PATH = fromRoot('src', 'generated', 'sprite-boxes.json')

export function boxesIn(directory) {
  const result = {}
  for (const fileName of readdirSync(directory).filter((name) => name.endsWith('.gif')).sort()) {
    const { width, height, box } = gifOpaqueBox(readFileSync(`${directory}/${fileName}`))
    if (box) result[fileName.slice(0, -4)] = [...box, width, height]
  }
  return result
}

/** Casilla del sprite en la tarjeta del Árbol (`.arbol-sprite`, `ArbolSprite`). */
const CARD_SLOT = [100, 80]

/** Valor del percentil `share` (0-1) de `values`. */
function percentile(values, share) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.round(share * (sorted.length - 1))]
}

/**
 * Caja de encuadre para la tarjeta del Árbol: `[x, y, derecha, abajo]`, solo de los sprites que crecen con ella. La unión de todos los
 * fotogramas incluye el pico del aleteo de los voladores (Talonflame: 152×185 frente a ~107×109 habituales) y los encoge en la tarjeta. Esta caja
 * toma los percentiles 25/75 de los bordes de cada fotograma (opción A de Jose, 09/12/2026): las puntas de las alas solo se recortan en el pico.
 * El borde de abajo es el de la unión, para que nada pise el suelo de la casilla. El combate sigue usando la unión.
 */
export function cardBoxesIn(directory) {
  const result = {}
  for (const fileName of readdirSync(directory).filter((name) => name.endsWith('.gif')).sort()) {
    const { box, frames } = gifOpaqueBox(readFileSync(`${directory}/${fileName}`))
    if (!box || frames.length < 2) continue
    const card = [
      percentile(frames.map((frame) => frame[0]), 0.25),
      percentile(frames.map((frame) => frame[1]), 0.25),
      percentile(frames.map((frame) => frame[0] + frame[2]), 0.75),
      box[1] + box[3],
    ]
    // Solo si el sprite crece al menos un 5 % en la casilla (100×80, `ArbolSprite`): por debajo es el vaivén normal, no un aleteo.
    const fit = (w, h) => Math.min(CARD_SLOT[0] / w, CARD_SLOT[1] / h)
    if (fit(card[2] - card[0], card[3] - card[1]) >= 1.05 * fit(box[2], box[3])) result[fileName.slice(0, -4)] = card
  }
  return result
}

/**
 * Caja visible (no transparente) de cada sprite animado de Pokémon y de entrenador: `{ front|back|trainer: { spriteId: [x, y, w, h, anchoTotal, altoTotal] }, substitute: { front|back: [...] }, card?: { spriteId: [x, y, derecha, abajo] } }`.
 * Los GIF de Showdown traen márgenes transparentes distintos por especie; la UI ancla el sprite por esta caja, no por el GIF.
 */
export function buildSpriteBoxes({ pokemonDirectory = fromRoot('public', 'sprites', 'pokemon'), trainerDirectory = fromRoot('public', 'sprites', 'trainers'), substituteDirectory = fromRoot('public', 'sprites', 'substitute'), cardBoxes = false } = {}) {
  const boxes = {}
  for (const side of SIDES) {
    const directory = `${pokemonDirectory}/${side}`
    boxes[side] = boxesIn(directory)
  }
  // Solo el Árbol: encuadre de las tarjetas de equipo (ver `cardBoxesIn`).
  if (cardBoxes) boxes.card = cardBoxesIn(`${pokemonDirectory}/front`)
  if (trainerDirectory) boxes.trainer = boxesIn(trainerDirectory)
  // El muñeco del sustituto (PNG, recortado por gen:sprites): el jugador lo apoya por su alto, como a los Pokémon.
  if (!substituteDirectory) return boxes
  boxes.substitute = {}
  for (const side of SIDES) {
    const image = decodePng(readFileSync(`${substituteDirectory}/${side}.png`))
    boxes.substitute[side] = [...opaqueBox(image), image.width, image.height]
  }
  return boxes
}

if (isMain(import.meta.url)) {
  writeFileSync(OUTPUT_PATH, `${JSON.stringify(buildSpriteBoxes())}\n`)
  console.log(`Escrito ${OUTPUT_PATH}`)
}
