import { describe, it, expect } from 'vitest'
import { translateLine, translateLines, introLines } from './translate'
import arbolNames from '../generated/arbol/names-es.json'
import type { NamesEs } from '../test-utils/types'

// UT-45, UT-47 · RF-51, RF-53 · DEC-13. Traducción del registro del sim (inglés) a español.
// TODO-CONTRATO (src/battle/translate.ts):
//   translateLine(line: string, ctx: TranslateContext): string | null   (null = línea sin texto o descartada)
//   translateLines(lines: string[], ctx): string[]                       (sin los null)
//   introLines({ trainer: { nameEs, category: 'leader' | 'champion', gender: 'M' | 'F' }, rivalLead: string, playerLead: string }): string[]
//   TranslateContext = { names: NamesEs; trainer: { nameEs: string; category: 'leader' | 'champion'; gender: 'M' | 'F' } }
// TODO-CONTRATO: el trainer del Challenge no tiene `gender`; hace falta el dato (o derivarlo) para "La Líder"/"El Campeón".
// TODO-CONTRATO: los textos exactos de las plantillas no se fijan aquí salvo los de RF-53; se comprueba el contenido clave en español.
const names: NamesEs = {
  species: { garchomp: 'Garchomp', starmie: 'Starmie', gengar: 'Gengar' },
  moves: { leechseed: 'Drenadoras', earthquake: 'Terremoto', surf: 'Surf', swordsdance: 'Danza Espada', stealthrock: 'Trampa Rocas', protect: 'Protección', fly: 'Vuelo', thunderbolt: 'Rayo' },
  abilities: { magicguard: 'Muro Mágico', intimidate: 'Intimidación', drizzle: 'Llovizna', levitate: 'Levitación', frisk: 'Cacheo' },
  items: { airballoon: 'Globo Helio', leftovers: 'Restos', lifeorb: 'Vidasfera', sitrusberry: 'Baya Zidra', salacberry: 'Baya Aslac', weaknesspolicy: 'Seguro Debilidad' },
  types: { Water: 'Agua', Ground: 'Tierra' },
}
const ctx = { names, trainer: { nameEs: 'Camila', category: 'leader' as const, gender: 'F' as const } }
const tr = (l: string) => translateLine(l, ctx)

const ENGLISH = /\b(used|fainted|sent out|super effective|not very effective|The opposing|critical hit|But it failed|avoided|went down|came back|was hurt|is paralyzed|is burned|Go!|foe|lost|won|Switch)\b/i
const clean = (s: string) => !/\|/.test(s) && !/\bp[12][ab]?:/.test(s) && !ENGLISH.test(s)

const cases: [string, string, RegExp[]][] = [
  ['move', '|move|p1a: Garchomp|Earthquake|p2a: Starmie', [/Garchomp/, /Terremoto/]],
  ['move rival', '|move|p2a: Starmie|Surf|p1a: Garchomp', [/Starmie/, /Surf/]],
  ['switch jugador', '|switch|p1a: Garchomp|Garchomp, L50, M|183/183', [/Garchomp/]],
  ['switch rival', '|switch|p2a: Starmie|Starmie, L50|100/100', [/Camila/, /Starmie/]],
  ['drag', '|drag|p1a: Gengar|Gengar, L50, M|120/120', [/Gengar/]],
  ['faint', '|faint|p2a: Starmie', [/Starmie/, /debilit/i]],
  ['supereffective', '|-supereffective|p2a: Starmie', [/eficaz/i]],
  ['resisted', '|-resisted|p2a: Starmie', [/poco eficaz/i]],
  ['crit', '|-crit|p2a: Starmie', [/crítico/i]],
  ['miss', '|-miss|p1a: Garchomp|p2a: Starmie', [/fall/i]],
  ['immune', '|-immune|p2a: Gengar', [/no afecta|inmune/i]],
  ['fail', '|-fail|p1a: Garchomp', [/fall|sin efecto|no tuvo/i]],
  ['status quemado', '|-status|p2a: Starmie|brn', [/quem/i]],
  ['status paralizado', '|-status|p2a: Starmie|par', [/paraliz/i]],
  ['status dormido', '|-status|p2a: Starmie|slp', [/dorm/i]],
  ['status envenenado', '|-status|p2a: Starmie|psn', [/envenen/i]],
  ['status gravemente envenenado', '|-status|p2a: Starmie|tox', [/envenen/i]],
  ['status congelado', '|-status|p2a: Starmie|frz', [/congel/i]],
  ['curestatus', '|-curestatus|p2a: Starmie|brn', [/cur|recuper|libr|despiert/i]],
  ['boost', '|-boost|p1a: Garchomp|atk|2', [/Ataque/i]],
  ['unboost', '|-unboost|p1a: Garchomp|def|1', [/Defensa/i]],
  ['weather lluvia', '|-weather|RainDance', [/lluvia/i]],
  ['weather sol', '|-weather|SunnyDay', [/sol/i]],
  ['weather arena', '|-weather|Sandstorm', [/arena/i]],
  ['weather granizo', '|-weather|Hail', [/granizo/i]],
  ['ability', '|-ability|p2a: Starmie|Intimidate|boost', [/Intimidación/]],
  ['item', '|-item|p1a: Garchomp|Life Orb', [/Vidasfera/]],
  ['enditem', '|-enditem|p1a: Garchomp|Sitrus Berry', [/Baya Zidra/]],
  ['cant parálisis', '|cant|p1a: Garchomp|par', [/paraliz/i]],
  ['cant recarga', '|cant|p1a: Garchomp|recharge', [/recarg/i]],
  ['mustrecharge', '|-mustrecharge|p1a: Garchomp', [/recarg/i]],
  ['turn', '|turn|5', [/5/]],
  ['win', '|win|Jugador', [/victoria|gan/i]],
  ['tie', '|tie', [/empate/i]],
  ['start confusión', '|-start|p1a: Garchomp|confusion', [/confus/i]],
  ['end confusión', '|-end|p1a: Garchomp|confusion', [/confus/i]],
  ['sidestart', '|-sidestart|p2: Rival|move: Stealth Rock', [/Trampa Rocas/]],
  ['activate', '|-activate|p1a: Garchomp|move: Protect', [/Protección/]],
  ['prepare', '|-prepare|p1a: Garchomp|Fly', [/Vuelo/]],
  ['hitcount', '|-hitcount|p2a: Starmie|3', [/3/]],
  ['ohko', '|-ohko', [/un golpe|KO/i]],
]

describe('translateLine: líneas con texto (UT-45)', () => {
  it.each(cases)('%s -> español con lo esencial', (_n, line, patterns) => {
    const out = tr(line)
    expect(out).not.toBeNull()
    for (const p of patterns) expect(out).toMatch(p)
  })

  it.each(cases)('%s -> sin ids, marcadores ni inglés', (_n, line) => {
    expect(clean(tr(line) ?? '')).toBe(true)
  })

  it('los puntos suspensivos son el carácter tipográfico, no tres puntos', () => {
    const line = tr('|-immune|p2a: Gengar')
    expect(line).toMatch(/…/)
    expect(line).not.toMatch(/\.\.\./)
  })

  it('un movimiento no deja su nombre inglés cuando hay traducción', () => {
    expect(tr('|move|p1a: Garchomp|Swords Dance|p1a: Garchomp')).not.toMatch(/Swords Dance/)
  })

  it('la habilidad no deja su nombre inglés', () => {
    expect(tr('|-ability|p2a: Starmie|Intimidate|boost')).not.toMatch(/Intimidate/)
  })

  // UT-260 (Jose, 03/12/2026): el megaevolucionado debilitado vuelve a su forma base con `[silent]`; no se anuncia.
  it('la vuelta silenciosa a la forma base al debilitarse no da mensaje; un cambio de forma normal, sí', () => {
    expect(tr('|detailschange|p1: Sceptile|Sceptile, L50, M|[silent]')).toBeNull()
    expect(tr('|-formechange|p2a: Garchomp|Garchomp|[silent]')).toBeNull()
    expect(tr('|-formechange|p2a: Garchomp|Garchomp-Mega')).toMatch(/ha cambiado de forma/)
  })

  // UT-257 (Jose, 28/11/2026): ya en +6 (o −6) el simulador manda 0 fases y el mensaje decía «ha subido».
  it('una característica que ya no puede subir o bajar más lo dice', () => {
    expect(tr('|-boost|p1a: Chandelure|spa|0')).toBe('¡El Ataque Especial de Chandelure ya no puede aumentar más!')
    expect(tr('|-unboost|p1a: Chandelure|def|0')).toBe('¡La Defensa de Chandelure ya no puede disminuir más!')
    expect(tr('|-boost|p1a: Chandelure|spa|1')).toBe('¡El Ataque Especial de Chandelure ha subido!')
  })

  it('una baya que sube una característica lo dice en el mensaje; otros objetos, el mensaje de siempre (decisión de Jose)', () => {
    expect(tr('|-enditem|p2a: Garchomp|Salac Berry|[eat]')).toBeNull()
    expect(tr('|-boost|p2a: Garchomp|spe|1|[from] item: Salac Berry')).toBe('¡La Baya Aslac ha subido la Velocidad del Garchomp de Camila!')
    expect(tr('|-boost|p1a: Garchomp|atk|2|[from] item: Weakness Policy')).toBe('¡El Ataque de Garchomp ha subido mucho!')
  })

  // Decisión de Jose (23/10/2026): «El Garchomp de Cintia…», como en N2/B2; «a el» y «de el» se contraen.
  it('los Pokémon rivales llevan artículo, con mayúscula al empezar la frase y contraído tras «a» y «de»', () => {
    expect(tr('|move|p2a: Starmie|Surf|p1a: Garchomp')).toMatch(/^¡El Starmie de Camila /)
    expect(tr('|faint|p2a: Starmie')).toMatch(/^¡El Starmie de Camila /)
    expect(tr('|-damage|p2a: Starmie|50/100|[from] Sandstorm')).toMatch(/ al Starmie de Camila!$/)
    expect(tr('|-boost|p2a: Starmie|atk|1')).toBe('¡El Ataque del Starmie de Camila ha subido!')
    expect(tr('|-boost|p1a: Garchomp|atk|1')).toBe('¡El Ataque de Garchomp ha subido!')
    expect(tr('|move|p1a: Garchomp|Earthquake|p2a: Starmie')).not.toMatch(/\bel Starmie|\bEl Starmie/)
  })

  // UT-85 · Drenadoras (27/10/2026, Jose).
  it('Drenadoras: «ha sido infectado» al sembrar y, con Muro Mágico, el aviso propio del motor', () => {
    expect(tr('|-start|p2a: Starmie|move: Leech Seed')).toBe('¡El Starmie de Camila ha sido infectado!')
    expect(tr('|-activate|p2a: Starmie|ability: Magic Guard|[leechseed]')).toBe('¡Muro Mágico protege al Starmie de Camila de Drenadoras!')
    expect(tr('|-activate|p1a: Garchomp|ability: Magic Guard|[leechseed]')).toBe('¡Muro Mágico protege a Garchomp de Drenadoras!')
  })

  // UT-279 · Canto Mortal (Jose, 25/12/2026): no salía la cuenta de fin de turno ni el aviso al usarlo.
  it('Canto Mortal: aviso al usarlo y la cuenta de cada fin de turno; la de la jugada, silenciada, no se repite', () => {
    expect(tr('|-fieldactivate|move: Perish Song')).toBe('¡Todos los Pokémon que han oído la canción se debilitarán en tres turnos!')
    expect(tr('|-start|p1a: Garchomp|perish3|[silent]')).toBeNull()
    expect(tr('|-start|p1a: Garchomp|perish3')).toBe('¡El contador de Canto Mortal de Garchomp ha bajado a 3!')
    expect(tr('|-start|p2a: Starmie|perish0')).toBe('¡El contador de Canto Mortal del Starmie de Camila ha bajado a 0!')
    expect(tr('|-fieldactivate|move: Fairy Lock')).toBeNull()
  })

  it('el objeto no deja su nombre inglés', () => {
    expect(tr('|-item|p1a: Garchomp|Life Orb')).not.toMatch(/Life Orb/)
  })

  // UT-156 (Jose, 06/11/2026): Bostezo acaba en silencio y solo se cuenta que se duerme.
  it('un fin de efecto silencioso no se cuenta (Bostezo, antes de dormirse)', () => {
    expect(tr('|-end|p2a: Starmie|move: Yawn|[silent]')).toBeNull()
  })

  // UT-155 (Jose, 06/11/2026): «ha obtenido» solo cuando lo recibe (Truco…); el resto, con su texto.
  it('objeto que se ve o cambia de manos: Globo Helio al salir, Cacheo, robo, recuperado y recibido', () => {
    expect(tr('|-item|p2a: Starmie|Air Balloon')).toBe('¡El Starmie de Camila flota gracias a su Globo Helio!')
    expect(tr('|-item|p2a: Starmie|Leftovers|[from] ability: Frisk|[of] p1a: Garchomp')).toBe('¡Cacheo de Garchomp ha detectado Restos!')
    expect(tr('|-item|p1a: Garchomp|Leftovers|[from] move: Thief|[of] p2a: Starmie')).toBe('¡Garchomp le ha robado Restos al Starmie de Camila!')
    expect(tr('|-item|p1a: Garchomp|Sitrus Berry|[from] ability: Harvest')).toBe('¡Garchomp ha recuperado Baya Zidra!')
    expect(tr('|-item|p1a: Garchomp|Leftovers|[from] move: Trick')).toBe('¡Garchomp ha obtenido Restos!')
  })
})

describe('translateLine: líneas sin texto o descartadas', () => {
  it.each([
    ['-message', '|-message|Garchomp lost the battle'],
    ['-hint', '|-hint|Some hint text'],
    ['raw', '|raw|<div class="infobox">x</div>'],
    ['debug', '|debug|foo bar'],
    ['split', '|split|p1'],
  ])('descarta %s', (_n, line) => {
    expect(tr(line)).toBeNull()
  })

  it.each([
    ['vacía', '|'],
    ['upkeep', '|upkeep'],
    ['t:', '|t:|1792342230'],
    ['player', '|player|p1|Jugador||'],
    ['teamsize', '|teamsize|p1|6'],
    ['gametype', '|gametype|singles'],
    ['gen', '|gen|5'],
    ['tier', '|tier|[Gen 5] Custom Game'],
    ['start', '|start'],
    ['-damage solo barra', '|-damage|p2a: Starmie|50/100'],
  ])('%s no produce texto sucio', (_n, line) => {
    const out = tr(line)
    expect(out === null || clean(out)).toBe(true)
  })
})

describe('translateLine: robustez', () => {
  it('un tipo de mensaje desconocido da un texto genérico en español, sin filtrar el tipo', () => {
    const out = tr('|-foobar|p1a: Garchomp|xyz')
    expect(out).toEqual(expect.any(String))
    expect(out).not.toMatch(/foobar|xyz|\|/)
  })

  it('el texto genérico no está vacío', () => {
    expect((tr('|-foobar|p1a: Garchomp|xyz') ?? '').length).toBeGreaterThan(0)
  })

  it('una especie sin traducción no deja marcadores de lado', () => {
    expect(tr('|faint|p2a: Desconocidomon') ?? '').not.toMatch(/p2a/)
  })

  it('un movimiento sin traducción no filtra tuberías', () => {
    expect(tr('|move|p1a: Garchomp|Frustration|p2a: Starmie') ?? '').not.toMatch(/\|/)
  })

  it('una línea con campos de menos no lanza', () => {
    expect(() => tr('|move|p1a: Garchomp')).not.toThrow()
  })

  it('una línea vacía de texto no lanza', () => {
    expect(() => tr('')).not.toThrow()
  })

  it('un apodo con HTML se devuelve como texto plano (no se interpreta ni se elimina)', () => {
    const out = tr('|faint|p2a: <b>x</b>') ?? ''
    expect(out).not.toMatch(/\|/)
  })

  it('translateLines descarta los null y conserva el orden', () => {
    const out = translateLines(['|raw|x', '|move|p1a: Garchomp|Earthquake|p2a: Starmie', '|debug|y', '|faint|p2a: Starmie'], ctx)
    expect(out).toHaveLength(2)
    expect(out[0]).toMatch(/Terremoto/)
  })
})

describe('introducción (UT-47, RF-53)', () => {
  const intro = (over = {}) => introLines({ trainer: { nameEs: 'Camila', category: 'leader', gender: 'F', ...over } as any, rivalLead: 'Starmie', playerLead: 'Garchomp' })

  it('primera línea: "¡La Líder Camila te desafía!"', () => {
    expect(intro()[0]).toBe('¡La Líder Camila te desafía!')
  })

  it('campeón masculino: "¡El Campeón Rojo te desafía!"', () => {
    expect(intro({ nameEs: 'Rojo', category: 'champion', gender: 'M' })[0]).toBe('¡El Campeón Rojo te desafía!')
  })

  it('líder masculino: "¡El Líder Brock te desafía!"', () => {
    expect(intro({ nameEs: 'Brock', category: 'leader', gender: 'M' })[0]).toBe('¡El Líder Brock te desafía!')
  })

  it('campeona femenina: "¡La Campeona Cintia te desafía!"', () => {
    expect(intro({ nameEs: 'Cintia', category: 'champion', gender: 'F' })[0]).toBe('¡La Campeona Cintia te desafía!')
  })

  it('segunda línea: "¡Camila saca a Starmie!"', () => {
    expect(intro()[1]).toBe('¡Camila saca a Starmie!')
  })

  it('tercera línea: envío del inicial del jugador', () => {
    expect(intro()[2]).toMatch(/Garchomp/)
  })

  it('son exactamente 3 líneas', () => {
    expect(intro()).toHaveLength(3)
  })

  it('ninguna línea de la introducción contiene inglés ni marcadores', () => {
    expect(intro().every(clean)).toBe(true)
  })
})


describe('preparación de movimientos Gen 7 (protocolo del motor)', () => {
  it.each([
    ['move: Beak Blast', '¡Garchomp empieza a calentar su pico!'],
    ['move: Shell Trap', '¡Garchomp ha preparado una trampa!'],
    ['move: Magic Coat', '¡Garchomp se ha cubierto con una capa mágica!'],
    ['Snatch', '¡Garchomp espera a que su rival haga un movimiento!'],
  ])('traduce -singleturn de %s', (effect, expected) => {
    expect(tr(`|-singleturn|p1a: Garchomp|${effect}`)).toBe(expected)
  })
  it('anuncia la quemadura por contacto mientras se calienta el pico', () => {
    const messages = translateLines([
      '|-singleturn|p1a: Garchomp|move: Beak Blast',
      '|-status|p2a: Starmie|brn',
    ], ctx)
    expect(messages).toHaveLength(2)
    expect(messages[1]).toMatch(/Starmie.*quemad/i)
  })
  it.each(['move: Follow Me', 'Helping Hand', 'move: Instruct', 'Mat Block', 'Quick Guard', 'move: Rage Powder', 'Wide Guard'])('traduce el resto de avisos de un turno presentes en el pool: %s', effect => {
    const translated = translateLine(`|-singleturn|p1a: Garchomp|${effect}`, { ...ctx, names: arbolNames })
    const id = effect.replace('move: ', '').toLowerCase().replace(/ /g, '')
    expect(translated).toContain(arbolNames.moves[id as keyof typeof arbolNames.moves])
    expect(translated).not.toContain('|')
  })
  it('Respiro no duplica el mensaje de recuperación', () => {
    expect(tr('|-singleturn|p1a: Garchomp|move: Roost')).toBeNull()
  })
})
