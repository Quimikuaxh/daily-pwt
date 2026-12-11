import { es } from './es'

/**
 * Textos del Daily Battle Tree. Aparte de `es.ts`, como los de la Torre (`esTower.ts`): solo los importan las pantallas del Árbol,
 * que se cargan en diferido, y así no pesan en la ruta crítica de Hoy (E2E-21, presupuesto de 230 KB gzip).
 */
export const esArbol = {
  /** Rótulos de tipo de las píldoras USUM, en mayúsculas como en el juego. */
  typePills: {
    Water: 'AGUA', Fairy: 'HADA', Ice: 'HIELO', Normal: 'NORMAL', Fire: 'FUEGO', Grass: 'PLANTA', Dark: 'SINIESTRO', Dragon: 'DRAGÓN',
    Ground: 'TIERRA', Fighting: 'LUCHA', Flying: 'VOLADOR', Psychic: 'PSÍQUICO', Bug: 'BICHO', Rock: 'ROCA', Ghost: 'FANTASMA',
    Steel: 'ACERO', Electric: 'ELÉCTRICO', Poison: 'VENENO',
  } as Record<string, string>,
  title: 'Daily Battle Tree',
  beta: '(beta)',
  backToPwt: 'Volver al PWT',
  rivalToday: 'Tu rival de hoy',
  venue: 'Árbol de Combate',
  rivalTeam: 'Equipo rival',
  hideRivalDetails: 'Ocultar movimientos y objetos del rival',
  showRivalDetails: 'Ver movimientos y objetos del rival',
  yourTeam: 'Tu equipo',
  victory: 'Victoria',
  defeat: 'Derrota',
  wonAgainst: (trainer: string) => `¡Has ganado a ${trainer}!`,
  forfeited: 'Te has rendido.',
  turnLimit: 'Se ha alcanzado el límite de turnos.',
  lost: 'Has perdido el combate.',
  finalTeam: 'Tu equipo al terminar',
  memberStatus: (name: string, fainted: boolean) => `${name}: ${fainted ? 'debilitado' : 'en pie'}`,
  itemLabel: 'Objeto',
  abilityLabel: 'Habilidad',
  noDescription: 'Sin descripción disponible.',
  statLabels: Object.values(es.today.statNames),
  moveStats: (category: string | null, power: string, accuracy: string) => `${category ?? ''} · Pot. ${power} · Prec. ${accuracy}`,
  selectedLead: 'Sale primero',
  selectLead: 'Sacar primero',
  battleField: 'Campo de combate del Árbol',
  megaEvolution: 'Megaevolución',
  zMove: 'Movimiento Z',
  trainerClass: (gender: 'M' | 'F') => gender === 'F' ? 'Entrenadora' : 'Entrenador',
  introChallenge: (trainerClass: string, name: string) => `¡${trainerClass} ${name} te desafía!`,
  introSends: (trainerClass: string, name: string, pokemon: string) => `¡${trainerClass} ${name} saca a ${pokemon}!`,
  closeDescription: 'Cerrar descripción',
  zUnavailable: 'Este movimiento no tiene un movimiento Z disponible.',
}
