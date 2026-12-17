import { describe, expect, it } from 'vitest'
import { loadArbolData } from '../../../data/arbolData'
import { getArbolChallenge } from '../../../core/arbol/challenge'
import { arbolBattleChallenge, arbolPresentationData } from '../../arbol/arbolModel'
import { arbolBattleSpriteUrls, arbolPokemonSprite, arbolTrainerSprite, megaForms } from './arbolSprites3d'
import { arbolBattleSprite } from './UsumTopScreen'
import { pMon } from '../../../test-utils/view'
import { speciesSprite, trainerSprite } from '../../common/spriteUrls'
import index from '../../../generated/arbol/sprites3d.json'
import { readFileSync, existsSync } from 'node:fs'

const source = loadArbolData()
const data = arbolPresentationData(source)

describe('sprites 3D del campo USUM', () => {
  it('elige la forma de combate por id, conserva el sustituto y aísla los otros modos', () => {
    expect(arbolBattleSprite(data.dex, pMon('garchomp'), 'back')).toMatch(/arbol3d\/garchomp-back.webp$/)
    expect(arbolBattleSprite(data.dex, pMon('garchomp', 80, 183, { forme: 'garchompmega' }), 'back')).toMatch(/arbol3d\/garchompmega-back.webp$/)
    expect(arbolBattleSprite(data.dex, pMon('garchomp', 80, 183, { substitute: true }), 'back')).toContain('substitute/back.png')
    const dex = { ...data.dex, spriteMode: undefined }
    expect(arbolPokemonSprite(dex, 'garchomp', 'back').url).toBe(speciesSprite(dex, 'garchomp', 'back'))
    expect(arbolPokemonSprite(data.dex, 'noexiste', 'front').url).toBeNull()
  })

  it.each(['vivillon', 'pheromosa', 'torkoal', 'gourgeistsmall', 'gourgeistlarge', 'gourgeistsuper', 'wormadamsandy', 'wormadamtrash', 'castformrainy', 'castformsnowy', 'castformsunny', 'minior', 'miniormeteor'])('conserva X4a para %s', id => {
    expect(arbolPokemonSprite(data.dex, id, 'front').metadata).toBeUndefined()
    expect(arbolPokemonSprite(data.dex, id, 'front').url).toBe(speciesSprite(data.dex, id, 'front'))
  })

  it.each(source.trainers)('publica el render de $id salvo el sprite 2D aprobado de Sina', (trainer) => {
    const sprite = arbolTrainerSprite(trainer.id, `arbol/${trainer.sprite}`)
    if (trainer.id === 'sina') {
      // DEC-131: el modelo publicado no era ella; conserva su sprite 2D.
      expect(sprite.metadata).toBeUndefined()
      expect(sprite.url).toBe(trainerSprite(`arbol/${trainer.sprite}`))
    } else {
      expect(sprite.url).toMatch(new RegExp(`arbol3d/${trainer.id}-front.webp$`))
    }
  })

  // Con las formas mega de los que llevan megapiedra (Jose, 10/12/2026: el sprite de la mega tiene que estar listo al megaevolucionar).
  it('precarga solo las vistas de los doce Pokémon del reto, de sus megas y de su rival', () => {
    const challenge = arbolBattleChallenge(getArbolChallenge('2026-11-30', source))
    const urls = arbolBattleSpriteUrls(challenge, data.dex)
    const forms = (s: { species: string; item?: string }) => [s.species, ...megaForms(data.dex, s)]
    const expected = [...challenge.playerTeam.flatMap(s => forms(s).map(species => arbolPokemonSprite(data.dex, species, 'back').url)),
      ...challenge.rivalTeam.flatMap(s => forms(s).map(species => arbolPokemonSprite(data.dex, species, 'front').url)),
      arbolTrainerSprite(challenge.trainer.id, challenge.trainer.sprite).url]
    expect(urls).toEqual([...new Set(expected)])
    const megas = [...challenge.playerTeam, ...challenge.rivalTeam].flatMap(s => megaForms(data.dex, s)).length
    expect(urls.length).toBeLessThanOrEqual(13 + megas)
    // Charizard con Charizardita X: precarga su mega X, y no la Y.
    expect(megaForms(data.dex, { species: 'charizard', item: 'charizarditex' })).toEqual(['charizardmegax'])
  })

  it('el índice y el manifiesto apuntan a assets publicados, con el perfil q90 y huellas SHA-256', () => {
    const manifest = JSON.parse(readFileSync('public/sprites/arbol3d/manifest.json', 'utf8'))
    expect(manifest.settings).toEqual({ quality: 90, method: 6, alpha_quality: 100, lossless: false, loop: 0 })
    expect(Object.keys(index).sort()).toEqual(manifest.sprites.map((s: { name: string }) => s.name).sort())
    for (const sprite of manifest.sprites) {
      expect(existsSync(`public/sprites/arbol3d/${sprite.name}.webp`)).toBe(true)
      expect(sprite.sha256).toMatch(/^[a-f0-9]{64}$/)
      expect(sprite.origin.sha256).toMatch(/^[a-f0-9]{64}$/)
      expect(index[sprite.name as keyof typeof index].bounds).toEqual(sprite.bounds)
      expect(sprite.bounds[2]).toBeGreaterThan(sprite.bounds[0])
      expect(sprite.bounds[3]).toBeGreaterThan(sprite.bounds[1])
    }
  })
})
