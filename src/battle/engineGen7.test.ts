import { describe, expect, it } from 'vitest'
import { createBattleEngine } from './engine'
import { translateLine } from './translate'
import { viewReducer } from './viewReducer'
import { moveNameEs } from './moveNameEs'
import { canInflict } from './ai/heuristic'
import { moveInfo } from './ai/moveInfo'
import { decisionOf } from '../storage/gameStore'
import { mon } from '../test-utils/teams'
import type { NamesEs } from '../core/types'

// K1 (docs/ARBOL-BATALLA.md §2.2): combates de Gen 7 con megaevolución y movimientos Z para el Daily Battle Tree.
const charizard = () => mon('charizard', ['flareblitz', 'dragonclaw', 'roost', 'dragondance'], { item: 'charizarditex', ability: 'blaze' })
const turtonator = () => mon('turtonator', ['flamethrower', 'shellsmash', 'dragonpulse', 'protect'], { item: 'firiumz', ability: 'shellarmor' })
const engine = (player = [charizard()], rival = [turtonator()]) =>
  createBattleEngine({ battleSeed: 'k1-gen7', generation: 7, player, playerLead: 0, rival, ai: 'trivial', maxTurns: 50 } as never)

describe('motor de Gen 7', () => {
  it('la petición ofrece la megaevolución y, con cristal Z, el movimiento Z de cada movimiento compatible', () => {
    expect(engine().start().request!.active![0].canMegaEvo).toBe(true)
    const zEngine = engine([turtonator()], [charizard()])
    expect(zEngine.start().request!.active![0].canZMove).toEqual([{ move: 'Inferno Overdrive', target: 'normal' }, null, null, null])
  })

  it('al elegir megaevolucionar, el registro trae la megaevolución, la vista la forma nueva y ya no se ofrece otra vez', () => {
    const battle = engine()
    battle.start()
    const update = battle.choose({ type: 'move', slot: 2, mega: true })
    expect(update.lines).toContain('|-mega|p1a: charizard|Charizard|Charizardite X')
    expect(update.view.player.team[0].forme).toBe('charizardmegax')
    expect(update.view.rival.team[0].forme).toBeUndefined()
    expect(update.request!.active![0].canMegaEvo).toBeUndefined()
  })

  it('al elegir el movimiento Z, se usa el Z del tipo y no se ofrece más', () => {
    const battle = engine([turtonator()], [charizard()])
    battle.start()
    const update = battle.choose({ type: 'move', slot: 1, zmove: true })
    expect(update.lines).toContain('|-zpower|p1a: turtonator')
    expect(update.lines.some((line) => line.startsWith('|move|p1a: turtonator|Inferno Overdrive|'))).toBe(true)
    expect(update.request?.active?.[0].canZMove).toBeUndefined()
  })

  it('la megaevolución y el Z solo acompañan a un movimiento', () => {
    const battle = engine()
    battle.start()
    expect(() => battle.choose({ type: 'switch', slot: 2, mega: true })).toThrow(/solo acompañan a un movimiento/)
  })

  it('los combates de Gen 5 no traen forma en la vista', () => {
    const battle = createBattleEngine({ battleSeed: 'k1-gen5', generation: 5, player: [mon('garchomp', ['earthquake', 'outrage', 'stoneedge', 'swordsdance'], { ability: 'roughskin' })], playerLead: 0, rival: [mon('starmie', ['surf', 'icebeam', 'thunderbolt', 'recover'], { ability: 'naturalcure' })], ai: 'trivial', maxTurns: 50 } as never)
    expect(battle.start().view.player.team[0].forme).toBeUndefined()
  })
})

describe('decisiones con megaevolución y Z', () => {
  it('se guardan solo cuando están a true: las del PWT quedan como antes', () => {
    expect(decisionOf({ type: 'move', slot: 1 })).toEqual({ type: 'move', slot: 1 })
    expect(decisionOf({ type: 'move', slot: 1, mega: false, zmove: false })).toEqual({ type: 'move', slot: 1 })
    expect(decisionOf({ type: 'move', slot: 2, mega: true })).toEqual({ type: 'move', slot: 2, mega: true })
    expect(decisionOf({ type: 'move', slot: 3, zmove: true })).toEqual({ type: 'move', slot: 3, zmove: true })
  })

  it('reproducir las decisiones guardadas da el mismo combate', () => {
    const play = () => {
      const battle = engine()
      battle.start()
      return battle.choose(decisionOf({ type: 'move', slot: 2, mega: true }) as never).lines
    }
    expect(play()).toEqual(play())
  })
})

describe('mensajes de Gen 7', () => {
  const names: NamesEs = {
    species: { charizard: 'Charizard', turtonator: 'Turtonator', gardevoir: 'Gardevoir' },
    moves: { dragondance: 'Danza Dragón', devastatingdrake: 'Dracoaliento Devastador' }, abilities: {}, items: {}, types: {},
  }
  const ctx = { names, trainer: { nameEs: 'Cintia', category: 'champion' as const, gender: 'F' as const } }

  it('la megaevolución se anuncia una vez, con la letra de las megas dobles', () => {
    expect(translateLine('|detailschange|p1a: charizard|Charizard-Mega-X, L50, M', ctx)).toBeNull()
    expect(translateLine('|-mega|p1a: charizard|Charizard|Charizardite X', ctx)).toBe('¡Charizard ha megaevolucionado en Mega-Charizard X!')
    expect(translateLine('|-mega|p2a: gardevoir|Gardevoir|Gardevoirite', ctx)).toBe('¡El Gardevoir de Cintia ha megaevolucionado en Mega-Gardevoir!')
  })

  it('el poder Z y la protección rota tienen texto', () => {
    expect(translateLine('|-zpower|p2a: turtonator', ctx)).toBe('¡El Turtonator de Cintia se rodea de Poder Z!')
    expect(translateLine('|-zbroken|p1a: charizard', ctx)).toBe('¡Charizard no ha podido protegerse del todo!')
  })

  it('los movimientos Z salen en español: los de estado como «Z-» y el nombre del base (Jose, 15/12/2026)', () => {
    expect(translateLine('|move|p1a: charizard|Z-Dragon Dance|p1a: charizard|[anim]Dragon Dance', ctx)).toBe(translateLine('|move|p1a: charizard|Dragon Dance|p1a: charizard', ctx)!.replace('Danza Dragón', 'Z-Danza Dragón'))
    expect(translateLine('|move|p1a: charizard|Devastating Drake|p2a: turtonator', ctx)).toContain('Dracoaliento Devastador')
    expect(moveNameEs(names.moves, 'Z-Dragon Dance')).toBe('Z-Danza Dragón')
    expect(moveNameEs(names.moves, 'Z-Splash')).toBeUndefined()
  })

  it('el cambio de tipo (Mutatipo, Cambio Color…) se anuncia con los tipos en español', () => {
    const typed = { ...ctx, names: { ...names, types: { Ice: 'Hielo', Water: 'Agua', Flying: 'Volador' } } }
    expect(translateLine('|-start|p1a: charizard|typechange|Ice|[from] ability: Protean', typed)).toBe('¡Charizard ha cambiado a tipo Hielo!')
    expect(translateLine('|-start|p1a: charizard|typechange|Water/Flying', typed)).toBe('¡Charizard ha cambiado a tipo Agua y Volador!')
    expect(translateLine('|-start|p1a: charizard|typechange|Water|[silent]', typed)).toBeNull()
  })

  it('los demás cambios de forma siguen con su mensaje', () => {
    expect(translateLine('|detailschange|p1a: charizard|Charizard, L50, M', ctx)).toBe('¡Charizard ha cambiado de forma!')
  })
})

describe('IA de Gen 7: megaevolución y Z del rival (K3)', () => {
  const rivalLines = (rival: ReturnType<typeof mon>, player: ReturnType<typeof mon>) => {
    const battle = createBattleEngine({ battleSeed: 'k3-gen7', generation: 7, player: [player], playerLead: 0, rival: [rival], ai: 'trivial', maxTurns: 50 } as never)
    battle.start()
    return battle.choose({ type: 'move', slot: 1 }).lines
  }
  const blissey = () => mon('blissey', ['softboiled', 'seismictoss', 'toxic', 'protect'], { ability: 'naturalcure' })
  const scizor = () => mon('scizor', ['bulletpunch', 'uturn', 'swordsdance', 'roost'], { ability: 'technician' })

  it('megaevoluciona en cuanto puede', () => {
    expect(rivalLines(charizard(), blissey())).toContain('|-mega|p2a: charizard|Charizard|Charizardite X')
  })

  const clefable = () => mon('clefable', ['moonblast', 'softboiled', 'calmmind', 'protect'], { ability: 'magicguard' })

  it('usa el Z si deja al rival por debajo de la mitad', () => {
    const lines = rivalLines(turtonator(), clefable())
    expect(lines).toContain('|-zpower|p2a: turtonator')
    const hp = Number(lines.find((l) => l.startsWith('|-damage|p1a: clefable|'))!.split('|')[3].split('/')[0])
    expect(hp).toBeLessThan(170 / 2)
  })

  it('se guarda el Z si el movimiento normal ya debilita', () => {
    const lines = rivalLines(turtonator(), scizor())
    expect(lines.some((line) => line.startsWith('|-zpower|'))).toBe(false)
    expect(lines).toContain('|faint|p1a: scizor')
  })

  it('usa el Z de otro movimiento si es su mejor opción de daño (R7-03)', () => {
    const rival = mon('turtonator', ['shellsmash', 'dragonpulse', 'flamethrower', 'protect'], { item: 'firiumz', ability: 'shellarmor' })
    expect(rivalLines(rival, clefable()).some((line) => line.startsWith('|move|p2a: turtonator|Inferno Overdrive|'))).toBe(true)
  })

  it('cuenta el terreno al decidir el Z (R7-01: Tapu Koko con Campo Eléctrico)', () => {
    const koko = mon('tapukoko', ['thunderbolt', 'dazzlinggleam', 'voltswitch', 'roost'], { item: 'electriumz', ability: 'electricsurge' })
    const cresselia = mon('cresselia', ['psychic', 'icebeam', 'moonlight', 'thunderwave'], { ability: 'levitate' })
    expect(rivalLines(koko, cresselia)).toContain('|-zpower|p2a: tapukoko')
  })

  it('la vista de Gen 7 trae el terreno y sus turnos; la de Gen 5, no', () => {
    const koko = mon('tapukoko', ['thunderbolt', 'dazzlinggleam', 'voltswitch', 'roost'], { ability: 'electricsurge' })
    const view = createBattleEngine({ battleSeed: 'r7', generation: 7, player: [blissey()], playerLead: 0, rival: [koko], ai: 'trivial', maxTurns: 50 } as never).start().view
    expect(view.terrain).toBe('electricterrain')
    expect(view.terrainTurns).toBeGreaterThan(0)
    const gen5 = createBattleEngine({ battleSeed: 'r7', generation: 5, player: [blissey()], playerLead: 0, rival: [mon('jolteon', ['thunderbolt', 'protect', 'rest', 'growl'], { ability: 'voltabsorb' })], ai: 'trivial', maxTurns: 50 } as never).start().view
    expect('terrain' in gen5).toBe(false)
  })

  it('no gasta el Z si el golpe no llega a la mitad', () => {
    expect(rivalLines(turtonator(), blissey()).some((line) => line.startsWith('|-zpower|'))).toBe(false)
  })

  it('con un movimiento de estado, usa su Z', () => {
    const swordsDancer = mon('scizor', ['swordsdance', 'bulletpunch', 'uturn', 'roost'], { item: 'normaliumz', ability: 'technician' })
    expect(rivalLines(swordsDancer, blissey())).toContain('|-zpower|p2a: scizor')
  })

  it('en Gen 5 el rival no megaevoluciona aunque lleve la piedra (el simulador ni la ofrece)', () => {
    const battle = createBattleEngine({ battleSeed: 'k3-gen5', generation: 5, player: [blissey()], playerLead: 0, rival: [mon('garchomp', ['earthquake', 'outrage', 'stoneedge', 'swordsdance'], { ability: 'roughskin' })], ai: 'trivial', maxTurns: 50 } as never)
    battle.start()
    expect(battle.choose({ type: 'move', slot: 1 }).lines.some((line) => /^\|-(mega|zpower)\|/.test(line))).toBe(false)
  })
})

describe('inmunidades de Gen 7 en la heurística (R7-02)', () => {
  const foe = (species: string, ability: string) => ({ set: mon(species, ['tackle', 'protect', 'rest', 'growl'], { ability }), hp: 300, maxHp: 300, status: null, boosts: {}, fainted: false, moves: [] }) as never

  it('en Gen 7 no intenta paralizar a un tipo Eléctrico ni usar polvos contra un Planta', () => {
    expect(canInflict('par', moveInfo('thunderwave', 7), foe('jolteon', 'voltabsorb'), 7)).toBe(false)
    expect(canInflict('slp', moveInfo('sleeppowder', 7), foe('venusaur', 'overgrow'), 7)).toBe(false)
    expect(canInflict('par', moveInfo('thunderwave', 7), foe('snorlax', 'thickfat'), 7)).toBe(true)
  })

  it('en Gen 5 (PWT) la heurística sigue como estaba', () => {
    expect(canInflict('par', moveInfo('glare', 5), foe('jolteon', 'voltabsorb'), 5)).toBe(true)
    expect(canInflict('slp', moveInfo('sleeppowder', 5), foe('venusaur', 'overgrow'), 5)).toBe(true)
  })
})

describe('Mutatipo en la vista', () => {
  const greninja = () => mon('greninja', ['icebeam', 'uturn', 'hydropump', 'spikes'], { ability: 'protean' })
  const blissey = () => mon('blissey', ['softboiled', 'softboiled', 'softboiled', 'softboiled'], { ability: 'naturalcure' })

  it('Greninja pasa a tipo Hielo con Rayo Hielo, en la instantánea y al aplicar las líneas; al retirarse lo pierde', () => {
    const battle = createBattleEngine({ battleSeed: 'protean', generation: 7, player: [greninja(), blissey()], playerLead: 0, rival: [blissey()], ai: 'trivial', maxTurns: 50 } as never)
    const start = battle.start()
    expect(start.view.player.team[0].types).toBeUndefined()
    const update = battle.choose({ type: 'move', slot: 1 })
    expect(update.view.player.team[0].types).toEqual(['Ice'])
    expect(viewReducer(start.view, { type: 'lines', lines: update.lines }).player.team[0].types).toEqual(['Ice'])
    const switched = battle.choose({ type: 'switch', slot: 2 })
    expect(switched.view.player.team[0].types).toBeUndefined()
    expect(viewReducer(update.view, { type: 'lines', lines: switched.lines }).player.team[0].types).toBeUndefined()
  })
})
