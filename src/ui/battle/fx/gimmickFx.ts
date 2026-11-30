/** Contrato ligero de Gen 7: la cola puede consultar los tiempos sin cargar los pintores (DEC-115). */
export const MEGA_FX_ID = 'gimmick:mega'
export const Z_POWER_FX_ID = 'gimmick:zpower'
export const MEGA_FX_MS = 1800
export const Z_POWER_FX_MS = 900
export const Z_MOVE_FX_MS = 2400

/** IDs del simulador; los Z físicos y especiales de un tipo comparten ID y puesta en escena. */
export const Z_MOVE_TYPES: Readonly<Record<string, string>> = {
  breakneckblitz: 'Normal', infernooverdrive: 'Fire', hydrovortex: 'Water', bloomdoom: 'Grass',
  gigavolthavoc: 'Electric', subzeroslammer: 'Ice', alloutpummeling: 'Fighting', aciddownpour: 'Poison',
  tectonicrage: 'Ground', supersonicskystrike: 'Flying', shatteredpsyche: 'Psychic', savagespinout: 'Bug',
  continentalcrush: 'Rock', neverendingnightmare: 'Ghost', devastatingdrake: 'Dragon', blackholeeclipse: 'Dark',
  corkscrewcrash: 'Steel', twinkletackle: 'Fairy', sinisterarrowraid: 'Ghost', splinteredstormshards: 'Rock',
  clangoroussoulblaze: 'Dragon',
}

export function gimmickFxDuration(id: string): number | null {
  if (id === MEGA_FX_ID) return MEGA_FX_MS
  if (id === Z_POWER_FX_ID) return Z_POWER_FX_MS
  return Z_MOVE_TYPES[id] ? Z_MOVE_FX_MS : null
}

/** `-mega` y `-zpower` no son movimientos: usan el mismo canal, apuntando siempre al usuario. */
export function gimmickFxCue(line: string): { moveId: string; user: 'player' | 'rival'; target: 'player' | 'rival' } | null {
  const [, command, actor = ''] = line.split('|')
  const moveId = command === '-mega' ? MEGA_FX_ID : command === '-zpower' ? Z_POWER_FX_ID : null
  const side = /^p([12])a:/.exec(actor)?.[1]
  if (!moveId || !side) return null
  const user = side === '1' ? 'player' : 'rival'
  return { moveId, user, target: user }
}
