import { presentedActiveIndex } from '../../../battle/presented'
import type { BattleTeamSet } from '../battleTypes'
import type { BattleRequest, BattleView, MonView, RequestPokemon } from '../../../battle/protocol'
import { battleIdentity, parseBattleIdentity } from '../../../battle/identity'
import { isFaintedCondition } from '../../../battle/condition'
import { calcStats, natureEffect } from '../../../core/stats'
import { toId } from '../../../core/id'
import type { GameData, StatsTable } from '../../../core/types'
import { es } from '../../../i18n/es'
import { moveModel, STAT_KEYS, type MoveModel } from '../../today/cardModel'

export type PartyMove = MoveModel & { pp: number | null; basePower: number }

export type PartyMember = {
  /** Posición en `request.side.pokemon`, empezando en 1 (lo que espera `choose`). */
  slot: number
  speciesId: string
  /** Id del sprite y del icono (`landorus-therian`), distinto de `speciesId` (`landorustherian`) en las formas. */
  spriteId: string
  name: string
  level: number
  gender: 'M' | 'F' | null
  hp: number
  maxHp: number
  hpPercent: number
  /** Rival: sus PS solo se conocen en porcentaje (como en su caja de PS); `hp` es entonces el porcentaje y `maxHp` 100. */
  hpPercentOnly: boolean
  status: string | null
  fainted: boolean
  active: boolean
  /** Se puede mandar al combate: ni debilitado ni ya en el campo. */
  canSendOut: boolean
  types: { id: string; label: string }[]
  /** Id del objeto que lleva ahora (clave de su descripción; '' sin objeto). */
  itemId: string
  itemName: string
  abilityName: string
  /** Id de la habilidad (clave de las descripciones). */
  abilityId: string
  natureName: string
  evolutions?: readonly { species: string; name: string; requirement: string }[]
  natureUp: keyof StatsTable | null
  natureDown: keyof StatsTable | null
  stats: StatsTable
  moves: PartyMove[]
}

const CONDITION = /^(\d+)(?:\/(\d+))?(?:\s+(\w+))?/

function parseCondition(pokemon: RequestPokemon): { hp: number; maxHp: number; status: string | null; fainted: boolean } {
  const fainted = isFaintedCondition(pokemon.condition)
  const match = CONDITION.exec(pokemon.condition.trim())
  const maxHp = Number(match?.[2] ?? 0)
  const status = match?.[3] && match[3] !== 'fnt' ? match[3] : null
  return { hp: fainted ? 0 : Number(match?.[1] ?? 0), maxHp, status: fainted ? null : status, fainted }
}

/** "Garchomp, L50, M" -> M. El género solo viene si la especie lo tiene. */
const genderOf = (details: string): 'M' | 'F' | null => {
  const flag = details.split(',').map((part) => part.trim()).find((part) => part === 'M' || part === 'F')
  return flag === 'M' || flag === 'F' ? flag : null
}

const levelOf = (details: string): number => Number(/L(\d+)/.exec(details)?.[1] ?? 50)

/** Movimiento de la pantalla de datos: el de la tarjeta (Poder Oculto con su tipo y potencia reales) con los PP llenos, potencia y categoría. */
export function partyMove(moveId: string, data: GameData, ivs: StatsTable | undefined, hiddenPowerPower?: number): PartyMove {
  const model = moveModel(moveId, data, ivs, hiddenPowerPower)
  const dexMove = data.dex.moves[moveId]
  return { ...model, pp: model.maxPp, basePower: Number(model.power) || 0, category: dexMove?.category ?? null }
}

/** Movimientos con los PP que le quedan según la vista del combate (llenos si aún no hay vista). */
function partyMoves(moveIds: readonly string[], data: GameData, viewMon: MonView | undefined, ivs: StatsTable | undefined, hiddenPowerPower?: number): PartyMove[] {
  return moveIds.map((moveId, index) => {
    const slot = viewMon?.moves?.[index]
    const full = partyMove(moveId, data, ivs, hiddenPowerPower)
    return slot ? { ...full, pp: slot.pp, maxPp: slot.maxPp } : full
  })
}

const STAT_FROM_REQUEST: Record<keyof StatsTable, string> = { hp: 'hp', atk: 'atk', def: 'def', spa: 'spa', spd: 'spd', spe: 'spe' }

/**
 * Habilidad que tiene en combate: la del set si su forma actual puede tenerla; si no (una mega: Charizard-Mega-X solo tiene Garra Dura), la
 * de la forma. Con los datos de 5.ª, sin megas, siempre es la del set.
 */
function formeAbility(species: { abilities?: readonly string[] }, setAbility: string): string {
  const abilities = species.abilities ?? []
  return abilities.length === 0 || abilities.includes(setAbility) ? setAbility : abilities[0]
}

/**
 * Los 6 Pokémon del jugador en el orden del simulador (el mismo que usan los botones de cambio), con sus datos reales a Nv. 50.
 * El objeto es el que lleva en ese momento (la vista: cambia con Truco, Desarme o al gastarlo). Habilidad, naturaleza y movimientos salen
 * del set resuelto del reto (`team`); si el set no está (no ocurre en una partida real)
 * se cae a lo que trae el propio request del simulador.
 */
export function partyMembers(request: BattleRequest | null, view: BattleView | null, data: GameData, team: readonly BattleTeamSet[]): PartyMember[] {
  const pokemon = request?.side.pokemon ?? []
  return pokemon.flatMap((member, index) => {
    const speciesId = toId(member.details.split(',')[0])
    const identity = parseBattleIdentity(member.ident.split(': ')[1] ?? '')
    // Sin índice (equipo sin especies repetidas), el set se busca por la especie de la identidad, que no cambia: tras megaevolucionar,
    // `details` trae la mega (`garchompmega`) y con ella el panel perdía estadísticas, objeto y movimientos (Jose, 16/12/2026).
    const baseId = identity.species || speciesId
    const matches = (species: string) => species === baseId || species === speciesId
    const set = identity.teamIndex === undefined ? team.find((candidate) => matches(candidate.species)) : team[identity.teamIndex]
    const viewMon = view?.player.team.find(mon => identity.teamIndex === undefined
      ? matches(mon.species) : mon.teamIndex === identity.teamIndex)
    // La petición del simulador no recoge los cambios de forma pasajeros (Castform, Cherrim, Modo Daruma, Meloetta Danza): la forma sale
    // de la vista, como en el panel del rival, para el icono, los tipos, las estadísticas y la habilidad (Jose, 15/12/2026).
    const species = (viewMon?.forme ? data.dex.species[viewMon.forme] : undefined) ?? data.dex.species[speciesId]
    if (!species) return []
    const condition = parseCondition(member)
    const level = levelOf(member.details)
    const nature = set?.nature ?? ''
    const natureEffects = natureEffect(nature)
    const requestStats = member.stats
    const stats = set
      ? calcStats(species.baseStats, set.ivs, set.evs, set.nature, level)
      : ({ hp: condition.maxHp, ...Object.fromEntries(STAT_KEYS.filter((key) => key !== 'hp').map((key) => [key, requestStats?.[STAT_FROM_REQUEST[key]] ?? 0])) } as StatsTable)
    // El que lleva ahora (Truco, Desarme, bayas…); sin vista, el del set.
    const itemId = viewMon?.item ?? set?.item ?? member.item ?? ''
    const abilityId = formeAbility(species, set?.ability ?? member.baseAbility ?? '')
    // Debilitado, el simulador manda «0 fnt» sin PS máximos: se toman de las estadísticas.
    const maxHp = condition.maxHp || stats.hp
    return [
      {
        slot: index + 1,
        speciesId,
        spriteId: species.spriteId,
        name: data.names.species[speciesId] ?? set?.nameEs ?? species.name,
        level,
        gender: genderOf(member.details),
        hp: condition.hp,
        maxHp,
        hpPercent: maxHp > 0 ? Math.round((100 * condition.hp) / maxHp) : 0,
        hpPercentOnly: false,
        status: condition.status,
        fainted: condition.fainted,
        active: member.active,
        canSendOut: !condition.fainted && !member.active,
        types: (viewMon?.types ?? species.types).map((typeName) => ({ id: typeName, label: data.names.types[typeName] ?? typeName })),
        itemId,
        itemName: itemNameOf(itemId, data),
        abilityName: data.names.abilities[abilityId] ?? es.log.unknownAbility,
        abilityId,
        natureName: (es.battle.summary.natures as Record<string, string>)[nature] ?? nature,
        natureUp: natureEffects?.up ?? null,
        natureDown: natureEffects?.down ?? null,
        stats,
        moves: partyMoves(set?.moves ?? member.moves ?? [], data, viewMon, set?.ivs, set?.hiddenPowerPower),
      },
    ]
  })
}

/**
 * Visor de repeticiones (F5): las repeticiones no guardan la petición del simulador, de donde salen las placas del jugador. Se monta una
 * equivalente con la vista grabada (mismo orden, PS reales, estado y activo); nivel y género, del set.
 */
export function requestFromView(view: BattleView | null, team: readonly BattleTeamSet[], data?: GameData): BattleRequest | null {
  if (!view) return null
  return {
    side: {
      name: '',
      id: 'p1',
      pokemon: view.player.team.map((mon, index) => {
        const set = mon.teamIndex === undefined ? team.find((candidate) => candidate.species === mon.species) : team[mon.teamIndex]
        const condition = mon.fainted ? '0 fnt' : `${mon.hp ?? 0}/${mon.maxHp ?? 0}${mon.status ? ` ${mon.status}` : ''}`
        // La mega (y la regresión primigenia) cambia la especie del set; los paneles laterales salen de aquí y la necesitan para la
        // habilidad, los tipos y las estadísticas (Jose, 11/12/2026: Scizor mega con la habilidad del normal). Los cambios de forma
        // pasajeros (Modo Daruma, Castform…) siguen con la especie del set: `partyMembers` toma su forma de la vista.
        const species = mon.forme && /-(Mega|Primal)/.test(data?.dex.species[mon.forme]?.name ?? '') ? mon.forme : mon.species
        return { ident: `p1: ${battleIdentity(mon.species, mon.teamIndex)}`, details: `${species}, L${set?.level ?? 50}${set?.gender ? `, ${set.gender}` : ''}`, condition, active: view.player.active === index }
      }),
    },
  }
}

/**
 * Equipo del rival para consultarlo (botón RIVAL; decisiones de Jose del 22/10/2026): los 6 en el orden del motor, con su set completo
 * (Hoy ya lo enseña), PS en porcentaje y los PP que le quedan a cada movimiento.
 */
export function rivalMembers(view: BattleView | null, data: GameData, team: readonly BattleTeamSet[]): PartyMember[] {
  return team.flatMap((set, index) => {
    const mon = view?.rival.team[index]
    // Tras megaevolucionar (Gen 7), tipos, estadísticas y habilidad son los de la forma (Jose, 10/12/2026); el nombre sigue siendo el del set.
    const species = data.dex.species[mon?.forme ?? set.species] ?? data.dex.species[set.species]
    if (!species) return []
    const abilityId = formeAbility(species, set.ability)
    const fainted = mon?.fainted ?? false
    const hpPercent = fainted ? 0 : mon?.hpPercent ?? 100
    const natureEffects = natureEffect(set.nature)
    return [
      {
        slot: index + 1,
        speciesId: set.species,
        spriteId: species.spriteId,
        name: data.names.species[set.species] ?? set.nameEs ?? species.name,
        level: set.level,
        gender: set.gender ?? null,
        hp: hpPercent,
        maxHp: 100,
        hpPercent,
        hpPercentOnly: true,
        status: fainted ? null : mon?.status ?? null,
        fainted,
        // Con Ilusión, «en combate» es el que imita, para no descubrir al real (Jose, 17/11/2026).
        active: view ? presentedActiveIndex(view.rival) === index : false,
        canSendOut: false,
        types: (mon?.types ?? species.types).map((typeName) => ({ id: typeName, label: data.names.types[typeName] ?? typeName })),
        itemId: mon?.item ?? set.item,
        itemName: itemNameOf(mon?.item ?? set.item, data),
        abilityName: data.names.abilities[abilityId] ?? es.log.unknownAbility,
        abilityId,
        natureName: (es.battle.summary.natures as Record<string, string>)[set.nature] ?? set.nature,
        natureUp: natureEffects?.up ?? null,
        natureDown: natureEffects?.down ?? null,
        stats: calcStats(species.baseStats, set.ivs, set.evs, set.nature, set.level),
        moves: partyMoves(set.moves, data, mon, set.ivs, set.hiddenPowerPower),
      },
    ]
  })
}

const itemNameOf = (itemId: string, data: GameData): string => data.names.items[itemId] ?? (itemId ? es.log.unknownItem : es.battle.summary.noItem)

/** PS de un miembro como texto: «97/152» los propios; «64 %» los del rival. */
export const memberHpText = (member: Pick<PartyMember, 'hp' | 'maxHp' | 'hpPercentOnly'>): string =>
  member.hpPercentOnly ? es.battle.percent(member.hp) : es.battle.hpValues(member.hp, member.maxHp)

/** Texto de estado de un miembro para lectores de pantalla y para el rótulo bajo el panel. */
export function memberStateLabel(member: PartyMember): string {
  if (member.fainted) return es.battle.party.fainted
  const status = member.status ? (es.battle.status as Record<string, string>)[member.status] : undefined
  if (status) return status
  return member.active ? es.battle.party.inBattle : ''
}

export { STAT_KEYS }
