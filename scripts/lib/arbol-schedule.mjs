/**
 * Calendario de la bolsa del Árbol: los 14 originales desde el día 0 y la bolsa ampliada, sin los retirados, desde `rosterExpansionDay`
 * (DEC-131 y DEC-135). El primer ciclo conserva a los retirados para no volver a barajar retos ya publicados.
 */
export const arbolRosterSchedule = (rules) => [
  { fromDayIndex: 0, trainerIds: rules.legacyTrainerIds },
  { fromDayIndex: rules.rosterExpansionDay, trainerIds: rules.trainerIds.filter((id) => !(id in rules.retiredSubstitutes)) },
]
