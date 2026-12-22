import { expect, it } from 'vitest'
import animated from '../src/generated/arbol/sprites3d.json'
import fixed from '../src/generated/arbol/sprites3dFijos.json'
import { arbolPokemonSize } from '../src/ui/battle/usum/arbolSprites3d'
import { arbolSpritePlacement, type Sprite3d } from '../src/ui/common/arbolSpritePlacement'

// Un sprite ampliado por encima de su resolución se ve pixelado: Dhelmise se pintaba a 1,44 veces porque el encuadre contaba una pieza oculta.
it('ningún sprite 3D del campo ni de Datos se amplía por encima de su resolución', () => {
  const enlarged: string[] = []
  for (const [name, metadata] of Object.entries(animated as Record<string, Sprite3d>)) {
    const species = name.replace(/-(front|back)$/, '')
    const size = arbolPokemonSize(species)
    if (name.endsWith('-front') && !size) continue // entrenadores
    const placement = name.endsWith('-back') ? arbolSpritePlacement(metadata, 'back') : arbolSpritePlacement(metadata, 'front', { size })
    if (placement.width / metadata.width > 1) enlarged.push(name)
  }
  for (const [name, { bounds }] of Object.entries(fixed as Record<string, Sprite3d>)) {
    // Hueco de la silueta en Datos (`summaryFit`): 156 × 112 px.
    if (Math.min(156 / (bounds[2] - bounds[0]), 112 / (bounds[3] - bounds[1])) > 1) enlarged.push(name)
  }
  expect(enlarged).toEqual([])
})
