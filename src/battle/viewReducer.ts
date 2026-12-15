import type { BattleView, MonView, SideView } from './protocol'
import { isFaintedCondition } from './condition'
import { parseBattleIdentity } from './identity'
import { toId } from '../core/id'
import { applyFieldLine } from './fieldState'

export type ViewAction = { type: 'lines'; lines: string[] } | { type: 'snapshot'; view: BattleView }


/** Porcentaje que muestra el simulador al rival (HP Percentage Mod): nunca 0 si vive, nunca 100 si le falta algo. */
export function hpPercentOf(hp: number, maxHp: number): number {
  if (hp <= 0) return 0
  const percent = Math.ceil((100 * hp) / maxHp)
  return percent === 100 && hp < maxHp ? 99 : percent
}

type Condition = { hp: number; maxHp: number; fainted: boolean; status: string | null }

/** "183/183", "40/100 par" o "0 fnt". */
function parseCondition(text: string | undefined): Condition | null {
  if (!text) return null
  const match = /^(\d+)(?:\/(\d+))?(?: (\w+))?/.exec(text.trim())
  if (!match) return null
  if (isFaintedCondition(text)) return { hp: 0, maxHp: Number(match[2] ?? 0), fainted: true, status: null }
  return { hp: Number(match[1]), maxHp: Number(match[2] ?? 0), fainted: false, status: match[3] ?? null }
}

// Son los movimientos que ocultan al usuario, según isSemiInvulnerable del simulador.
const VANISH_MOVES = new Set(['fly', 'bounce', 'dive', 'dig', 'phantomforce', 'shadowforce', 'skydrop'])

type Target = { side: 'player' | 'rival'; name: string }

/** "p2a: Snorlax" -> rival, snorlax. */
function parseTarget(text: string | undefined): Target | null {
  const match = /^p([12])[a-c]?: (.*)$/.exec(text ?? '')
  if (!match) return null
  return { side: match[1] === '1' ? 'player' : 'rival', name: match[2] }
}

function indexOfMon(side: SideView, speciesId: string, preferBench: boolean): number {
  const identity = parseBattleIdentity(speciesId)
  if (identity.teamIndex !== undefined) return side.team.findIndex(mon => mon.teamIndex === identity.teamIndex && mon.species === identity.species)
  const matches = side.team.flatMap((mon, index) => (mon.species === identity.species ? [index] : []))
  if (matches.length <= 1) return matches[0] ?? -1
  const alive = matches.filter((index) => !side.team[index].fainted)
  if (preferBench) return alive.find((index) => index !== side.active) ?? alive[0] ?? matches[0]
  return alive.find((index) => index === side.active) ?? alive[0] ?? matches[0]
}

function applyCondition(side: SideView, mon: MonView, condition: Condition, isPlayer: boolean): void {
  mon.fainted = condition.fainted
  if (condition.status) mon.status = condition.status
  if (condition.fainted) mon.status = null
  if (isPlayer) {
    mon.hp = condition.hp
    if (condition.maxHp > 0) mon.maxHp = condition.maxHp
    mon.hpPercent = hpPercentOf(mon.hp, mon.maxHp ?? condition.maxHp)
  } else {
    mon.hpPercent = condition.fainted ? 0 : condition.maxHp === 100 ? condition.hp : hpPercentOf(condition.hp, condition.maxHp || 100)
  }
  side.remaining = side.team.filter((member) => !member.fainted).length
}

function lineMon(view: BattleView, identity: string | undefined): MonView | undefined {
  const target = parseTarget(identity)
  if (!target) return undefined
  const side = view[target.side]
  return side.team[indexOfMon(side, target.name, false)]
}

function applyLine(view: BattleView, line: string): void {
  const fields = line.split('|')
  const type = fields[1]
  if (view.field) applyFieldLine(view.field, line)

  switch (type) {
    case 'detailschange':
    case '-formechange': {
      // La identidad del set no cambia: la forma visual se aplica al presentar la línea, después de la esfera mega.
      const mon = lineMon(view, fields[2])
      const forme = toId((fields[3] ?? '').split(',')[0])
      if (mon && forme) mon.forme = forme
      return
    }
    case '-prepare': {
      const move = toId(fields[3] ?? '')
      if (!VANISH_MOVES.has(move)) return
      const mon = lineMon(view, fields[2])
      if (mon) mon.semiInvulnerable = true
      const lifted = move === 'skydrop' ? lineMon(view, fields[4]) : undefined
      if (lifted) lifted.semiInvulnerable = true
      return
    }
    case 'move':
    case 'cant': {
      const mon = lineMon(view, fields[2])
      if (mon?.semiInvulnerable) delete mon.semiInvulnerable
      if (type === 'move' && toId(fields[3] ?? '') === 'skydrop') {
        const lifted = lineMon(view, fields[4])
        if (lifted?.semiInvulnerable) delete lifted.semiInvulnerable
      }
      return
    }
    case '-enditem': {
      // Hierba Única resuelve el ataque en el mismo turno.
      if (toId(fields[3] ?? '') === 'powerherb') {
        const mon = lineMon(view, fields[2])
        if (mon?.semiInvulnerable) delete mon.semiInvulnerable
      }
      return
    }
    case 'turn':
      view.turn = Number(fields[2])
      return
    case '-weather': {
      const weather = toId(fields[2] ?? '')
      const next = weather === '' || weather === 'none' ? null : weather
      // Clima nuevo: sus turnos llegan con la instantánea del final del update.
      if (next !== view.weather) view.weatherTurns = null
      view.weather = next
      return
    }
    case 'switch':
    case 'drag': {
      const target = parseTarget(fields[2])
      if (!target) return
      const side = view[target.side]
      const detailsSpecies = toId((fields[3] ?? '').split(',')[0])
      const index = indexOfMon(side, parseBattleIdentity(target.name).teamIndex !== undefined ? target.name : detailsSpecies || target.name, true)
      if (index < 0) return
      // El que se va pierde el sustituto (con Relevo pasa al nuevo: lo trae la instantánea del final del turno).
      const previous = side.active !== null ? side.team[side.active] : undefined
      if (previous) {
        delete previous.substitute
        delete previous.semiInvulnerable
        delete previous.types
      }
      side.active = index
      const condition = parseCondition(fields[4])
      if (condition) applyCondition(side, side.team[index], condition, target.side === 'player')
      return
    }
    case 'faint': {
      const target = parseTarget(fields[2])
      if (!target) return
      const side = view[target.side]
      const index = indexOfMon(side, target.name, false)
      if (index < 0) return
      delete side.team[index].substitute
      delete side.team[index].semiInvulnerable
      applyCondition(side, side.team[index], { hp: 0, maxHp: 0, fainted: true, status: null }, target.side === 'player')
      return
    }
    case '-damage':
    case '-heal':
    case '-sethp': {
      const target = parseTarget(fields[2])
      const condition = parseCondition(fields[3])
      if (!target || !condition) return
      const side = view[target.side]
      const index = indexOfMon(side, target.name, false)
      if (index < 0) return
      applyCondition(side, side.team[index], condition, target.side === 'player')
      return
    }
    case '-start':
    case '-end': {
      const effect = toId((fields[3] ?? '').replace(/^move:\s*/, ''))
      // Cambio de tipo (Mutatipo, Cambio Color, Anegar…): `-start|POKÉMON|typechange|Ice/Flying`.
      if (type === '-start' && effect === 'typechange') {
        const mon = lineMon(view, fields[2])
        const types = (fields[4] ?? '').split('/').filter(Boolean)
        if (mon && types.length) mon.types = types
        return
      }
      if (type === '-end' && effect === 'skydrop') {
        const lifted = lineMon(view, fields[2])
        if (lifted?.semiInvulnerable) delete lifted.semiInvulnerable
        return
      }
      // Sustituto: el muñeco aparece y se va con su mensaje.
      if (effect !== 'substitute') return
      const target = parseTarget(fields[2])
      if (!target) return
      const side = view[target.side]
      const index = indexOfMon(side, target.name, false)
      if (index < 0) return
      if (type === '-start') side.team[index].substitute = true
      else delete side.team[index].substitute
      return
    }
    case '-status':
    case '-curestatus': {
      const target = parseTarget(fields[2])
      if (!target) return
      const side = view[target.side]
      const index = indexOfMon(side, target.name, false)
      if (index < 0) return
      side.team[index].status = type === '-status' ? fields[3] ?? null : null
      return
    }
    default:
  }
}

/** Aplica al estado de la vista las líneas del registro (para animar) o lo sustituye por la instantánea autoritativa (DEC-10). Puro. */
export function viewReducer(view: BattleView, action: ViewAction): BattleView {
  if (action.type === 'snapshot') return structuredClone(action.view)
  const next = structuredClone(view)
  for (const line of action.lines) applyLine(next, line)
  return next
}
