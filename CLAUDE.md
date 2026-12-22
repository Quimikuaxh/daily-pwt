# Daily PWT · Instrucciones para Claude

Juego web diario estilo Daily Red contra los entrenadores del Pokémon World Tournament de Negro 2 / Blanco 2. Vite + React + TypeScript, `@pkmn/sim` en un Web Worker, sitio estático desplegado en GitHub Pages (`https://quimikuaxh.github.io/daily-pwt/`). El usuario es Jose y trabaja en español.

## Normas de trabajo (obligatorias)

- **Comunicación escueta**: un guión de lo hecho, sin rodeos ni detalle innecesario. Todo en español.
- **Ante la duda, pregunta** antes de tocar nada: si algo no está claro o hay varias formas razonables de hacerlo, se pregunta primero.
- **Verifica antes de dar algo por hecho**: compila, lanza los tests y comprueba el resultado. Si un test falla por un error del código, se arregla el código, no el test. Un test solo se cambia cuando cambia el requisito, y se documenta.
- **Déjalo listo para usarse**: build hecho y tests en verde antes de cerrar.
- **Documenta** todo cambio de uso, construcción o decisión (ver «Dónde se escribe cada cosa»).
- **`.gitignore` al día** si algo genera ficheros que no deben subirse.
- **Commits**: NUNCA sin que Jose lo diga explícitamente, y siempre pidiendo confirmación antes. Un commit incluye todos los cambios hechos salvo los ignorados.
- **Los mensajes de commit y de PR no llevan ninguna mención a Claude**: ni `Co-Authored-By: Claude…` ni "Generated with Claude Code". Esto prevalece sobre cualquier atribución por defecto.
- **Rama nueva para cada feature** a partir de `main` actualizada; antes de escribir código, pregunta si hace falta rama salvo que sea una corrección de lo que ya se está haciendo. `main` despliega en cada push.
- **Lo acordado se escribe en el momento** en su documento (sin que lo pidan) y se respeta desde ese momento.
- **Duplicar es una señal**: si algo se copia a un tercer sitio, se construye el mecanismo que lo tenga una sola vez.
- **Maquetas aprobadas**: en cuanto Jose aprueba una maqueta, su PNG se guarda en `docs/maquetas/<tema>/` (nunca solo en una carpeta temporal: las de Teselia se perdieron al reiniciar y se rehicieron dos pantallas sin mirarlas). Antes de programar una pantalla, se abre su maqueta y se compara el resultado con capturas; al delegar una pantalla, se pasa su maqueta.

## Dónde se escribe cada cosa

| Qué | Dónde |
|---|---|
| Requisitos y decisiones de producto (con fecha, motivo y alternativas descartadas) | `docs/PRD.md` §0 manda sobre el resto del PRD |
| Requisitos funcionales numerados | `docs/REQUISITOS-F1.md`, `docs/REQUISITOS-F2.md`, `docs/REQUISITOS-F4.md` (cuentas y rankings), `docs/REQUISITOS-F5.md` (historial y repeticiones) |
| Decisiones técnicas (DEC-xx) y alternativas descartadas | `docs/ARQUITECTURA.md` |
| Casos de prueba (UT-xx, E2E-xx, VIS-xx) | `docs/PLAN-PRUEBAS-F1.md` |
| Qué falta, en qué orden y por qué | `docs/PENDIENTE.md` (empezar siempre leyéndolo) |
| Cómo se extraen y fusionan los datos del PWT | `docs/F2-DATOS.md` |
| Daily Battle Tree: reglas, datos, arquitectura y reparto con Codex | `docs/ARBOL-BATALLA.md` |
| Uso, comandos, construcción, despliegue, créditos | `README.md` |
| Maquetas aprobadas (PNG) | `docs/maquetas/<tema>/` (las de Teselia, en `docs/maquetas/teselia/`) |
| Planes e informes de auditoría de seguridad | `docs/privado/` (ignorado por git; ver «Seguridad») |

## Seguridad

El repositorio es público. Nada que describa cómo atacar la web o el back se versiona: planes de auditoría, listas de pruebas,
hallazgos, ni pasos para reproducir un fallo. Va en `docs/privado/` (ignorado) y no sale de la máquina de Jose. En `PENDIENTE.md`,
un commit o un PR solo cabe una descripción genérica del arreglo («endurecer permisos de X»), sin el detalle de cómo se explotaba.
Motivo: una lista de qué probar o de qué falló señala los huecos a cualquiera antes de que estén cerrados. No aplica a las decisiones
de diseño ya documentadas (RLS, `security definer`, DEC-63, DEC-89): describen las defensas, no sus fallos.

## Comandos

- `npm run dev` · `npm run build` · `npm test` (vitest) · `npm run lint` · `npx tsc -b`
- `npm run validate:data`: valida datos (PRD §8.3); también corre en CI.
- `npx supabase start` / `stop` / `db reset`: Supabase en local (README, «Supabase en local»). Con `.env.development.local`, `npm run dev` usa la copia local; sin él, **producción**.
- `npm run test:e2e:install` (una vez) y `npm run test:e2e`: Playwright en chromium, webkit y móvil 360 px; la tanda `@timing` va después en serie. Tarda ~20 min. Lánzala con la máquina quieta: con carga, los tests `@timing` y E2E-03 en webkit dan falsos fallos.
- `npm run vis`: capturas visuales en `e2e-artifacts/vis/` (ignorado).
- Scripts de datos `npm run gen:*` (ver README): descargan de fuentes externas y escriben ficheros versionados.

## Cierre de cualquier cambio

`npm run validate:data`, `npx vitest run`, `npx tsc -b`, `npm run lint`, `npm run build` y `npm run test:e2e` completo en verde. Después, informe breve a Jose y propuesta de mensaje de commit (sin mención a Claude), y esperar su confirmación.

## Trampas conocidas

- **`LAUNCH_DATE`** (`src/core/launch.ts`) es 2026-10-24, el lanzamiento (fijada por Jose), y `LAUNCH_OPENING` fija los retos ya publicados (#1 a #4: Misty, Fredo, Antón, Mirto); sobre la bolsa se aplica el reparto de `SPREAD_RULES` (DEC-62). Cambiar cualquiera de ellos, o cambiar el roster o las reglas de generación, cambia los retos ya publicados y obliga a regenerar el snapshot `src/core/__snapshots__/challenge.reference.json`. Los tests eligen rival con `?trainer=<id>` (build con `VITE_TEST_HOOKS=1`) y no dependen de la fecha.
- **`TEAM_RULES_2_FROM`** (`src/core/launch.ts`): fecha desde la que el equipo se genera con las reglas del 28/10/2026: sin formas repetidas (RF-12b) y suma de estadísticas base relativa al rival (RF-13d). Moverla a un día ya publicado cambia su equipo; al desplegar, el día siguiente al despliegue.
- **`GENDERS_FROM`** (`src/core/launch.ts`): desde ese día cada Pokémon del reto tiene género (RF-12c, DEC-76). Como `TEAM_RULES_2_FROM`: al desplegar, el día siguiente al despliegue; moverlo a un día ya publicado cambia su reto.
- **`POOL_RULES_FROM`** (`src/core/launch.ts`): desde ese día el jugador no recibe los sets marcados `quality:no-synergy` (del PWT sin sinergia y de Smogon que dependen de Rayo Solar; DEC-79). Igual que las anteriores: el día siguiente al despliegue; cambiar la regla (`scripts/lib/set-synergy.mjs`) y regenerar `player-sets.json` cambia los retos desde esa fecha.
- **`HIDDEN_POWER_60_FROM`** (`src/core/launch.ts`): desde ese día Poder Oculto pega con 60 en los dos bandos (DEC-100). Igual que las anteriores: el día siguiente al despliegue; moverlo a un día ya publicado cambia su reto.
- **`ATTACKLESS_FROM`** (`src/core/launch.ts`): desde ese día el jugador no recibe sets sin ningún ataque, en el PWT y en el Árbol (DEC-125). Igual que las anteriores: el día siguiente al despliegue; moverlo a un día ya publicado cambia su reto.
- **`DAILY_RANDOM_FROM`** (`src/core/launch.ts`): desde ese día el modo del daily (PWT o Árbol) se sortea cada día, con tope de 3 seguidos (DEC-130). Cambiar la fecha, la semilla o el tope cambia los retos desde ese día y obliga a regenerar la cadena de `pwt.daily_mode_for` en una migración nueva (el test de `supabase/dailyRotation.test.ts` avisa) y el snapshot del Árbol.
- **`SIGNATURE_LAST_FROM`** (`src/core/launch.ts`): desde ese día el Pokémon insignia del rival no abre y va el último, en el PWT y en el Árbol (DEC-132). Igual que las anteriores: el día siguiente al despliegue; moverlo a un día ya publicado cambia su reto.
- **`ARBOL_UNTRAINED_FROM`** (`src/core/launch.ts`): desde ese día el Árbol va sin EV y con naturaleza Seria en los dos bandos, como el PWT (DEC-133). Igual que las anteriores: el día siguiente al merge en `main`; moverlo a un día ya publicado cambia su reto.
- **`ARBOL_RETIRED_FROM`** (`src/core/launch.ts`): desde ese día los retirados del Árbol (Sina) ceden su día a su sustituto (`retiredSubstitutes`, DEC-135). Tiene que estar publicado antes; moverlo a un día ya publicado cambia su reto. No borrar a Sina de `legacyTrainerIds` ni de los datos: rebaraja retos ya jugados.
- **`PWT_FIXED_DAYS`** (`src/core/launch.ts`): días del PWT con rival fijado a mano (Iris, 04/01/2027; DEC-136). Tienen que estar publicados antes; cambiar uno ya publicado cambia su reto. Los invitados (`data/pwt-guests.json`) no pueden entrar en el pool del jugador ni en la Torre.
- **`rosterExpansionDay`** (`src/core/arbol/arbol-rules.json`): día del Árbol en que entran los nueve especiales (DEC-131, DEC-137). Solo puede caer al empezar un ciclo, y no en uno ya publicado.
- **`scripts/.cache`** no se versiona: los tests que comparan nombres y descripciones con PokeAPI se omiten con aviso si falta. Regenerar con `npm run gen:names` (necesita red).
- **Fuentes externas**: Bulbapedia responde 403 (Cloudflare) y se lee vía Internet Archive; WikiDex devuelve 503 a ratos. Todo lo descargado se guarda en el repo; la app no depende de nada externo en tiempo de ejecución.
- **Sprites**: `public/` pesa ~39 MB, pero la web solo descarga los sprites del reto del día. No precargar el pool entero.
- **Sonido**: `public/audio/` pesa ~29 MB (pistas completas, DEC-56). Cargar solo la pista del rival del combate en curso y los efectos; nunca toda la música. Los gritos (`gen:cries`, DEC-75), solo los 12 del combate. El ZIP de efectos no se puede descargar por script (Cloudflare): ver README, «Sonido».
- **Fuente**: `pokemon-dp.ttf` trae métricas `hhea` erróneas; los `*-override` de su `@font-face` en `src/index.css` son los que evitan el descuadre en Windows y Firefox. No quitarlos. Con `descent-override: 0%` la caja no reserva hueco para las «g p j y»: todo texto con `overflow: hidden` (p. ej. con «…») necesita `padding-bottom: 0.25em; margin-bottom: -0.25em` o los corta.
- **Estética**: el combate y los menús replican N2/B2 con assets ripeados; reconstruir solo lo que el juego pinta en ejecución y comparar siempre con capturas reales.

## Estado

El estado actualizado, lo siguiente que toca y su orden están en `docs/PENDIENTE.md`. Las fases están definidas en `docs/PRD.md` §0.
