/**
 * Fecha de lanzamiento (día #1), fijada por Jose el 23/10/2026. Cambiarla cambia los retos ya publicados (README, «Lanzamiento»).
 * Vive en core/ porque core/ no puede importar fuera de sí mismo (test de aislamiento);
 * se edita aquí y src/config.ts lo reexporta.
 */
export const LAUNCH_DATE = '2026-10-24'

/**
 * Apertura del lanzamiento: en el primer ciclo de la bolsa, cada entrenador de esta lista pasa al día de su posición (#1, #2…) y quien
 * estaba ahí ocupa su hueco; así cada uno sigue saliendo una vez por ciclo (DEC-03, `bag.ts`). Misty de #1 (Jose, 23/10/2026); el 27/10/2026,
 * al repartir campeones y regiones (DEC-62), se fijan los cuatro ya publicados (#1 a #4) para que no cambien.
 */
export const LAUNCH_OPENING: readonly string[] = ['misty', 'fredo', 'anton', 'mirto']

/**
 * Desde este día se generan los equipos del jugador con las reglas del 28/10/2026 (decisiones de Jose): RF-12b, sin dos formas de la misma
 * especie (Thundurus y Thundurus-Therian), y RF-13d, suma de estadísticas base entre la del rival − 180 y la del rival + 240 (en vez de
 * RF-13b, ≥ 3060). Los retos anteriores ya publicados se quedan como estaban. Al desplegar, debe ser el día siguiente al despliegue: un
 * día ya publicado que cambie de reglas cambia su equipo.
 */
export const TEAM_RULES_2_FROM = '2026-10-29'

/**
 * Desde este día se aplica la ventana de BST_WINDOW_2. Fija la fecha al día siguiente del despliegue para conservar
 * los retos ya publicados.
 */
export const BST_WINDOW_2_FROM = '2026-11-10'

/**
 * Desde este día cada Pokémon del reto (del jugador y del rival) tiene género, con la proporción de su especie (Jose, 03/11/2026); los sin
 * género (Metagross), ninguno. Cuenta en el combate (Atracción, Rivalidad…). Adelantado al mismo día del despliegue, el 03/11/2026, por
 * decisión de Jose (cambia el reto de ese día para quien aún no lo había jugado); los anteriores no cambian.
 */
export const GENDERS_FROM = '2026-11-03'

/**
 * Desde este día el equipo del jugador ya no sale de los sets del PWT sin sinergia (Jose, 04/11/2026; DEC-79): los marcados con
 * `quality:no-synergy` en `data/player-sets.json` (regla en `scripts/lib/set-synergy.mjs`). De Smogon, solo los que están dentro por Rayo Solar. Como las otras: al
 * desplegar, el día siguiente al despliegue.
 */
export const POOL_RULES_FROM = '2026-11-05'

/**
 * Desde este día Poder Oculto pega siempre con `HIDDEN_POWER_FIXED_POWER` de potencia, en los dos bandos (Jose, 14/11/2026; DEC-100); el tipo sigue
 * saliendo de los IV. Antes, la potencia salía de los IV (30 a 70; con los IV uniformes del jugador, casi siempre 30). Como las otras: al
 * desplegar, el día siguiente al despliegue.
 */
export const HIDDEN_POWER_60_FROM = '2026-11-15'
export const HIDDEN_POWER_FIXED_POWER = 60

/** Etiqueta de esos sets (la pone `gen:player-sets`). */
export const NO_SYNERGY_TAG = 'quality:no-synergy'

/**
 * Desde este día el equipo del jugador no recibe sets sin ningún ataque (los cuatro movimientos de estado), en el PWT y en el Árbol (Jose,
 * 09/12/2026; DEC-125): son sets de Smogon pensados para 6 contra 6 (Pyukumuku con Tóxico, Empapar, Recuperación y Bloqueo) que no sirven
 * en un combate corto contra la IA. Se mira al generar (`hasAttack`), sin etiqueta: los de Smogon no pasan por la regla de sinergia. Como las
 * otras: al desplegar, el día siguiente al despliegue. La Torre lo aplica siempre (cada racha fija su equipo al crearse).
 */
export const ATTACKLESS_FROM = '2026-12-10'

/**
 * Desde este día el Pokémon insignia del rival no abre el combate y va el último de su equipo, en el PWT y en el Árbol (Jose, 16/12/2026;
 * DEC-132). En el PWT es el de `alwaysLeadsWith` y abre otro sorteado. Como las otras: al desplegar, el día siguiente al despliegue. La
 * Torre no lo aplica: sus rivales siguen abriendo con el suyo.
 */
export const SIGNATURE_LAST_FROM = '2026-12-18'

/**
 * Desde este día el Árbol va sin entrenamiento, como el PWT (Jose, 17/12/2026; DEC-133): los dos bandos con 0 EV y naturaleza Seria, en vez
 * de los EV y la naturaleza de cada set. Los IV no cambian (los de la categoría del rival; el jugador, los mismos). Se aplica al final de la
 * generación, así que el resto del reto (especies, sets, objetos, habilidades, géneros y orden) sale igual. Como las otras: al desplegar, el
 * día siguiente al despliegue; moverla a un día ya publicado cambia su reto.
 */
export const ARBOL_UNTRAINED_FROM = '2026-12-18'

/**
 * Desde este día los rivales retirados del Árbol (`retiredSubstitutes` en `arbol-rules.json`: Sina, sin modelo 3D) no combaten (Jose,
 * 22/12/2026; DEC-135). En lo que queda del primer ciclo, su día lo ocupa el sustituto; los ciclos siguientes ya se barajan sin ellos. Como
 * las otras: posterior al despliegue; moverla a un día ya publicado cambia su reto.
 */
export const ARBOL_RETIRED_FROM = '2026-12-31'

/**
 * Días del PWT con rival fijado a mano (Jose, 22/12/2026; DEC-136): Iris debuta el 04/01/2027 en el día de Lance, que no vuelve a salir
 * hasta el ciclo siguiente. El resto del ciclo no se mueve. Solo días aún no publicados.
 */
export const PWT_FIXED_DAYS: Readonly<Record<string, string>> = { '2027-01-04': 'iris' }

/** El set tiene al menos un movimiento que no es de estado. */
export const hasAttack = (set: { moves: readonly string[] }, moves: Record<string, { category: string }>): boolean =>
  set.moves.some((id) => moves[id] !== undefined && moves[id].category !== 'Status')

/** Inicio público de la alternancia; conserva intacto el primer ciclo del PWT. */
export const ARBOL_LAUNCH_DATE = '2026-12-16'
export const DAILY_MODE_BLOCK_DAYS = 7
/**
 * Desde este día el modo del daily se sortea cada día (Jose, 16/12/2026): 50 % PWT y 50 % Árbol, sin más de `DAILY_MODE_MAX_STREAK` días
 * seguidos del mismo. Lo anterior conserva los bloques semanales. Como las demás fechas de reglas: el día siguiente al despliegue, y
 * cambiarla (o la semilla del sorteo) cambia los retos ya publicados y el calendario SQL (`pwt.daily_mode_for`).
 */
export const DAILY_RANDOM_FROM = '2026-12-17'
export const DAILY_MODE_MAX_STREAK = 3
/** La beta tiene una bolsa local independiente del calendario público. */
export const ARBOL_BETA_DATE = '2026-11-30'
