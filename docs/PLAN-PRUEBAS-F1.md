# Daily PWT · Plan de pruebas F1

Base: [REQUISITOS-F1](REQUISITOS-F1.md), [ARQUITECTURA](ARQUITECTURA.md) §9.

## 0. Convenciones
- Niveles: **UT** (Vitest, Node), **CMP** (RTL + jsdom, user-event, fake timers), **INT** (motor en Node sobre `Battle` síncrono), **E2E** (Playwright sobre `vite preview` con `VITE_TEST_HOOKS=1`; chromium y webkit), **VIS** (capturas a 360×740 y 1280×800 con playwright-cli, revisadas con web-design-guidelines).
- Roster F1: `brock` (variantes `brock-kanto-leaders`, `brock-world-leaders`), `misty`, `camila`, `plubio`, `rojo`. Ciclo de la bolsa = 5 días.
- Fechas de referencia, **solo para el snapshot UT-17 y los tests de bolsa/ciclo** (`LAUNCH_DATE=2026-10-24`, fecha de lanzamiento fijada por Jose el 23/10/2026; desde F2 roster de 53 entrenadores y ciclo de 53 días, antes 6): D-1 2026-10-23; D0 2026-10-24; D+1..D+4 2026-10-25..28; D+5 2026-10-29; el ciclo 2 empieza en D+53 (antes D+6); D+365 2027-10-24; cambios de hora 2027 (Europe/Madrid) 03-27/28/29 y 10-30/31, 11-01.
- Fixtures: `GameData` sintético mínimo y real; `AiState` manual; semillas de combate fijas; pools imposibles; JSON corrupto.
- Criterios fijados: fecha anterior a `LAUNCH_DATE` = `#1` (prevalece sobre la fórmula literal de RF-09); "Sacar primero" sobre el ya elegido no lo deselecciona (siempre hay uno).
- Ningún test hace peticiones de red; los scripts de descarga no se ejecutan en tests.
- Aserciones estadísticas: semillas fijas; no relajar umbrales sin analizar.

## Encargo T3 · Ruta, Modos y Draft (11/11/2026)

- Cambio de requisito de Jose (11/11/2026, PRD/backlog): la cabecera ofrece «Modos de juego» con el icono de mando en el lugar de Ayuda. Abre Ayuda desde Ajustes → «Cómo se juega»; cerrarla con Cerrar o Escape devuelve a Ajustes. Adapta UT-67, la lista de accesos de UT-100 y E2E-61, E2E-75 y la navegación de E2E-11 a este recorrido; conserva las comprobaciones de contenido, privacidad y accesibilidad.
- `ModesDialog.test.tsx`, `AppMenu.test.tsx`, `App.campaign.test.tsx`: reto diario marcado como actual, descripción de los modos, cierre previo a abrir Nuzlocke y recorrido Hoy → campaña → Hoy.
- `hoennRoute.test.ts`: ciudades y campeón, catálogo incompleto, medallas por fase, estados de las ciudades, ubicación del protagonista y límites de páginas por botones y teclado.
- `RouteScreen.test.tsx`: ciudad próxima seleccionada, cambio de ficha accesible, campeón de la Liga, paginación de seis Pokémon, reinicio de página al cambiar de ciudad e icono del protagonista en Villa Raíz y el último gimnasio ganado.
- `draftModel.test.ts`: estadísticas con IV 20, EV 0 y naturaleza neutra (incluida la excepción de PS de Shedinja), datos y traducciones del candidato, evolución por nivel, reparto de texto y notas dentro de 144 píxeles.
- `DraftScreen.test.tsx`: bola pulsada, opciones DATOS/RECLUTAR/OTROS, alternancia INFO/ESTADÍSTICAS, cierre por OTROS/Escape, flechas circulares y callback con el identificador reclutado.
- `CampaignScreen.test.tsx`: almacén local en memoria, inicio y reinicio confirmado/cancelado, nombres de medallas, aviso sin almacenamiento, recuperación de oferta guardada, regreso a Ruta y cuatro reclutamientos persistidos hasta preparación con Continuar desactivado. Simula `canvas.getContext` como `console.test.tsx`; no sustituye el núcleo del draft.
- `e2e/campaign.spec.ts`: Hoy → Modos → Nuzlocke → Empezar campaña → texto accesible «LÍDER PETRA» → cuatro elecciones del draft de Petra → Ruta con Continuar desactivado → recarga y comprobación de persistencia → Volver a Hoy. Su ejecución corresponde a Claude/Jose según el reparto del encargo.

Error de producción detectado por T3 (11/11/2026): `candidateOf('shedinja', 50, definition, data).stats[0]` devuelve 71 PS en vez de 1. `draftModel.ts` aplica la fórmula general sin la excepción de Shedinja; el cálculo de combate en `core/stats.ts` sí la contempla. Conserva el test fallido «los PS de Shedinja son siempre 1» hasta corregir producción. El reparto de T3 exige detener el desarrollo ante este error y encargar la corrección a Claude.

Verificación T3 (11/11/2026):

- `npx tsc -b`, `npm run lint` y `npm run validate:data`: correctos.
- `npx vitest run`: no arranca por EROFS al escribir `node_modules/.vite-temp`; `node_modules` enlaza otro checkout fuera de las rutas de escritura. Ejecuta `npx vitest run --configLoader runner --cache false` en este entorno para cargar la misma configuración sin esa escritura.
- Batería completa con ese ajuste: 2581 correctos, 40 fallidos y 3 omitidos (159 ficheros, 196,65 s). Esta ejecución precede a corregir las expectativas de cuatro candidatos y del acceso Modos en UT-100. También falla el recorrido nuevo de App por tiempo; pasa en la tanda aislada. No atribuyas todos los fallos de esta tanda a T3: incluye tiempos y fallos posteriores en combate/repeticiones, extracción de objetos, informe/simulación del draft, rendimiento UT-44 y preparación de Liga. Conserva el diagnóstico en `/tmp/daily-pwt-t3-vitest.log`; no cambies esos tests sin contrastar sus requisitos.
- Tanda aislada de nueve ficheros de T3 y UT-100: 71 correctos y 2 fallidos (73 casos). Uno corresponde a Shedinja y el otro a la expectativa errónea de tres candidatos. Corrige esa expectativa a cuatro, como exige PRD §0 «Cobertura del draft de Hoenn»; la repetición de `CampaignScreen.test.tsx` da 6/6 correctos. Resultado combinado aislado: 72 casos correctos y un error de producción pendiente (Shedinja). Logs: `/tmp/daily-pwt-t3-focused.log` y `/tmp/daily-pwt-t3-campaign-final.log`.
- E2E escrito y adaptaciones de Ayuda pendientes de ejecución por Claude/Jose. Build y nueva tanda completa pendientes tras la corrección de producción; detén T3 según el reparto acordado.


## 1. Unitarios
**Núcleo y fechas**
- UT-01 PRNG: misma semilla → misma secuencia; distinta → distinta; `nextInt` en rango; `shuffle`/`sample` permutan sin mutar; `deriveSeed` distinto por flujo. (RF-02/03)
- UT-02 Aislamiento de `core/`: sin `Math.random`, `Date.now`, `new Date()` sin argumentos ni imports externos; el test falla con un fixture que lo incumple. (DEC-01)
- UT-03 `challengeDate`: la fecha de Madrid con el dispositivo en Auckland, UTC, México, Canarias y Madrid; 23:59:59 → 00:00:00 de Madrid; medianoche de invierno a las 23:00 UTC. (RF-01, DEC-65)
- UT-04 `challengeNumber`: D0 `#1`, D+1 `#2`, D+5 `#6`, D+365 `#366`, D-1 y anteriores `#1`; días de cambio de hora cuentan 1 día exacto. (RF-09)
- UT-05 `msUntilNextChallenge`: 1000 ms a las 23:59:59 de Madrid; 86 400 000 a las 00:00; 82 800 000 en día de 23 h; 90 000 000 en día de 25 h, con el dispositivo en otra zona. (RF-30, DEC-65)
- UT-06 `calcStats` coincide con `@pkmn/data` Gen 5 y el sim (Shedinja 1 PS, naturalezas, IV 20/25/30, EV ≠ 0). (RF-35/16)
- UT-07 Tabla de tipos Gen 5 completa igual que `@pkmn/data`; Acero resiste Fantasma y Siniestro; sin Hada. (RF-14)

**Generador y bolsa**
- UT-08 Pureza: dos llamadas iguales → `deepEqual`; `Math.random` espiado sin llamadas; contiene todos los campos de RF-04; el PRNG de combate no altera el reto. (RF-02/04)
- UT-09 Cambiar el prefijo de semilla cambia el reto; añadir un flujo nuevo no desplaza los existentes. (RF-03, DEC-02)
- UT-10 Bolsa: un ciclo = permutación del roster; 10 ciclos, cada bloque permutación. (RF-05)
- UT-11 Orden del JSON no afecta a la secuencia. (DEC-03)
- UT-12 Frontera de ciclo: si primero(k+1) = último(k) se intercambia con la posición 1; 1000 ciclos simulados con roster sintético de 2..6 ids sin repetición entre ciclos; roster de 1 no cuelga. (regla 12)
- UT-13 `rosterSchedule`: entrada fuera de frontera de ciclo falla con mensaje claro; añadir un entrenador en `fromDayIndex=5` no altera días 0-4.
- UT-14 Variante: Brock ≈50 % ±10 % en 400 fechas; una variante siempre esa; variantes idénticas deduplicadas sin sesgo. (RF-06)
- UT-15 Habilidad doble: siempre de la lista del set, ambas aparecen en 200 fechas, repetible por fecha; habilidad única se respeta. (RF-07)
- UT-16 `alwaysLeadsWith`: Misty→Starmie, Plubio→Milotic, Brock→Onix; sin regla (Rojo) el primero varía y es reproducible; regla con especie ausente → error de datos. (RF-08)
- UT-17 Snapshot de `getDailyChallenge` con las fechas de referencia y datos reales (incluye `number`, trainer, variant, rivalTeam con habilidades, playerTeam, `meta`); cambiar un dato lo rompe. Regenerar si cambian `LAUNCH_DATE`, el roster o las reglas de generación. (RF-04)
- Criterio transversal (DEC-35): los demás tests (unitarios, de componente y E2E) eligen rival y variante por id (`challengeFor`, `?trainer=&variant=`) y cuentan días desde `LAUNCH`/`LAUNCH_DATE` sin fijar su valor; cambiar `LAUNCH_DATE` solo debe romper UT-17.
- UT-18 Mismo string de fecha con distinto `TZ` → mismo reto.

**Equipo del jugador**
- UT-19 En D0..D+4: 6 sets; todos totalmente evolucionados; sin especies/objetos repetidos; sin legendarios prohibidos; ≥4 tipos; ≥1 movimiento de daño ×2 por tipos contra algún rival; Nv. 50, IV iguales a los del rival del día, EV 0, naturaleza Seria. (RF-10/12/13/14/16)
- UT-20 Igual en 365 días (también IV del jugador = IV del rival, `playerIvs.test.ts`: contra líder 20, campeón 25 y Rojo 30; el snapshot del reto solo cambia en `playerTeam[].ivs`); RF-14 solo relajado si consta en `meta.relaxedRules`; ningún día lanza error; `teamAttempts` ≤ 1000.
- UT-21 Ningún set con tag `source:<rivalDelDía>`; misma especie de otro rival puede entrar, solo una. (RF-11)
- UT-22 Onix (nfe) aparece en el rival; ninguna nfe en `player-sets.json` ni elegida; un pool contaminado no la devuelve.
- UT-19b/UT-20b (RF-13b, RF-13c; `team.test.ts`) Suma de estadísticas base >= 3060 y <= 2 del mismo tipo (antes 2800 y 3; cambios de requisito del 23/10/2026; el tope de intentos pasa de 20 a 100) con los datos reales en un ciclo y en 365 días (sin relajar, <= 20 intentos); pool sin suma posible → 1000 intentos y `relaxed` con RF-13b (y RF-14 solo si no hay movimiento x2); pool con >= 4 Pokémon forzosos de un mismo tipo → DataError (RF-13c no se relaja).
- UT-23 Tirada que incumple RF-13 → reintento (`attempts>1`), equipo válido y determinista. (RF-15)
- UT-24 Pool sin solución para RF-14 → 1000 intentos, `relaxed=['RF-14']`; pool sin solución para RF-12/13 → error de datos tipado en español. (regla 7)
- UT-25 Sin `nature` → `Serious` y marcado; con naturaleza se respeta. (regla 4)
- UT-26 Sustituir `player-sets.json` por otro fixture funciona sin tocar código.

**Validación de datos**
- UT-27 Estructura: 6 sets por variante, nivel 50, `sourceTournament`/`sourceUrl` válidos, ids únicos, categoría y región válidas, 4 movimientos; 53 entrenadores (46 líderes y 7 campeones) con ≥ 1 variante y los líderes con 2 (F2), Brock con 2 variantes, nombres de Acerón y Teniente Surge, calendario con los 53 en la última entrada.
- UT-28 Legalidad Gen 5: especie, objeto, habilidad (de la especie) y movimientos existen en Gen 5; nada prohibido por el PWT; validador de `@pkmn/sim` gen5; un set de Gen 6 se rechaza.
- UT-29 Todos `verified: true`.
- UT-30 IV por categoría: líderes 20, campeones 25, Rojo 30.
- UT-31 EV ausentes → 0 y marcados; presentes → usados.
- UT-32 Todo nombre resuelve en `names-es.json`; ninguno igual a su id; overrides mandan; Hidden Power y Vise Grip resuelven.
- UT-33 `dex-gen5.json`, `names-es.json`, `player-sets.json` iguales a su regeneración en memoria.
- UT-33 (F2): las comparaciones de `names-es.json` y `descriptions-es.json` con su regeneración necesitan `scripts/.cache/` y se omiten con aviso si falta (CI); la cobertura sin caché la da UT-60.
- UT-60 (F2) `scripts/validate-data.test.ts`: el validador de datos (`npm run validate:data`, PRD §8.3) acepta los datos reales (53 entrenadores, 0 problemas) y rechaza especie inexistente, legendario prohibido, objeto/movimiento prohibido (Rocío Bondad, Caída Libre), movimiento de Gen 6 o no aprendible, habilidad ajena, 3 movimientos o repetidos, nivel, nombre en español ausente, líder con 1 variante o sin variantes, IV incorrectos, equipo de 5, `alwaysLeadsWith` ausente y calendario con entrenador desconocido o fuera de frontera de ciclo.
- UT-61 (F3) `src/battle/messageOrder.test.ts` (DEC-44): crítico, supereficaz/poco eficaz, Banda Focus, Robustez, Cinta Focus y Aguante pasan detrás del `-damage` del mismo Pokémon, en su orden; el `-damage` de otro (retroceso) no cuenta; sin `-damage` no cruzan a la acción siguiente; el resto de líneas no se mueve.
- UT-62 (F3) `src/ui/battle/party/partyModel.test.ts` (DEC-46): un debilitado (`0 fnt`) muestra 0 / PS máximos; el icono de una forma (Landorus-T) se busca por `spriteId`; toda especie del dex (694, formas incluidas) tiene icono y nº de Pokédex por su `spriteId`; las formas tienen icono propio y el nº de su especie base.
- UT-63 (F3) `src/storage/playerStats.test.ts` (DEC-47, criterio 14): sin historial todo a 0; ganar dos días seguidos da racha 2; perder la pone a 0 (la de días sigue); saltarse un día pone la de días a 0; sin jugar hoy sigue viva la de ayer; el anulado cuenta como jugado, corta la de victorias y mantiene la de días; el en curso no cuenta; racha máxima entre huecos y entre meses; un día sin jugar rompe también la racha de victorias, y sin jugar hoy sigue viva la de ayer.
- UT-64 (F3) `src/ui/share/shareText.test.ts` (DEC-47, criterio 15): formato de victoria y derrota, casillas en orden del equipo, sin casillas en días antiguos, sin nombre del rival, nada que compartir en curso o anulado, racha al terminar ese día; `shareResult`: copia al portapapeles aunque haya panel de compartir (sin abrirlo; cambio de requisito del 23/10/2026) y fallo.
- UT-65 (F3) almacenamiento y pantallas: `localStorageStore.test.ts` (guarda `playerFainted`; un día antiguo sin él se lee con `null`; uno mal formado es roto), `engine.test.ts` (`playerFainted` en orden del equipo con el inicial en otra posición), `ResultScreen.test.tsx` (estadísticas y Copiar del oficial, práctica sin Copiar, modal con Escape y Cerrar) y `TodayScreen.official.test.tsx` (Estadísticas desde Hoy, vacío sin oficiales).
- UT-66 (F3) `src/storage/settings.test.ts` (DEC-49): ajustes por defecto sin datos o sin almacenamiento; guarda y recupera la velocidad; valor ilegible, de otra versión o velocidad inexistente vuelven al defecto; almacenamiento que lanza no rompe; borrar quita la clave. `localStorageStore.test.ts`: `clear` olvida todo y deja volver a jugar.
- UT-67 (F3) `src/ui/menu/AppMenu.test.tsx` y `App.official.test.tsx` (DEC-49): tres accesos con nombre; Ayuda con sus siete apartados, créditos y aviso legal; Ajustes marca la velocidad guardada y avisa al cambiarla; Borrar datos pide confirmación. En App: el combate arranca con la velocidad guardada y cambiarla en combate se guarda; borrar datos devuelve el oficial del día y los ajustes por defecto. `engine.test.ts` y `BattleScreen.test.tsx` (DEC-48): turnos del clima (Danza Lluvia 5 y bajando; Llovizna permanente) y su indicador. `useStageScale.test.ts`: `frame` solo si cabe sin bajar la escala (cambio de requisito: el resultado lleva ahora `frame`).
- UT-83 `settings.test.ts`, `BattleScreen*.test.tsx` y `AppMenu.test.tsx` (DEC-58): «Siempre» por defecto anima aunque el sistema pida reducir movimiento; «Según el sistema» con `prefers-reduced-motion` marca `data-reduced-motion`; «Nunca» lo marca siempre; `moveAnimations: false` guardado se lee «Nunca». Los casos de reducir movimiento del sistema (intro, cambios) pasan a usar «Según el sistema» (cambio de requisito).
- E2E-71 `e2e/party.spec.ts` (DEC-58): con `reducedMotion: 'reduce'` y Animaciones por defecto, el combate no se marca como reducido y `<html data-motion='full'>`. E2E-35 con reducir movimiento elige «Según el sistema».
- E2E-101 `e2e/arbol.spec.ts` (16/12/2026): en el Árbol, con `reducedMotion: 'reduce'` y Animaciones por defecto («Siempre»), el iris de la intro y la bola del envío se dibujan y se animan.
- E2E-72 `e2e/today.spec.ts` (PRD §0, 24/10/2026): a 1920 px los sprites de Hoy miden 200 px (al doble) y a 1366 px, 100 px, también en tus tarjetas, donde el sprite cabe en su columna sin montarse sobre el nombre; el contenido no pasa de 1600 px.
- E2E-74 `e2e/mobile.spec.ts` (Jose, 29/10/2026): a 360 px, con una ventana abierta la página de detrás no se desplaza (ni sobre el fondo ni al pasar el final de la ventana); al cerrarla, vuelve a desplazarse (`useScrollLock`, `overscroll-behavior: contain`).
- E2E-75 `e2e/build.spec.ts`: la política de privacidad (`public/privacidad.html`) se sirve como página propia en el build de producción y Ayuda la enlaza en otra pestaña.
- UT-84 `engine.test.ts` (DEC-59): un golpe que debilita a un Rotom Corte trae `|-damage|pXa: rotommow|0 fnt` y la vista lo deja a 0 % y debilitado en esa misma línea, en los dos bandos.
- UT-85 `engine.test.ts` y `translate.test.ts` (DEC-60): con Muro Mágico el motor añade `|-activate|…|ability: Magic Guard|[leechseed]` justo antes de `|upkeep` (y no sin Muro Mágico, donde drena con su `-damage`); «¡… ha sido infectado!» al sembrar y «¡Muro Mágico protege al … de Drenadoras!».
- `BattleScreen.test.tsx`, cambio forzado (27/10/2026): Luchar y Pokémon de la pantalla táctil quedan desactivados mientras dura (antes, con la máquina cargada, se podía pulsar Luchar por debajo mientras la pantalla de equipo cargaba; E2E-05 se atascaba ahí).
- UT-86 `PartyScreen.test.tsx` (DEC-52): en el cambio forzado, el botón RIVAL avisa para abrir el equipo rival; fuera del cambio forzado no aparece.
- E2E-76 `e2e/battle.spec.ts` (RF-44b): en un combate real, la pastilla abre «Estado» con las dos fichas y las tres franjas; pulsar «Tu lado» pone su detalle en la caja de mensajes; Volver deja Luchar activo.
- E2E-77 `e2e/battle.spec.ts` (RF-44c): a 1440x900, tu panel a la izquierda de la consola y el del rival a la derecha, la barra encima y sin contadores, nada desborda a lo ancho; al pulsar un movimiento, su ficha (sin la franja de eficacia, desactivada); a 1606×800 se conserva el tamaño de la consola y la barra pasa al panel rival; a 1280×720 vuelven los contadores.
- E2E-103 `e2e/battle.spec.ts` (23/12/2026): con los paneles laterales, se elige un Pokémon del banquillo en el panel del rival, el jugador cambia y el panel del rival vuelve a enseñar a su Pokémon en combate.
- E2E-87 y E2E-88. Consulta las fichas de objeto, habilidad y movimiento en Hoy con ratón, teclado y toque. Comprueba que se cierran con Escape, al pulsar fuera o al repetir el toque, que el rival exige desplegar sus datos y que la ficha cabe por encima de la barra de combate a 360 px.
- E2E-89. Pulsar fuera mientras se descarga la primera ficha cancela su apertura. El mismo dato vuelve a abrirla al pulsarlo después.
- E2E-73 `e2e/party.spec.ts` (DEC-52): tras un KO del jugador, RIVAL abre el equipo rival (6 placas), Volver regresa a la pantalla de equipo y se elige sustituto.
- UT-87 `viewReducer.test.ts`, `engine.test.ts` y `BattleScreen.test.tsx` (DEC-61): el sustituto aparece con su `-start` y se va con su `-end`, al cambiar o al debilitarse; la instantánea del motor lo trae; en el campo se pinta `sprites/substitute/front.png` (o `back.png`) y, si la imagen no carga, se vuelve al Pokémon.
- UT-88 `bag.spread.test.ts` (DEC-62), con los datos reales en 40 ciclos: cada ciclo es una permutación del roster; los días #1 a #4 son Misty, Fredo, Antón y Mirto; entre dos campeones hay 6 días o más (también entre ciclos); Millo, Maíz y Zeo, 7 o más; ninguna pareja de días seguidos es de la misma región salvo Fredo-Antón (ya publicados); el orden es determinista.
- UT-89 `sprites.test.ts`, `playerSpriteAnchor.test.ts` y `png.test.ts` (DEC-61): los PNG del muñeco no tienen márgenes transparentes y su caja está en `sprite-boxes.json`; `cropPngToContent` recorta el lienzo de Showdown y no toca uno ya recortado; `opaqueBox`; con sustituto, el jugador se ancla por el alto del muñeco.
- UT-90 a UT-96 `supabase/pwt.test.ts` (F4, REQUISITOS-F4, DEC-63), la migración del esquema `pwt` sobre PGlite: perfil con nickname por defecto, también sin cuenta y conservado al enlazar Google, formato y unicidad entre todos sin distinguir mayúsculas, nadie quita el nombre a otro, liberación a los 30 días sin jugar (RF-94, RF-95, RF-112, RF-113); un oficial por día y cuenta, solo el de hoy (Madrid), estados que solo avanzan y validación del resultado contra el último estado, incluidos seis casos incoherentes y rendirse con Pokémon en pie (RF-98, RF-100, RF-101); importación de días (RF-97); puntos, multiplicador provisional y fijado al cierre, derrotas y anónimos en la media, oficial tras el cierre (RF-103 a RF-105); rankings de puntos del mes y de racha actual con empate compartido, vista de amigos, posición propia, jugadores sin cuenta (sin tick) y con el nombre liberado (RF-106 a RF-109, RF-112); amigos, solo con cuenta (RF-110); permisos (funciones internas y tablas cerradas a la API).
- UT-97 `cloudSync.test.ts`: cola de envíos al servidor: orden, cola guardada en el navegador sin red, solo el último turno, rechazos del servidor, oficial ya empezado en otro dispositivo (RF-98).
- UT-98 `account.test.ts`: sin configuración todo local; sesión anónima con nickname editable que envía el oficial (RF-104b, RF-112), y sin nombre si no se puede pedir el perfil; sin servicio, local con aviso (RF-93); con Google, perfil, importación, caché de la cuenta (RF-97, RF-99); cerrar sesión (RF-96); conflicto de dispositivos (RF-98); nickname.
- UT-99 `localStorageStore.test.ts`, «caché de una cuenta»: clave propia y `replaceDays`.
- UT-100 `accountUi.test.tsx`: iniciar sesión en la cabecera de Hoy (RF-93), aviso de solicitudes (RF-111), nickname y cerrar sesión en Ajustes, pestañas de Estadísticas (Yo, Rankings, Amigos), rankings con empates, tick de verificado, nombre liberado y mes anterior, nickname sin cuenta con aviso de caducidad, rankings sin cuenta (RF-109), amigos, puntos del mes y de hoy provisionales.
- UT-102 `team.baseSpecies.test.ts` (RF-12b, DEC-64): 400 días desde `TEAM_RULES_2_FROM` y 20 días con cada rival, sin dos formas de la misma especie en el equipo del jugador; los días anteriores no cambian (snapshot de UT-17).
- UT-103 `team.test.ts`, «suma de estadísticas base relativa al rival» (RF-13d, DEC-66): con cada una de las 99 variantes reales el equipo cae en la ventana sin relajarla el día anterior al cambio y el primer día con el nuevo rango. La prueba de 365 días cubre también el caso de Lance que necesita cambiar un set para llegar al mínimo; sin equipo posible, 1000 intentos y el de suma más cercana con RF-13d en `relaxed`. Los tests de RF-13b siguen con `TEAM_RULES_1` y `teamViolations` comprueba la regla de cada fecha (`rulesForDate`).
- UT-104 `supabase/pwt.test.ts` y `account.test.ts` (traspaso de la sesión anónima, 28/10/2026): la cuenta recibe los días que no tiene (también el oficial en curso, y su repetición y su enlace compartido, que la cuenta puede borrar) y no los repetidos; una cuenta nueva se queda con el nombre del navegador; el código vale una vez y una hora, y solo lo pide una sesión anónima; en el cliente, iniciar sesión pide el código y va a Google una sola vez, y al volver se canjea antes de bajar el historial; sin código o con uno rechazado se entra igual.
- UT-105 `supabase/pwt.test.ts` (F5): historial de 20 (la 21.ª repetición borra la más antigua; el resultado del día se queda) con los debilitados del equipo (RF-124b), solo de oficiales propios terminados y con tamaño limitado; compartir da un enlace corto que se abre sin sesión, es el mismo si se repite, sobrevive al historial y lo borra solo su dueño; como máximo 20 compartidas por jugador; tablas cerradas a la API.
- UT-106 `replayData.test.ts`: grabación de los pasos sin la petición (también al reanudar), compresión de ida y vuelta, rechazo de datos que no son una repetición, `ReplayClient`.
- UT-107 `ReplayViewer.test.tsx`: empieza reproduciéndose sola hasta el final (los demás casos pulsan «Pausa» al abrirla); «Toca para activar el sonido» mientras el navegador no deja sonar, no con el sonido apagado; sin menú de combate ni rendirse, etiqueta REPETICIÓN, «Volver» sin confirmar, turno siguiente, anterior, al final con el resultado y al principio, reproducir y pausa (a mitad de un turno, quieto en ese mensaje hasta reanudar), la música no se corta al saltar y se para al salir (RF-129b), «Borrar enlace» solo para su dueño.
- UT-113 `spriteUrls.test.ts`: ningún componente de la interfaz pide sprites con las URLs de `data/sprites` sin la base de la web (en Pages, `/daily-pwt/`; sin ella, 404, como pasó con los del Historial).
- UT-114 `engine.test.ts`, `partyModel.test.ts` y `ReplayViewer.test.tsx`: la vista del motor trae el objeto que lleva cada Pokémon (Truco los intercambia; tras Desarme, ninguno) y la pantalla de datos lo enseña, en los propios y en los del rival, también desde los equipos del visor; sin ese dato (repeticiones antiguas), el del set (RF-71). El test precarga la ficha de Datos (`SummaryScreen`, carga aparte): en la tanda completa su primera carga a veces tardaba más de lo que espera `findByRole` y fallaba también en CI (29/10/2026).
- UT-115 `accountUi.test.tsx` y `history.test.tsx`: mientras cargan, Rankings, Amigos e Historial enseñan la Poké Ball de carga (`Loading`) y no una lista vacía (DEC-72).
- UT-116 `scrollLock.test.tsx`: con una ventana abierta (`Modal`, `Dialog`) la página de detrás queda bloqueada, también con una sobre otra, hasta cerrar la última (E2E-74).
- UT-117 `partyModel.test.ts` y `ReplayViewer.test.tsx`: en el visor, las placas del jugador salen de la vista grabada (`requestFromView`: orden, PS, estado, activo); «Tu equipo» y «Rival» abren la pantalla de equipo en solo lectura (Datos sí, Cambiar no), el rival entero con los PS de ese momento; con la repetición de otro, el botón dice «Equipo» (RF-129c).
- UT-118 `supabase/pwt.test.ts`: un amigo ve los días cerrados, los puntos y el historial del otro y su repetición, pero no el día de hoy; quien no es amigo (o solo tiene la solicitud pendiente), un nickname que no existe, un invitado o sin sesión no ven nada; al dejar de ser amigos deja de verse; la función interna no se expone (RF-111b).
- UT-119 `accountUi.test.tsx` y `ReplayScreen.test.tsx`: al pulsar un amigo, sus estadísticas (como «Yo», sin compartir) y su historial; «Ver repetición» abre la suya (se pide con su nickname y su fecha, botón «Equipo»); «‹ Amigos» vuelve; si el servidor no da sus datos, avisa (RF-111b).
- UT-120 `supabase/pwt.test.ts` y `dayWins.test.tsx`: `day_wins` cuenta solo los oficiales de ese día terminados y validados (no los no validados ni los anulados), también sin sesión; Hoy enseña «Victorias de jugadores: X/Y» bajo el rival, «Victorias de jugadores: …» mientras carga y nada sin cuenta configurada (RF-114).
- UT-121 `BattleScreen.pinch.test.tsx` y `scripts/build-audio.test.ts`: con el Pokémon del jugador en rojo, la pantalla de combate pide la música de vida baja (tras bajar la barra) y la quita al curarse y al salir; otra vez en rojo, la vuelve a pedir. La pista sale de su vídeo, sin el silencio del principio, con sus puntos de bucle (11,98-22,7689 s, antes del fundido) y ya no hay pitido de vida baja.
- UT-122 `battleModel.pinch.test.ts`, `BattleScreen.pinch.test.tsx` y `audioEngine.test.ts`: con el último Pokémon del rival en el campo y en pie suena su tema (no mientras cae el penúltimo ni sin haber salido el último); al salir, la pantalla lo pide con transición sin parar la música; el motor apaga el que sonaba mientras entra el nuevo desde el principio; si sale con el Pokémon del jugador en rojo, sigue la de vida baja y al quitarla suena el del último Pokémon desde el principio.
- UT-123 `effects.test.ts` (DEC-53): Día Soleado pinta rayos desde la esquina de arriba a la izquierda que cruzan la pantalla, no partículas que caen, y nada al terminar.
- UT-124 `effects.test.ts` y `moveFxCues.test.ts` (DEC-53, cuarta tanda): 164 animaciones propias tras la octava tanda (cambia con el requisito: antes 61, luego 84 y 104), los cuatro climas y Truco con la suya; el clima se anima con `-weather` al ponerlo una habilidad y en cada turno que sigue, no al ponerlo un movimiento ni al acabar.
- UT-125 `ReplayViewer.test.tsx` (RF-128, DEC-67): con un KO y su cambio forzado (el turno en dos pasos), el rótulo sigue en ese turno mientras se enseña al que sale, pasa al siguiente con su primer mensaje y «Reproducir» no se salta ningún mensaje.
- UT-126 `supabase/pwt.test.ts` (RF-107b): en los rankings de puntos y de racha salen con 0 quien jugó el mes anterior, quien perdió y quien solo tiene un día importado; no quien solo tiene nickname, ni en un mes anterior a su primer oficial. UT-94 (racha) cambia con el requisito: el que perdió ayer sale con 0.
- UT-127 `battleModel.pinch.test.ts` y `BattleScreen.pinch.test.tsx` (cambio de requisito del 30/10/2026): al caer el último Pokémon del rival sigue sonando su tema (`lastPokemonThemeOn`); antes volvía el del rival.
- UT-128 `supabase/pwt.test.ts` (RF-94b): el nombre provisional no cuenta como elegido; cambiarlo sí; al liberarlo y volver, otra vez no; el traspaso de invitado a cuenta conserva la marca.
- UT-129 `welcome.test.tsx` (RF-94b): quién necesita el aviso y qué le falta; una vez al día y nunca más con «No volver a mostrar»; en Hoy sale a quien juega sin cuenta o sin nombre, «Ir a Cuenta» abre Cuenta, y no sale con cuenta y nombre, fuera de Hoy ni con un servidor sin el dato.
- UT-130 `supabase/pwt.test.ts` y `accountUi.test.tsx` (RF-111b, cambio del 31/10/2026): el historial de un amigo trae su combate de hoy, sin «Ver repetición»; la repetición de hoy sigue sin poder pedirse; UT-119 cambia con el requisito.
- UT-131 `audioEngine.test.ts`, `BattleScreen.cries.test.tsx` y `scripts/fetch-cries.test.ts` (DEC-75): los gritos se precargan con el combate; suenan los iniciales en la intro, el que entra en un cambio y, más grave, el que cae; uno sin descargar no suena; nombres que se prueban en Showdown; cada entrada del índice tiene su fichero.
- UT-132 `TodayScreen.official.test.tsx` (RF-84, cambio del 31/10/2026): sin jugar el oficial o con él a medias, la práctica está deshabilitada con su aviso; anulado o terminado, se puede. E2E-55 y E2E-08 cambian con el requisito; `startBattle` en modo práctica termina antes el oficial (`finishOfficial`).
- UT-133 `BattleScreen.test.tsx` (cambio de requisito del 03/11/2026): atrapado o sin nadie a quien cambiar, el botón del equipo se abre (con su motivo accesible) y en él Cambiar queda desactivado con el motivo y Datos disponible; antes el botón estaba desactivado.
- UT-134 `battleModel.pinch.test.ts` y `BattleScreen.pinch.test.tsx`: con la barra del último Pokémon del rival a 0 sigue su tema; dejarlo a 0 y que caiga no cambia la música (antes volvía la del rival y el tema empezaba otra vez).
- UT-135 `team.gender.test.ts` (RF-12c, DEC-76): sin género, ninguno; de un solo género, ese; uno fijado se respeta; la proporción de Bulbasaur (7/8 machos); determinista; antes de `GENDERS_FROM` nadie tiene género y desde entonces todos los que pueden. El snapshot de referencia cambia con el requisito (solo fechas posteriores).
- UT-136 `settings.test.ts`: «Música de vida baja» y «Tema del último Pokémon» se guardan; las guardadas antes de existir se leen activadas. UT-77 y otros cambian con el requisito (los ajustes llevan los dos campos).
- UT-137 `BattleScreen.pinch.test.tsx`: desactivadas, en rojo no se pide la música de vida baja y con el último Pokémon sigue el tema del rival.
- UT-138 `ReplayViewer.test.tsx` y `audioEngine.test.ts`: «Música» silencia la música de la repetición y la vuelve a pedir; «Pausa» congela el sonido (`setPaused`, que suspende el contexto) y «Reproducir» lo sigue; al salir se suelta.
- UT-139 `TodayScreen.test.tsx` (RF-34): al desplegar, cada Pokémon del rival enseña sus estadísticas como las del jugador.
- UT-143 `src/battle/fieldState.test.ts` (RF-44b, DEC-78): el motor da Espacio Raro, Viento Afín y Reflejo con los turnos que quedan, Púas con capas, que desaparecen al acabar, las subidas del activo y los efectos del Pokémon (Sustituto y Drenadoras sin turnos, Mofa con ellos, Canto Mortal en los dos con 3); el reductor sigue subidas, bajadas, efectos que empiezan y acaban, y vacía el lado al cambiar; sin `field`, nada cambia.
- UT-144 `src/ui/battle/FieldStatus.test.tsx` y `BattleScreen.test.tsx` (RF-44b): nombres y frases de la caja de mensajes; umbral del modo compacto; sin clima la pastilla dice «Estado» y abre la pantalla con «Sin cambios» y «Nada»; flechas por nivel y turnos; compacto con abreviadas, flecha y número y efectos en una línea; al pulsar una franja o ficha, su detalle en la caja de mensajes; Volver regresa a Luchar; también en el visor. La prueba «sin clima no hay indicador» de UT-67 cambia con el requisito (ahora dice «Estado»).
- UT-151 `supabase/pwt.test.ts` y `accountUi.test.tsx` (RF-111b, cambio del 04/11/2026): la repetición de hoy de un amigo no se ve mientras quien mira no ha terminado su oficial (ni a medias) y sí tras terminarlo (anulado también); el historial lo marca con `watchable` y la vista enseña «Ver repetición», sin la nota (la nota solo sale si queda una de hoy sin poder verse; UT-147 cambia con el requisito).
- UT-152 `src/ui/battle/side/sideModel.test.ts` y `useStageScale.test.ts` (RF-44c): eficacia ×4 a ×0 por tipos, sin franja los de estado, con Levitación, Absorbe Fuego, Superguarda, Globo y Bola Férrea, Rompemoldes e Intrépido, daño fijo; estadísticas con su valor original y el nivel de subida o bajada (cambio de requisito del 05/11/2026: antes, el valor calculado); diseño de paneles solo si la escala no baja y es al menos x2 (1440x900 y 1920x1080 sí; 1280x800, 1366x768 y 1100 px, no). Cambio de requisito: los casos de 1280x800, 1440x900 y 1920x1080 de `stageScaleFor` comprueban también el diseño.
- UT-153 `src/ui/battle/side/SidePanel.test.tsx` (RF-44c): con el reto del 05/11/2026, Poké Balls, PS, At. Esp. con su subida (el valor original, 145, y su «^»), objeto, habilidad y movimientos con PP; ficha de un movimiento con su descripción y sin la franja de eficacia (desactivada), que se quita al pulsarlo otra vez; ficha del objeto (con su icono, desde el 06/11/2026) y de la habilidad (sin icono); el rival con PS en %, sus PP y la ficha de sus movimientos; al pulsar uno de abajo se ve y, al salir otro al campo, vuelve solo al que está en combate; las subidas y bajadas solo del que está en combate (Ataque −2 con su «v» roja y el 2; Precisión en su línea). Cambios de requisito del 05/11/2026: franja desactivada y subidas con «^» y «v»; del 06/11/2026: el hueco de la «^» está siempre (seis huecos sin subidas).
- UT-277 `src/ui/battle/side/useSwitchCount.test.tsx` (23/12/2026): el contador de cambios con el que se vuelven a montar los paneles laterales sube con cada cambio del jugador o del rival, también al volver a un Pokémon que ya estuvo; sin cambios no sube. Así, tras cualquier cambio, los dos paneles enseñan otra vez al activo.
- UT-158 `preloadAssets.test.ts` (RF-44c, Jose 06/11/2026): se precargan los iconos de objeto de los 12 Pokémon del reto, sin repetir, y existen en `public/`.
- UT-159 `supabase/live.test.ts` y `src/ui/replay/live.test.tsx` (RF-111c, DEC-82, Jose 06/11/2026): con el oficial empezado es «jugando»; a 9 minutos del último turno guardado, aún; a 11, `playing` falso, `unfinished` verdadero y `request_live` da `not_playing`; al guardar un turno vuelve a «jugando»; terminado, ni una cosa ni otra. En Amigos, `unfinished` pinta «Combate a medias» sin «Jugando ahora» ni botón del directo.
- UT-160 `src/ui/battle/party/PartyScreen.test.tsx` (RF-70, E2E-10 en WebKit, 06/11/2026): al mostrarse la pantalla de equipo (con sus imágenes cargadas), el foco entra en la primera placa elegible (ni la activa ni una debilitada); si ya estaba dentro, no se lo quita; con los controles desactivados no lo mueve.
- UT-161 `src/battle/messageOrder.test.ts` (DEC-83, Jose 07/11/2026): la Garra Rápida sale tras el cambio del rival y justo antes del movimiento de quien la lleva (con el log real del simulador); el movimiento de la otra posición no la saca; con `cant` sale antes del aviso; si se debilita antes de actuar no sale; sin acción, antes del final del turno o al final del update; `orderBattleMessages` aplica también DEC-44.
- UT-219 `src/battle/hiddenPowerFixed.test.ts` y `src/ui/hiddenPowerDisplay.test.ts` (DEC-100, Jose 14/11/2026): desde `HIDDEN_POWER_60_FROM` los sets con Poder Oculto (y solo esos) llevan potencia 60 y antes ninguno; el simulador pide «Hidden Power Fighting 60» y sin ella la de los IV (30); el daño del simulador cae en el rango que calcula la IA con 60; la IA ve la potencia en su estado; tarjeta y Datos enseñan 60 con el tipo de los IV.
- UT-220 `src/ui/campaign/useStartWhenReady.test.tsx` y `CampaignCloud.test.tsx` (DEC-101, Jose 14/11/2026): la sesión de combate se crea aunque el guardado de la cuenta haya acabado antes de suscribirse, una sola vez con avisos repetidos; si el motor falla, aviso con «Reintentar», que crea otra sesión y vuelve a pedir el combate.
- UT-221 `src/battle/ai/lookahead.test.ts` (DEC-98, ajuste de Jose del 14/11/2026): el Shiftry de Sixto contra un Umbreon no usa Paranormal; con banquillo cambia (también recién entrado); solo, usa estado o mejora; con solo movimientos de estado no se considera sin hacer nada.
- UT-222 `src/ui/campaign/CampaignScreen.test.tsx` (DEC-102, Jose 14/11/2026): cada cambio en Equipo y PC se guarda y se conserva al salir con Cerrar y al volver a montar la campaña.
- UT-223 `src/cloud/campaign.test.ts` y `CampaignCloud.test.tsx` (DEC-102): con un guardado en vuelo, el cambio siguiente va a la cola (solo el último, en el diario), sale al confirmarse y se recupera al recargar; con un fallo se conserva y Reintentar manda los dos; mientras guarda la pantalla no se bloquea y sin conexión sí.
- UT-251 `src/ui/battle/trainerSpriteFit.test.ts` (DEC-107, Jose 22/11/2026): solo Ciprián y Sachiko llevan ajuste (x1,25 desde el centro inferior y desplazamiento que centra su figura); la mano del lanzamiento sigue al sprite; el resto, igual.
- UT-252 `src/seo.test.ts` (DEC-108, Jose 23/11/2026): título, descripción, canónica, Open Graph, Twitter y JSON-LD con las URL del sitio; `og.png` de 1200 × 630; iconos del manifest presentes; sitemap con la portada.
- UT-162 `src/core/nuzlocke/draftPolicy.test.ts` (PRD §0, Jose 11/11/2026): ventana −6 %/+8 %, conversión con decimales, límites inclusivos y vecinos excluidos en Petra y Liga. Sustituye el requisito absoluto −30/+40.
- UT-163 `src/core/nuzlocke/draftPolicy.test.ts`: `openDraft` aplica las medias y márgenes proporcionales de Petra y Liga; ignora ventanas o formas alternativas, conserva exclusiones y reproduce las 100 semillas del informe relativo.
- UT-164 `draftPolicy.test.ts`, `gymDraft.test.ts`: cuatro elecciones iniciales, dos por gimnasio y tres en Liga; preparación solo tras la tercera; la Liga queda exenta de garantía de tipo en sus tres ofertas y cada gimnasio la exige en la última pendiente.
- UT-165 `scripts/simulate-nuzlocke-draft.test.ts`: `relativeWindows` y CLI `--relative 6,8`, reproducibilidad, límites por especie y tres ofertas de Liga en ambos brazos de comparación.
- UT-166 `scripts/report-nuzlocke-draft.test.ts`: sección relativa reproducible desde el JSON; CLI `--section relative` actualiza solo su sección; `--check` acepta las tablas exactas y rechaza diferencias sin escribir.
- UT-167 `src/ui/console/glyphs.test.ts` (DEC-95): símbolos sin etiqueta accesible, símbolo desconocido como un único glifo de sustitución y texto vacío sin ancho ni espaciado residual.
- UT-168 `src/ui/console/console.test.tsx` (DEC-95): `hidden` y textos sin etiqueta accesible excluidos del lector de pantalla, incluido un símbolo pintable sin etiqueta y el lienzo vacío.
- UT-169 `src/ui/console/console.test.tsx` (DEC-95): un color inexistente usa la tinta y sombra de `ventana` al pintar los glifos.
- UT-170 `src/ui/console/console.test.tsx` (DEC-95): escala automática según el ancho del contenedor, las dos pantallas y el alto reservado; redimensionado, cambio del alto reservado y prioridad de la escala fija.
- UT-171 `scripts/decomp/esmeralda.test.ts` (DEC-95): con `EMERALD_SRC`, extracción reproducible byte a byte y conservación de nombres y hashes de todos los recursos gestionados durante `--comprobar`; sin la variable se omite.
- UT-172 `src/ui/console/console.test.tsx` (DEC-95): el marco de las ventanas (`--frame`) va con URL absoluta; con `base: './'`, una relativa en una variable CSS se resolvía contra `assets/` y en producción las ventanas salían sin marco.
- UT-173 `src/ui/campaign/teamModel.test.ts` y `TeamScreen.test.tsx` (D7, Equipo y PC): colocación inicial (vivos hasta el límite del rival por la alineación anterior y el orden de reclutamiento, el resto a la CAJA 1, los debilitados a BAJAS); mover, intercambiar y compactar el equipo; límite, equipo nunca vacío y bajas inmóviles con su aviso; PS con IV 20 o los de Poder Oculto y Shedinja con 1; teclas y claves de hueco; tocar origen y destino, Esc, CERRAR/CANCELAR y ACEPTAR con el orden del equipo. Cambio de requisito en `CampaignScreen.test.tsx`: en preparación, Continuar abre Equipo y PC (antes, desactivado).
- UT-174 `src/ui/campaign/moveDescriptions.test.ts` y `scripts/build-emerald-moves.test.ts` (D7): una descripción española por cada movimiento de la campaña, en dos líneas que caben en 128 px con la fuente estrecha y en 148 px con la normal; el generador lee cada texto inglés con sus saltos y su movimiento, incluye solo los de la campaña con la categoría de Gen 3 por tipo y falla si falta una descripción. Nombres de la época (`emerald-move-names-es.json`): uno por movimiento, en mayúsculas y de 12 letras como mucho; LÁTIGO y AT. RÁPIDO donde cambió; el traductor del combate los usa con los Pokémon en mayúsculas.
- UT-175 `src/core/nuzlocke/memberMoves.test.ts` (DEC-96): por defecto, los cuatro últimos aprendidos por nivel, forma a forma; elegidos guardados si son legales; rechazo de ilegales, repetidos, vacíos o de un debilitado; si un elegido deja de ser legal, los de por defecto.
- UT-176 `src/ui/campaign/movesModel.test.ts` y `MovesScreen.test.tsx` (D7, Movimientos): lista con todos los legales por nivel y después MT/MO; datos de Gen 3 y descripción; entrar con los elegidos o los de por defecto; aprender con hueco, olvidar con cuatro, Esc, ya conocido, SALIR y texto accesible. En `TeamScreen.test.tsx`, cambio de requisito: tocar abre el menú del PC (MOVER, MOVIMIENTOS, CANCELAR) y MOVER coge al Pokémon. En `e2e/campaign.spec.ts` (T3), cambio de requisito: tras el draft, Continuar abre Equipo y PC, se entra en Movimientos desde el menú del PC, se vuelve al equipo y ACEPTAR regresa a la Ruta; tras recargar, Continuar sigue activo.
- UT-177 `src/ui/campaign/emeraldBattleModel.test.ts` (DEC-97): PS, KO y nivel desde el motor; equipo desde la petición; sprites y cajas (rival 4 px a la izquierda y arriba del centro del juego, PS del jugador en y + 19, cambio de requisito de Jose); color de la barra y de los PP (GetCurrentPPToMaxPPState); mensajes en pantallas de dos líneas; adaptador de la sesión (arranque, decisiones y traducción de respuestas) y entrada del combate con la alineación y los movimientos guardados.
- UT-178 `src/battle/engineGen3.test.ts` (DEC-96): en Gen 3 el primer turno llega con los PP base y se gastan desde ahí; en Gen 5 siguen los Más PP del simulador.
- UT-179 `src/battle/translateEmerald.test.ts` (DEC-97): con `emeraldLog`, el rival es «GEODUDE enemigo» y el pasado, simple (usó, se debilitó, subió, bajó mucho, recuperó PS con su BAYA ARANJA); intro «¡La Líder PETRA quiere luchar!», «¡PETRA envió a GEODUDE!», «¡Adelante, ABRA!»; sin frases propias, las del diario, también justo después de traducir con las de Esmeralda.
- UT-183 `src/ui/campaign/resultModel.test.tsx` (D7, Resultado): medalla tras un gimnasio, «Has vencido» tras el Alto Mando, Salón de la Fama tras el campeón y derrota; nombre (nickname o BRUNO/AURA fijo por semilla) e ID de cinco cifras; tiempo desde el inicio, especies reclutadas por su primera forma y posiciones del Salón; pantalla: mensaje → Ficha → Ruta, derrota y Salón con su texto accesible y CANCELAR. Los caídos usan la placa sin PS en color KO con BAJA (también en el combate). T4 pasa por Resultado antes de volver a la Ruta.
- UT-184 `src/ui/campaign/league.test.tsx` (D7, Liga): rivales superados; participantes (añadir al final, quitar y renumerar, máximo seis; APTO, NO APTO u orden); evolucionan los vivos con forma final distinta sin objetos, no los caídos ni los ya finales; pantalla de participantes (caído no apto, al menos uno, ACEPTAR con el orden; plantilla fijada que no cambia y lleva al combate); escena de evolución (anuncio, pregunta con varias formas, animación que se salta tocando, felicitación y formas elegidas); línea de tiempo de la animación (20 fotogramas en negro, siluetas desde 246/26 hasta 256/16 como CycleEvolutionMonSprite, destello y forma nueva). Cambio de requisito del 12/11/2026: entre la pregunta y la felicitación va la animación. Otro del mismo día: destellos y tiempos de `evolution_graphics.c` (espiral mientras el Pokémon se vuelve blanco, arco, siluetas, círculo y lluvia con el fondo a blanco y vuelta al color).
- UT-185 `src/ui/campaign/itemTexts.test.ts`: nombre de la época (mayúsculas, 12 letras como mucho) y descripción (tres líneas de 100 px como mucho) para cada equipable y cada objeto del canje, y ninguno de más.
- UT-186 `src/ui/campaign/bag.test.tsx` (D7, Mochila): OBJETOS con los conseguidos hasta el hito y los comprados, BAYAS aparte; unidades libres (lo de otro vivo no, lo propio y lo de un caído sí); lista de 8 filas que se desplaza con sus flechas cuando no caben (Jose, 12/11/2026); cambio de bolsillo, dar sin objeto y SÍ/NO para cambiarlo; CERRAR MOCHILA. En `TeamScreen.test.tsx`, cambio de requisito: el menú del PC añade OBJETO (sin objeto abre la Mochila; con objeto, DAR y QUITAR).
- UT-187 `src/ui/campaign/exchange.test.tsx` (D7, canje de PB): lista de 6 filas que se desplaza; confirmación SÍ/NO y compra (el objeto va a la Mochila); sin PB suficientes avisa y no compra; SALIR vuelve a la Ruta.
- UT-188 `src/ui/campaign/abilityNames.test.ts` (D6, habilidades; con descripciones desde el 12/11/2026, una línea de 144 px): nombre de la época para cada una de las 76 habilidades de Gen 3 y ninguna de más, en mayúsculas y de 12 letras como mucho; fuera de Gen 3, el actual en mayúsculas; el combate traduce habilidades y objetos con los nombres de la época.
- UT-189 `src/ui/campaign/emeraldBattleAnim.test.ts` (D7, animaciones del combate): barra de PS de Gen 3 (1 PS por fotograma con 48 o más máximos, 1 píxel con menos) y espera tras el golpe; PS del rival desde su porcentaje; caída del rival (8 px cada 2 fotogramas, 8 − frontY/8 pasos) y del jugador (5 px por fotograma hasta pasar de y 160); envío (bola del rival 16 fotogramas; vuelo de la bola del jugador de 43 fotogramas con giro a un tercio de velocidad cerca de lo alto; 16 chispas al abrirse; apertura 5 + 5, crecer en 12 subiendo 16 px, color de la bola en 16, caja de PS que entra 115 px a 5 por fotograma) y retirada (encoger 2/256 y luego 16/256 por fotograma).
- UT-190 `src/ui/campaign/campaignMusic.test.ts` (D7, música y efectos de la campaña): efectos de Esmeralda para los del combate (los de estado y la baya, sin sonido) y uno por fase de destellos de la evolución; fanfarria de la evolución sin bucle, pitido de vida baja y un grito de Esmeralda para cada una de las 386 especies; tema de combate por rival (líder, Alto Mando, campeón), música de Resultado (victoria contra líder, victoria de la Liga, Salón de la Fama, nada al perder) y de la evolución; todas en el índice de audio, con bucle las de combate y evolución; desde el 12/11/2026, el tema de ciudad de los menús de cada tramo (nueve, con bucle). En `scripts/build-audio.test.ts` (UT-75), cambio de requisito del 12/11/2026: 24 pistas (con los créditos, sin bucle) y 32 efectos (15 de Esmeralda), y las victorias y el Salón de la Fama de Esmeralda suenan una vez, sin bucle.
- UT-191 `scripts/build-emerald-cries.test.ts` (gritos de Esmeralda): fichero del decompilado → especie (`ho_oh` → `hooh`), sin las muestras sin usar, y error si a una especie le falta el grito.
- E2E-01, cambio de requisito (D7, 0e20993): en la cabecera, «Modos de juego» en lugar de «Ayuda» (que se abre desde Ajustes). E2E-69, cambio del 12/11/2026: el reto diario descarga todos sus efectos y ninguno de Esmeralda (`emerald-*`, solo de la campaña).
- E2E campaña T4, cambio de requisito del 12/11/2026: si se pierde la campaña, pasa por la pantalla final para compartir, comprueba que «Guardar imagen» descarga un PNG de 720 × 960 y vuelve a la Ruta.
- UT-192 `src/ui/campaign/share.test.tsx` (D7, final para compartir): campeón o campeona con los seis y la Ficha (POKéDEX, BAJAS, TIEMPO, medallas); al perder, ante quién y los del último combate en gris; «Guardar imagen» descarga las dos pantallas a 3 aumentos con su nombre de fichero y «Compartir» usa el menú del sistema; caja de un elemento en píxeles del juego; el Salón se pinta de arriba abajo.
- UT-193 `src/ui/campaign/CampaignCloud.test.tsx` (D4 en D7, campaña en la cuenta): carga la de la cuenta al abrir y guarda en ella las decisiones (revisión 0 al crear); en conflicto bloquea, avisa y solo recarga al pulsar «Recargar campaña»; sin conexión avisa y «Reintentar» reenvía la misma operación (mismo UUID).
- `src/ui/campaign/draftModel.test.ts`, cambio de requisito del 12/11/2026 (Jose): las notas del draft dicen cómo evoluciona por cualquier método (nivel, piedra, intercambio, intercambio con objeto, amistad, belleza; varias formas agrupadas) en hasta tres líneas, y «No evoluciona.» en vez de «No evoluciona por nivel.»; después (mismo día), cada forma con su condición en la campaña (objeto sin intercambio, «cuando quieras», «tras 3 victorias», «tras vencer a NORMAN»); OTROS del draft abre el equipo y la caja solo para mirar (`CampaignScreen.test.tsx`; cambio de requisito en `DraftScreen.test.tsx`, que ya no cierra el menú con OTROS); el candidato lleva `abilityText` y `evolutionText`.
- Retoques del 12/11/2026 (Jose): `DraftScreen.test.tsx`, el menú abre con DATOS marcado y los puntitos cambian de vista; desde el 12/11/2026, tres páginas (INFO, ESTADÍSTICAS, MOVIMIENTOS: los cuatro con que llegaría, `draftModel.test.ts`), cambio de requisito en «DATOS alterna…»; `MovesScreen.test.tsx`, Esc sale, la rueda mueve una fila y las flechas pasan una página.
- UT-196 `src/ui/campaign/stepsModel.test.ts` (Jose, 12/11/2026): pasos del tramo (gimnasio: Reclutar → Equipo → Combate; Liga con Evolución si hay alguna y Participantes; con la plantilla fijada, solo Combate) y paso actual. Cambio de requisito en `CampaignScreen.test.tsx` y `CampaignCloud.test.tsx`: el botón principal dice lo que viene (nombre accesible «Continuar: reclutar (1 de 4) · preparar el gimnasio 1»).
- EVOLUCIONAR y trayectorias (Jose, 12/11/2026): `TeamScreen.test.tsx` (EVOLUCIONAR solo para quien puede; modo de solo mirar), `CampaignScreen.test.tsx` (Kadabra en el Nv37 pasa por la escena y se guarda Alakazam); cambio de requisito en `scripts/simulate-nuzlocke-draft.test.ts` (Alakazam no sale hasta un hito de Nv37 o más, con `evolvedAt` 37) y en las notas de `draftModel.test.ts` («en el Nv37», «Nv37 + ROCA DEL REY»).
- UT-197 `src/ui/campaign/campaignPreload.test.ts` (Jose, 12/11/2026): al entrar en la campaña se precarga toda la interfaz de Esmeralda (`ui-assets.json`) y los sprites del equipo vivo, el rival del tramo y la oferta; cada URL, una vez.
- UT-194 `src/core/nuzlocke/draftPolicy.test.ts` (Jose, 12/11/2026): líneas evolutivas como componentes conexos (ramas incluidas); el draft no ofrece especies ni líneas que ya se tienen, también de caídos; la garantía supereficaz se salta si en el último intento no queda ningún candidato; si faltan candidatos, la ventana se amplía solo por abajo. Cambio de requisito en UT-162 y en las ventanas de `draftPolicy.test.ts` y `gymDraft.test.ts`: margen −10 %/+8 % (antes −6 %). Cambio de requisito en «mantiene cuatro distintos…»: comprueba la exclusión en vez de igualar las cuentas a la simulación guardada, que no recluta.
- UT-195 `src/battle/ai/lookahead.test.ts` y `src/core/nuzlocke/battle.test.ts` (IA del Alto Mando y del campeón): con dos golpes que debilitan, el de prioridad si el jugador va antes; cambia a quien no recibe daño ante el ataque visto que le debilitaría; respeta estados y cambios forzados de la heurística; conoce el equipo entero del jugador pero no sus objetos ni movimientos exactos; predice el ataque más fuerte de cada tipo de lo que puede llevar (sin la lista, uno básico de cada tipo) y confirma los que le ve usar; solo el Alto Mando y el campeón usan `lookahead` y un combate entero con ella termina. Cuándo cambia: atada con Elección a un ataque inútil o con Otra Vez en un movimiento de estado; Canto Mortal a punto de acabar, Tóxico avanzado o Drenadoras con poca vida; si no hace casi nada y otro planta cara; el único que gana a un Pokémon del jugador es más importante y que reciba daño pesa más; decide en menos de 1 s con seis contra seis. Los tests de la heurística no cambian.
- UT-198 `src/ui/campaign/sidePanelsModel.test.ts` (Jose, 12/11/2026): los paneles laterales caben a 1440 x 900 y 1280 x 720 y no en móvil, ventanas estrechas o bajas; el jugador ve sus PS reales, PP y objeto actual, el rival el porcentaje; sin vista, PS llenos y estadísticas exactas de la petición; subidas y bajadas como en el juego.
- UT-199 `src/ui/campaign/CampaignSide.test.tsx` (Jose, 12/11/2026): «Tu campaña» y «Tu equipo» dan sus datos en texto; el panel de combate del jugador enseña estadísticas, objeto, habilidad y movimientos y cambia de ficha al pulsar otro; el del rival lleva su sprite y su equipo, con habilidad y ataques pero sin estadísticas ni objeto.
- UT-200 `src/ui/campaign/emeraldBattleModel.test.ts` (Jose, 12/11/2026): entrada al combate con dos destellos y franjas negras que se abren al entrar el entrenador; el entrenador entra por la izquierda, se queda mientras reta y sale por la derecha al enviar.
- UT-201 `src/battle/campaignSession.test.ts` (Jose, 12/11/2026): una decisión durante el arranque espera a que la sesión esté lista; otra con una decisión aún en el motor se descarta; pedir la reanudación dos veces no falla.
- UT-202 `src/ui/campaign/teamModel.test.ts` (Jose, 12/11/2026): la colocación de Equipo y PC se conserva al salir y volver a entrar mientras tenga los mismos miembros y no pase del límite.
- UT-203 `src/hooks/useBattle.replay.test.tsx` (Jose, 12/11/2026): con `skipIntro`, el combate retomado va directo al menú, sin entrada ni mensajes del último turno.
- UT-204 `src/battle/ai/lookahead.test.ts` (Jose, 12/11/2026): recién entrado no cambia aunque otro aguante mejor; atado o en peligro, sí.
- UT-205 `scripts/build-emerald-move-sounds.test.ts` (Jose, 12/11/2026): efectos de cada ataque con su fotograma, siguiendo saltos, llamadas, bucles y ramas; el mapa generado solo usa efectos del manifiesto.
- UT-206 `src/ui/campaign/teamModel.test.ts` y `src/core/nuzlocke/campaign.test.ts` (Jose, 12/11/2026): la campaña guarda la alineación del último combate (`lastTeam`) y el equipo del tramo siguiente arranca con los que siguen en pie, en su orden.
- UT-207 `src/ui/campaign/RouteScreen.test.tsx` (Jose, 12/11/2026): la ficha de la Liga empieza en el rival que toca y pasa por los cinco con flechas, cada uno con su estado (vencido, próximo o pendiente).
- UT-208 `src/ui/campaign/CampaignScreen.test.tsx` (Jose, 12/11/2026): en la Liga con plantilla fijada, Continuar abre Equipo y PC solo con la plantilla (sin la caja) y ACEPTAR guarda su orden y lleva a la ficha del rival.
- UT-209 `src/ui/campaign/bag.test.tsx` y `bagModel.test.ts` (Jose, 12/11/2026): bolsillos OBJ. EVOL. y MT/MO solo para mirar (no se pueden dar); las MT/MO crecen con los tramos y se nombran MTnn/MOnn.
- UT-210 `src/ui/campaign/CampaignScreen.test.tsx` y E2E de la campaña (Jose, 12/11/2026): DATOS en el menú del PC abre la ficha del Pokémon (la del draft, con sus movimientos, nivel y objeto) y SALIR vuelve; en el combate, tocar un Pokémon del equipo en cualquier momento abre CAMBIAR / DATOS / CANCELAR (CAMBIAR solo cuando toca elegir; el ayudante del E2E cambia con él).
- UT-211 `src/core/nuzlocke/battle.test.ts`, `draftPolicy.test.ts` y `CampaignScreen.test.tsx` (Jose, 13/11/2026): dificultad elegida al empezar y guardada en la partida; IA Fácil con la heurística en todos y Difícil mirando por delante también en los gimnasios; ventanas del draft Fácil −5 %/+15 % y Difícil −15 %/+3 %.
- UT-212 `src/ui/campaign/CampaignScreen.test.tsx` (Jose, 13/11/2026): botón Sonido en la cabecera de la campaña con el volumen de Ajustes.
- UT-213 `src/ui/battle/fx/effects.test.ts` (Jose, 13/11/2026): 221 movimientos con animación propia; todos los de los rivales de la campaña de Hoenn la tienen y cumplen las mismas reglas que las del diario (duración, píxeles, lienzo y determinismo).
- UT-216 `src/core/nuzlocke/unova.test.ts` (PRD §0, 13/11/2026): núcleo de la locke de N2/B2: reglas por campaña, MT y objetos del calendario aprobado, sexo de los reclutas, evoluciones de Gen 5 en la preparación y en la Liga, combate en Gen 5 y PB de Teselia.
- UT-217 `src/ui/campaign-unova/UnovaRouteScreen.test.tsx` (maqueta A3, 13/11/2026): Ruta de Teselia: lugares en el orden de los gimnasios y la Liga con Iris, botón de cada lugar sobre su círculo, ficha con tipo, estado, equipo en cuadrícula de 2 x 3 y medallas (ocultas con los paneles laterales), y la Liga recorrida con flechas.
- UT-224 `src/ui/campaign-unova/UnovaDraftScreen.test.tsx` (maqueta del draft de Teselia, 14/11/2026): la pantalla de datos del diario enseña al candidato señalado (20 IV, sin EV, naturaleza neutra, primera habilidad, PS llenos); cada fila lleva tipos en español y suma base; RECLUTAR recluta al señalado y TU EQUIPO abre el equipo.
- UT-225 `src/ui/campaign-unova/UnovaTeamScreen.test.tsx` (maqueta de Equipo y PC de Teselia, 14/11/2026): MOVER y tocar el destino intercambia; ACEPTAR devuelve el equipo en orden; el menú lleva MOVIMIENTOS y OBJETO; límite del rival; las flechas pasan a BAJAS con su fondo y las bajas no se cogen; arriba, la pantalla de datos del señalado; solo para mirar, sin ACEPTAR ni menú.
- UT-226 `src/ui/campaign-unova/UnovaMovesScreen.test.tsx` (maqueta de Movimientos de Teselia, 14/11/2026): con hueco libre, elegir de la lista lo aprende y uno que ya lleva lo avisa; con cuatro, pide cuál olvidar y la placa tocada lo sustituye; la categoría es la de Gen 5 (Mordisco físico, Lanzallamas especial); SALIR vuelve.
- UT-227 `src/ui/campaign-unova/UnovaBagScreen.test.tsx` (maqueta de la Mochila de Teselia, 14/11/2026): dar un objeto; si lleva otro, SÍ lo cambia; los bolsillos se eligen tocándolos y OBJ. EVOL. y MT/MO son solo para mirar; fondo y mochila en el color del protagonista; el contenido sale de Teselia (Restos desde el tramo de Camus, MT por tramo, nombres de 5.ª generación).
- UT-228 `src/ui/campaign-unova/UnovaExchangeScreen.test.tsx` (maqueta de la Tienda de Teselia, 14/11/2026): canjear pide confirmación; sin PB suficientes avisa sin preguntar; arriba, los PB que quedarían o los que faltan; la pantalla de tienda, lo que ya tienes del señalado y lo que lleva el equipo; SALIR vuelve.
- UT-229 `src/App.campaign.test.tsx`, `src/ui/campaign/CampaignScreen.test.tsx` y `src/testHooks.test.ts`: entrada de Teselia desde Modos y vuelta a Hoy sin gancho; indicador exclusivo de la campaña local guardada (Hoenn sin campo `campaign` y Teselia), medallas antes y después de ganar el octavo gimnasio, Liga y ausencia al perder; progreso de cuenta cargado para ambas regiones, sin usar el guardado local mientras no está cargado; sustitución entre regiones en ambos sentidos, cancelar sin cambios y aceptar tras elegir dificultad, conservación de revisión e identidad de la nueva campaña; otra campaña perdida sin confirmación; el gancho retirado se ignora.
- UT-230 `src/ui/campaign-unova/UnovaEvolutionScene.test.tsx` (maqueta de la evolución de Teselia, 14/11/2026): el mensaje va en la franja del combate del diario, CONTINUAR en el botón grande de la pantalla táctil y, con varias formas, se elige con los botones de movimiento del combate; devuelve la forma elegida.
- UT-231 `src/ui/campaign-unova/UnovaLeagueScreen.test.tsx` (maqueta de la Liga de Teselia, 14/11/2026): ficha del rival con el progreso de la Liga y la caja cerrada; tocar elige en orden (placa verde con 1.º, 2.º); un caído no es apto (placa roja); ACEPTAR devuelve el orden; sin nadie no acepta; con la plantilla fijada no cambia; volver cancela.
- UT-232 `src/core/nuzlocke/leagueEvolution.test.ts` (Jose, 14/11/2026): la evolución de la Liga ofrece también las formas con un objeto de evolución libre y lo gasta (Eevee: Vaporeon, Jolteon, Flareon además de Espeon y Umbreon); sin el objeto, solo las de sin objeto; Gloom puede quedarse como está; cada objeto sirve para un solo miembro. `league.test.tsx`, `calendar.test.ts` y los tests de antes de la Liga se adaptan a la regla. Al conservar una forma opcional en Hoenn, abre la siguiente elección con su primera opción enfocada.
- UT-240 `src/battle/ai/lookahead.test.ts` y `src/battle/campaignSession.test.ts`. Si el activo va a caer antes de actuar y su relevo solo empata, se queda con la política nueva. Reanuda y continúa combates de ambas versiones con el mismo estado y las mismas decisiones.
- UT-241 `src/ui/campaign/emeraldHealthbox.test.tsx`. Comprueba que los estados del rival se sitúan a la izquierda del rótulo PS y que la barra se pinta encima del borde de fondo del icono.
- UT-233 `src/ui/campaign-unova/unovaHall.test.ts` (14/11/2026; 15/11/2026, ajustado a las maquetas aprobadas): composición del Salón de la Fama de Teselia: tres atrás (lados y centro, el del centro sobre el protagonista) y tres delante (lados y a sus pies); con menos supervivientes, solo los suyos; se pinta primero el del centro de atrás y la fila de delante encima; el fondo (banda blanca, barra oscura con su raya y la Poké Ball gris a la izquierda con su botón).
- UT-234 `src/ui/campaign-unova/UnovaResultScreen.test.tsx` (14/11/2026): Resultado de Teselia (medalla: mensaje, placas con el caído en rojo, estuche con las medallas conseguidas y Ficha; derrota sin rival y con el aviso de fin), Salón de la Fama (supervivientes, protagonista, equipo campeón y avanzar) y compartir (en color al ganar, en gris y «Derrota ante …» al perder, medallas en ocho huecos iguales), con la música de Teselia.
- UT-235 `src/ui/campaign-unova/UnovaBattle.test.tsx` (15/11/2026): selección del combate por kit (Hoenn/Esmeralda, Teselia/diario), sesión, reanudación, cierre y reintento, niveles reales y registro de música para líder, Alto Mando e Iris; efectos y gritos del kit de Teselia sin `emerald-*`.
- UT-236 `src/ui/battle/side/SidePanel.test.tsx` (15/11/2026): ocultar estadísticas, variaciones y objeto del rival de campaña, manteniendo entrenador, habilidad y ataques, también al consultar el banquillo. El diario conserva la ficha completa.
- UT-237 `src/storage/campaignStore.test.ts` (15/11/2026): el guardado acepta la preparación de un combate de 3.ª generación (Hoenn) y de 5.ª (Teselia) y rechaza otras; antes solo aceptaba la 3.ª y el primer combate de Teselia fallaba al guardarse.
- UT-238 `src/ui/battle/BattleScreen.test.tsx` (15/11/2026): en el combate de campaña no hay «Salir» y HUIR solo enseña el aviso, sin rendirse.
- UT-239 `src/ui/battle/BattleScreen.pinch.test.tsx` (Jose, 15/11/2026): en el combate de Teselia también suenan la música de vida baja y el tema del último Pokémon del rival (y se precargan); con sus interruptores de Ajustes apagados, no.
- UT-242 `src/ui/campaign/CampaignScreen.test.tsx` (Jose, 17/11/2026): tras el octavo gimnasio la Tienda sigue abierta; al aplicar las evoluciones de la Liga o fijar su plantilla, desaparece.
- UT-243 `src/battle/illusion.test.ts` (Jose, 17/11/2026): con Ilusión, la vista marca en los dos bandos a quién imita el activo (el último del equipo) y el combate lo presenta así; al romperse, vuelve a verse el real.
- UT-244 `src/ui/campaign/CampaignScreen.test.tsx` (Jose, 17/11/2026): al preparar la Liga, Equipo y PC completa el equipo hasta seis con los de la caja; la colocación guardada del octavo gimnasio (5 en Hoenn) dejaba al sexto fuera de la Liga.
- UT-245 `src/ui/campaign-unova/UnovaMovesScreen.test.tsx` (Jose, 17/11/2026): el editor de movimientos de Teselia enseña en el detalle el tipo del movimiento señalado (los de la lista no tienen placa).
- UT-246 `src/ui/battle/party/PartyScreen.test.tsx` y `src/ui/campaign/PartySlot.test.tsx` (Jose, 17/11/2026): el icono de objeto equipado sale en las fichas de equipo en combate (daily, Torre y lockes), en Equipo y PC y en la Liga de los dos lockes, solo en los que llevan objeto; en Hoenn, donde lo pinta party_menu.c.
- UT-247 `src/core/nuzlocke/emeraldGender.test.ts` y `src/battle/campaignSession.test.ts` (Jose, 17/11/2026): los rivales de Hoenn llevan el sexo con que salen en Esmeralda (byte del entrenador frente a la proporción de la especie); un combate guardado antes, sin sexo, se reanuda igual.
- UT-248 `src/ui/battle-tower/TowerVictory.test.tsx` (Jose, 17/11/2026, maqueta A): la victoria de la Torre nombra a los siete vencidos en orden (el campeón el último) y al equipo, pinta a todos en el escenario, y Nueva serie se bloquea mientras guarda.
- UT-249 `src/core/battle-tower/tower.test.ts`, `src/storage/towerStore.test.ts` y `src/ui/battle-tower/TowerVictory.test.tsx` (Jose, 17/11/2026): seguir con el mismo equipo encadena siete series de 6 líderes y un campeón y una final con los 4 líderes restantes, los 53 sin repetir y con semillas distintas; solo se sigue tras ganar; el guardado acepta las series siguientes y rechaza vencidos repetidos; la victoria ofrece «Seguir con este equipo» solo si quedan rivales.
- UT-250 `src/ui/battle-tower/TowerVictory.test.tsx` (Jose, 17/11/2026, maqueta A de la victoria final): al completar los 53, la banda «¡Torre Batalla completada!», los 53 vencidos en el orden en que cayeron y sin «Seguir con este equipo».
- E2E-90 `e2e/tower.spec.ts` (Jose, 17/11/2026, maqueta A): una serie ganada abre la pantalla de victoria con los siete vencidos (el campeón el último) y el equipo, sin desplazamiento horizontal; Nueva serie sortea otra y vuelve a la preparación.
- E2E-91 `e2e/tower.spec.ts` (Jose, 17/11/2026): tras ganar una serie, «Seguir con este equipo» lleva a la serie 2 con rivales que no han salido y el mismo equipo, y su primer combate empieza.
- E2E-92 `e2e/layout.spec.ts` (Jose, 22/11/2026): el ancho de `.bt-stage` es el mismo en todos los fotogramas desde que se monta el combate (la escala se calcula antes de pintar, `useLayoutEffect` en `useStageScale`); antes el primero salía a escala 1 y en la repetición la pantalla se encogía al saltar de turno.
- UT-218 `src/ui/console/console.test.tsx` (Jose, 14/11/2026): sin escala fija, la consola mide el primer antepasado con caja; un envoltorio con `display: contents` (RevealWhenLoaded de la campaña) medía 0 de ancho y dejaba la consola a x1 en escritorio.
- E2E `e2e/campaign.spec.ts` T5: campaña sembrada en la Liga; evoluciones (KIRLIA → GARDEVOIR…), los seis en Equipo y PC, elección SCEPTILE 1.º y GARDEVOIR 2.º, combate contra Sixto con SCEPTILE de inicial y la plantilla y las evoluciones guardadas.
- E2E `e2e/campaign.spec.ts` T4 (DEC-97): draft de Petra, ACEPTAR, combate completo con el motor (continuar, atacar y cambiar tras KO), recarga a mitad que lo reanuda y vuelta a la Ruta con el combate cerrado en el guardado. T3, cambio de requisito: sale del Equipo con CANCELAR (ACEPTAR empieza el combate).
- T4 · Liga (`src/core/nuzlocke/leagueEvolution.test.ts`, DEC-93, PRD §0, Jose 11/11/2026): contrasta las formas finales sin objeto con el catálogo real de Esmeralda; Larvitar/Pupitar y Bagon conservan identidad, historial previo y formas intermedias al nivel actual, con sus movimientos disponibles. Tyrogue y Eevee exigen elección válida. Omite los caídos, evoluciona también la caja y conserva la idempotencia tras guardar. Rechaza fases ajenas a preparación de Liga y la plantilla ya cerrada. Valida `leagueEvolved` ausente o booleano y rechaza formatos corruptos al leer y escribir sin sobrescribirlos.
- T4 · Orden obligatorio en Esmeralda: llama a `evolveForLeague` antes de `lockLeagueRoster`; exige `leagueEvolved` incluso sin evoluciones pendientes. Las pruebas de `calendar.test.ts` fijan la plantilla viendo las formas finales; para comprobar una evolución opcional tras fijarla y releer, usan Gloom → Vileplume con Piedra Hoja. Sustituye las fixtures que fijaban la plantilla antes de evolucionar por amistad.
- T4 · Objetos de evolución: Gloom, Poliwhirl, Onix y Clamperl permanecen sin cambios al aplicar la Liga. Comprueba las evoluciones opcionales y el consumo de Piedra Hoja, Piedra Agua y Diente Mar. con el calendario real. Revestimiento Metálico carece de fuente nativa admitida: comprueba Onix → Steelix con inventario explícito en una definición genérica, sin añadirlo al calendario de Hoenn.



- T6 · Cambio de requisito UT-76 / DEC-57 (11/11/2026): no exigir cero escuchadores tras el primer toque si el contexto sigue `suspended`. Escuchar `pointerdown`, `pointerup`, `touchend`, `click` y `keydown`; reintentar `resume()` con los eventos posteriores, conservar la música pedida sin duplicarla y retirar todos los escuchadores al llegar a `running`, también si la transición ocurre al resolverse la promesa sin otro gesto. Con el contexto en marcha al primer evento, no dejar escuchadores.
- T6 · `VsBanner.test.tsx` (RF-137): comprobar `plateFontSize` en los límites de 9, 10, 11 y 12 letras, además de nombres cortos y largos: 12 px hasta 9, 10 px hasta 11 y 8 px desde 12. Comprobar el valor de `--size` de forma independiente en la placa superior del jugador y la inferior del rival.
- T5 · Cambio de requisito RF-137 (11/11/2026): sustituir el límite de intro de 3–7 s (VS de 2 s, total 6,9 s) por 8,4 s a x1, 4,2 s a x2 y 2,1 s a x4. La fase VS dura 3,5 s: escenario de 1,5 s y pancarta de 2 s. Usar `settleIntro()` de `src/test-utils/ui.ts` para preparar los tests de combate, oficiales, réplica, música y cambios: suma las fases de intro y deja 2 s para los mensajes del primer update; no modificar los umbrales del deslizamiento de E2E-47, que RF-137 no altera.
- Cambio de requisito RF-137 (Jose, 11/11/2026, tarde): escenario de 2 s y pancarta de 2 s; fase VS de 4 s e intro de 8,9 s a x1 (4,45 s a x2, 2,225 s a x4). Ajustados `VsBanner.test.tsx`, `BattleScreen.intro.test.tsx` y E2E-79.
- T5 · `VsBanner.test.tsx`: escenario inicial con fondo, nombres, retratos y sprites de lado (jugador a la izquierda, rival a la derecha); sin franjas, escudo ni logo hasta exactamente `STAGE_MS / speed` a x1/x2/x4. Después, franjas, escudo en la rejilla y logo, conservando el escenario de fondo y el nombre accesible. Con movimiento reducido, pancarta inmediata; desmontar cancela el temporizador. `BattleScreen.intro.test.tsx`: guion completo de 8,9 s, también con movimiento reducido.
- T5 · `scripts/build-trainer-side.test.ts`: imagen sintética con recorte desplazado de 32 × 32; eliminar todos los píxeles del color de la esquina de la celda, conservar los demás y su alfa sin modificar la hoja. El manifiesto debe cubrir todos los sprites de `data/trainers.json`, Nate y Rosa; celdas dentro de sus hojas y PNG existentes, de 32 × 32, con esquina transparente y contenido visible. `preloadAssets.test.ts`: un sprite adicional por rival (`-side.png`), escenario, escudo y sprites de lado de ambos protagonistas en la interfaz precargada.
- UT-180 `VsBanner.test.tsx`, `BattleScreen.intro.test.tsx`, `ReplayViewer.test.tsx`, `ReplayScreen.test.tsx` y `App.cloud.test.tsx` (RF-137): el texto de la pancarta y su nombre accesible «X contra Y» usan el nickname en el combate propio (Google o sesión anónima) y en repeticiones propias; en un amigo, directo o enlace ajeno prevalece el dueño sobre quien mira. Sin servicio de cuentas o sin nickname por fallo de perfil, usan el protagonista; se comprueban Nate y Rosa con semillas fijas. El nickname no cambia el sprite del protagonista.
- UT-157 `useStageScale.test.ts` (RF-44c, Jose 06/11/2026): zoom de los paneles: ×1,3 a 1920 × 950, ×1,15 a 1440 × 900, limitado por el alto a 1920 × 850, 1 sin paneles; en varias ventanas, consola y paneles caben a lo ancho. UT-152 (`toEqual`) incluye `sideZoom`.
- UT-156 `translate.test.ts` (RF-51, Jose 06/11/2026): un `-end` con `[silent]` no tiene mensaje (Bostezo acaba así justo antes de dormir: no sale «ya no se ve afectado»).
- UT-155 `translate.test.ts` (RF-51, Jose 06/11/2026): `-item` según su origen: Globo Helio al salir («flota gracias a su Globo Helio»), Cacheo, robo, recuperado (Reciclaje, Cosecha, Recogida) y recibido (Truco, Trapicheo, Ofrenda: «ha obtenido»).
- UT-154 `ReplayViewer.test.tsx` (RF-128, cambio del 06/11/2026): el visor lleva el botón «Sonido» del combate; su ventana cambia el volumen y lo pasa para guardarlo en Ajustes.
- UT-148 `supabase/live.test.ts` (RF-111c, DEC-80): Amigos dice quién juega y cómo va su solicitud; no se pide a quien no juega; quien juega ve la solicitud, la acepta y el amigo lee su combate en curso (semilla, IA, inicial, decisiones); pedirla otra vez no la vuelve pendiente; al terminar, las decisiones finales y el motivo; rechazada no se lee y se puede volver a pedir; anulado, `void`; sin amistad, sin cuenta o sin sesión, nada, y las tablas no se leen. `pwt.test.ts`: las comprobaciones de `list_friends` miran solo nombre y relación (cambio de requisito: devuelve dos columnas más).
- UT-149 `src/replay/liveRecorder.test.ts` (DEC-80): con las decisiones a trozos sale el mismo combate que el del amigo, hasta el final; a medias se para donde llegan; una rendición lo acaba.
- UT-150 `src/ui/replay/live.test.tsx` (RF-111c): el visor dice EN DIRECTO, su contador lleva «Eva» en vez de «Tú», espera «el turno de Eva» al ponerse al día y con los pasos nuevos llega al final (REPETICIÓN); sin permiso o anulado, lo dice; en curso arranca el motor con su semilla e inicial y vuelve a pedir; la fila del amigo (punto rojo «Jugando ahora»; el botón «▶»: pedir, esperar, rechazado y pedir otra vez, ver); mientras un amigo juega, la lista se vuelve a pedir a los 5 s aunque quien la monta se repinte cada segundo con otra función (fallo de la prueba de Jose del 04/11/2026: «Ver en directo» no salía solo); en el oficial, la solicitud sustituye a los contadores, aceptar avisa al servidor y vuelve la fila con el ojo; en la práctica no se pregunta.
- UT-147 `supabase/pwt.test.ts` y `accountUi.test.tsx` (RF-111b, cambio del 04/11/2026): `friend_profile` trae sus días hasta hoy (los puntos, solo de días cerrados) y la vista del amigo cuenta su oficial de hoy y enseña «Hoy: X/6 en pie»; el test de UT-130 en `pwt.test.ts` cambia con el requisito.
- UT-145 `scripts/lib/set-synergy.test.ts` (DEC-79): pasan un set normal, un muro con un ataque y uno de varios golpes; no pasan uno con un solo ataque fuerte, sin ataque fuerte y preciso de su tipo (Megacuerno, 85; Acua Jet, 40), con 4 ataques del lado flojo, con Encanto, con Doble Equipo y Rayo Confuso, con Comesueños o con todos sus ataques de 80 de precisión o menos; Rayo Solar no cuenta como fuerte y a los de Smogon solo se les mira eso (fuera el Exeggutor de sol; se quedan Crustle y Heatran, que no dependen de él); en el pool solo están marcados (y todos los que deben) los del PWT que fallan y los de Smogon que dependen de Rayo Solar, y la etiqueta es la que lee el reto. Cambio de requisito (Jose, 04/11/2026): antes ese caso exigía que nunca se marcara uno de Smogon.
- UT-146 `src/core/pool.rules.test.ts` (DEC-79): antes de `POOL_RULES_FROM` algún reto usaba esos sets; desde esa fecha, en 120 días ninguno. El snapshot de referencia (UT-17) cambia con el requisito solo en las fechas de 2027.
- UT-140 `supabase/discord.test.ts` (RF-115 a RF-118, DEC-77): el `state` vale una vez y caduca; `discord_link_check` dice si vale sin gastarlo (pendiente sí; inventado, caducado o usado no) y no se llama desde la API; sin cuenta no se empieza; una zona inventada no vale; la misma cuenta de Discord en otro jugador se quita del anterior; la hora va de media en media hora; avisa a su hora a quien no ha empezado el oficial de hoy, una vez (otra vez pasadas 20 h), no a otra hora, desactivado ni tras empezar; `failed` se apunta y se quita; lo de la Edge Function no se llama desde la API.
- UT-141 `supabase/functions/pwt-discord/handler.test.ts` (DEC-77): `?start` comprueba el `state` y redirige a Discord con él, los dos permisos y la vuelta a la función; con un `state` que no vale (o si la comprobación falla) vuelve con `error` sin pasar por Discord; a la vuelta, un `state` que no vale vuelve con `error` sin canjear el código ni llamar a Discord; a la vuelta vincula, mete en el servidor, da la bienvenida y vuelve con `?discord=ok`; cancelar vuelve con `cancelled`; un `state` que se gasta entre la comprobación y el final, con `error` sin tocar el servidor de Discord; sin privados, vincula y apunta el fallo; la tarea exige su secreto, escribe a cada aviso y apunta cuáles llegaron; con 429 espera y repite.
- UT-253 `supabase/public.test.ts` (DEC-63): tras `20261126010000_pwt_public_cerrado.sql`, `anon` y `authenticated` no leen, escriben ni vacían tablas de `public`, ni las ya existentes ni las nuevas (aunque no tengan RLS y los permisos por defecto lo concedieran todo); el propietario sigue leyendo; `pwt` no se ve afectado.
- UT-255 `supabase/survivors.test.ts` (DEC-109, RF-107c): en «Todos», solo quien ha terminado hoy, de más a menos con empates; perdido y anulado 0; a medias y de ayer no salen; sin sesión igual y `me` falso; en «Solo amigos», el amigo que ha jugado y el propio jugador a medias con `null`; sin sesión, vacío.
- UT-256 `src/ui/account/accountUi.test.tsx` (RF-107c): opción «Hoy» (antes «Vivos hoy», 28/11/2026) en Rankings, columna «Vivos», «—» en posición y vivos de quien no ha jugado, sin selector de mes y con su nota.
- UT-257 `src/battle/translate.test.ts` y `translateEmerald.test.ts` (Jose, 28/11/2026): una subida o bajada con 0 fases (ya en +6 o −6) dice «ya no puede aumentar / disminuir más» (Esmeralda: «no subirá / bajará más»), no «ha subido».
- UT-142 `src/ui/account/discord.test.tsx` (RF-115, RF-116, RF-118): con cuenta, Cuenta ofrece «Conectar Discord», que lleva a la dirección del servidor pedida con la zona del dispositivo; sin cuenta no sale; conectado, Sí / No y Hora se guardan con la zona, avisa si el último mensaje no llegó, si se eligió en otra zona y si no se puede guardar; desconectar; al volver con `?discord=ok` se abre Cuenta con el resultado y se quita el parámetro.
- UT-108 `history.test.tsx`: lista del historial con su resultado (copa dorada o gris tachada que se lee «Victoria»/«Derrota», debilitados en gris, RF-124b), «Ver repetición», «Compartir» copia el enlace, «Dejar de compartir»; icono en la cabecera (oculto en el móvil) y botón en Cuenta; enlace `?replay=`. En `App.cloud.test.tsx`: la repetición se envía tras el final del oficial, un enlace abre el visor sin pasar por Hoy y uno inexistente avisa (RF-134). En `cloudSync.test.ts`: la repetición va tras el final en la cola.
- UT-112 RF-80b: en `pwt.test.ts`, `close_days` pasa a derrota (`expired`) los oficiales a medias de días anteriores con su último estado (en la media solo si se jugó algún turno), no toca el de hoy, y ese día ya no admite turnos, resultado ni anulación (`day_closed`). En `localStorageStore.test.ts`: `expireOfficials`. En `App.official.test.tsx`: a medianoche se sale del combate a Hoy con el aviso; al abrir otro día, ya es derrota y se avisa; la práctica sigue. En `TodayScreen.official.test.tsx`: ya no se ofrece reanudar el de un día anterior.
- UT-111 `googleIdentity.test.ts` (DEC-70): el script de Google se carga una vez, el botón sale en español, la credencial llega con el nonce cuyo SHA-256 recibió Google, cada inicio de sesión lleva un nonce nuevo y un botón ya cerrado no recibe nada. En `account.test.ts`: iniciar sesión pide el código, abre la sesión con la credencial y la carga sin recargar; si se rechaza, se sigue sin cuenta. En `accountUi.test.tsx`: el botón de Google abre la sesión y la ventana pasa a la de la cuenta.
- UT-109 `ResultScreen.test.tsx` (RF-135): «Ver repetición» y «Compartir repetición» en el resultado del oficial (sin sesión, solo «Ver»; si compartir falla, aviso y remite al Historial; la práctica no tiene). En `App.cloud.test.tsx`: desde el resultado se abre la repetición recién jugada y «Volver» regresa al resultado. En `ReplayViewer.test.tsx`: «Inicio» antes del primer turno, el rótulo dice el turno que se está viendo y «Turno siguiente» durante un turno lo termina al instante.
- UT-98, ampliado (RF-96b, DEC-69): un fallo de red al renovar no abre una sesión anónima; una sesión rechazada avisa y se juega sin cuenta; cerrar sesión no avisa. En `accountUi.test.tsx`: icono Cuenta con tick y nickname con cuenta de Google.
- UT-101 `App.cloud.test.tsx`: App envía empezar, cada turno y terminar del oficial (no las prácticas ni el estado inicial) y vuelve a Hoy si el oficial ya estaba empezado en otro dispositivo (RF-98).
- UT-80 `src/data/sprites.test.ts` (PRD §0, 24/10/2026): ningún fotograma de `lanturn.gif` (frente y espalda) dura menos de 100 ms, para que no vuelva el parpadeo del halo a 10 Hz.
- UT-34 Sprites existen (Pokémon front/back por `spriteId`; entrenador `.gif` y `-mini.png`) con cabecera GIF/PNG válida.
- UT-35 Pool: solo evolucionados completos, deduplicados, con tags `source:<idEntrenador>` o `source:smogon-<tier>`, ≥500 sets y ≥200 especies, todos los tiers presentes, sin Caída Libre ni Rocío Bondad, sets de Smogon sin EVs ni naturaleza y con habilidad de la especie; UT-28 valida la legalidad Gen 5 de todo el pool (Smeargle/Sketch aparte) y UT-33 la regeneración de `player-sets.json` y `battle-ui-images.json`; UT-34 existencia de los sprites de todas las especies del pool.

**IA** (`chooseRivalAction`, ≥20 semillas por caso)
- UT-36 Regla 1: elige el KO garantizado de mayor precisión; KO solo con crítico no cuenta; sin KO garantizado pasa a regla 2.
- UT-37 Empate de KO: desempate determinista por semilla.
- UT-38 Regla 2: mayor daño × precisión con tipo, STAB, clima y objeto; nunca una inmunidad si hay otra opción.
- UT-39 Regla 3: Danza Espada / clima si está a salvo; ataca bajo amenaza de KO; no repite con +6, ni clima ya activo, ni estado sobre estado.
- UT-40 Regla 4: cambia al que resiste si recibe KO sin movimiento útil; no cambia sin resistente, atrapado ni sin desventaja.
- UT-41 Regla 5: mejor emparejamiento entre candidatos; índices de `switch N` según `request.side.pokemon` reordenado.
- UT-42 Determinismo; el RNG de la IA es `Prng(battleSeed+":ai")` y no consume el del sim.
- UT-43 IA trivial: primer movimiento habilitado o Forcejeo; primer vivo en `forceSwitch`; nunca inválida.
- UT-44 Decisión < 50 ms con 6 vs 6.

**Registro**
- UT-45 Una línea de cada uno de ~30 tipos → español sin ids; descartes de `-message`, `-hint`, `raw`, `debug`; tipo desconocido → texto genérico en español.
- UT-45b (DEC-36) `translate.items.test.ts`: secuencias `-enditem` capturadas del motor (`[eat]`, `[silent]`, `[weaken]`, gema, Sash, Hierba Blanca, Globo Helio, `[from]` move/stealeat) → un solo mensaje por uso, sin perder objetos quitados (Golpe Bajo, Calcinación) ni efectos propios (Restos, Vidasfera); mismos casos contra el motor real (Baya Zidra/Aranja/Safre/Anti-X, Ladrón, Truco, Bulbo Absorbente...) y 10 partidas con objetos donde ningún `[eat]`/`[silent]` da texto. (RF-51)
- UT-46 Sobre los logs de INT-01: sin `|`, ids, ni palabras inglesas (`used`, `fainted`, `sent out`, `super effective`, `The opposing`…). (RF-51)
- UT-47 Intro: "¡La Líder Camila te desafía!", "¡El Campeón Rojo te desafía!", "¡Camila saca a [Pokémon]!" y envío del inicial. (RF-53)
- UT-48 Sin literales de interfaz en `src/ui/**` fuera de `i18n/es.ts`.

**Vista y fin**
- UT-49 `viewReducer`: aplica líneas y se reconcilia con el snapshot; rival solo en %; restantes correctos.
- UT-50 Fin: turno 300 sigue, 301 → `turnLimit` derrota; empate → derrota; rendición → `lose('p1')`; gana quien debilita 6.
- UT-51 `partyMembers` (`partyModel.test.ts`): orden del request, estadísticas = `calcStats`, objeto/habilidad/naturaleza/movimientos en español, PP del estado del combate, debilitado/activo/estado, género, caída al request sin set. (RF-70, RF-71)
- UT-52 Datos generados: `icon-index.json`, `descriptions-es.json` y `sprite-boxes.json` iguales a su regeneración; toda especie usada tiene icono dentro de la hoja; todo movimiento y habilidad usados tienen descripción en español. (RF-71)
- UT-53 Geometría (`playerSpriteAnchor.test.ts`, `throwGeometry.test.ts`): el sprite del jugador asoma sobre la caja de mensajes (≥ 65 % visible, nada por arriba) para los 33 sprites; la mano del entrenador y el aterrizaje de la bola están dentro del campo y sobre su sprite. (RF-53, RF-72)
- UT-54 El motor expone los PP del jugador en la vista (no los del rival) y bajan al usar un movimiento (`engine.test.ts`). (RF-71)
- UT-55 `fetch-ui-assets`: operaciones `tile`, `clone` y `fill` con `clip`, `strip` y limpiezas con nombre válidas; todos los assets existen en `public/ui`. (RF-70, RF-71)

## 2. Componente
- CMP-01 Cabecera: `#N`, cuenta atrás hh:mm:ss con ceros, sin iconos de Estadísticas/Ayuda/Ajustes.
- CMP-02 Cambio de día con fake timers sin recargar: `#1`→`#2`, rival/equipo cambian, cuenta atrás reinicia; un solo temporizador; variante de día de 23 h.
- CMP-03 Tarjeta rival: sprite, nombre, categoría, región, especialidad solo si existe, torneo.
- CMP-04 Equipo rival: 6 especies; con el toggle oculto no hay movimientos/objetos/habilidades en el DOM; al abrir, 4 movimientos, objeto y habilidad elegida; `aria-expanded`.
- CMP-05 Tarjeta jugador: sprite, tipos, objeto, habilidad, total de base, 6 stats Nv. 50 (= `calcStats`), 4 movimientos con tipo/categoría/potencia/precisión, "—" si no aplica; tipo y categoría en texto.
- CMP-06 "Sacar primero": único inicial, visible (`aria-pressed` y texto); repetir no deselecciona.
- CMP-07 "Combatir": desactivado sin inicial con motivo visible; con inicial llama a `onStart`; botón único, sin "Práctica".
- ~~CMP-08 Emparejamientos~~ **Eliminado** con RF-37 (PRD §0, 19/10/2026); sus tests y los de `estimate` en `damage.test.ts` se borraron.
- CMP-09 Pie con aviso fan (Nintendo, Creatures, GAME FREAK, The Pokémon Company).
- CMP-10 Datos corruptos / sin solución del equipo → error en español, sin traza ni ids, sin pantalla en blanco.
- CMP-11 Sprite ausente → caja con el nombre, mismas dimensiones.
- CMP-12 Menú de movimientos: 4 botones con tipo y PP; desactivados con motivo accesible; solo Forcejeo si no hay ninguno; los desactivados no llaman a `choose`.
- CMP-13 Cambiar: abre la pantalla de equipo con los 6 Pokémon; al elegir uno, Cambiar / Datos / Cancelar; el debilitado y el activo no son elegibles (Cambiar con `aria-disabled` y motivo); el `slot` sigue el orden de `side.pokemon`; atrapado o sin banquillo → botón desactivado con motivo.
- CMP-14 Cambio forzado: solo pantalla de equipo, sin Cancelar ni Volver ni movimientos; Escape no sale; Datos disponible; debilitados no elegibles.
- CMP-15 Turno automático (recarga, dos turnos) avanza sin input.
- CMP-16 Cinco clics rápidos → un `choose`; durante animación y turno rival la pantalla táctil queda en espera (sin botones ni movimientos) y al llegar el turno siguiente reaparece el menú principal con el foco en Luchar; «Turno N» no sale en la caja de mensajes pero sí en el historial. (RF-77, RF-78)
- CMP-17 Restantes 6/6 → bajan al debilitarse, con texto (desde el 06/11/2026, solo para el lector de pantalla); las Poké Balls del rival, antes del nombre del entrenador.
- CMP-18 Campo: rival de frente, jugador de espaldas; barra rival solo %, jugador actual/máx; estado en español, clima visible.
- CMP-19 Rendirse: diálogo (foco dentro, Escape cancela); cancelar sin cambios; confirmar → `forfeit` y Resultado derrota.
- CMP-20 Salir del combate pide confirmación y descarta.
- CMP-21 Control de velocidad; con `prefers-reduced-motion` sin desplazamientos.
- CMP-22 Error del worker → mensaje en español y "Volver a Hoy".
- CMP-23 Resultado: victoria (turnos, en pie), derrota (x/6), rendición, 300 turnos; "Volver a Hoy" y "Otro combate" (mismo reto, nuevo `battleSeed`).
- CMP-24 Navegación today → battle → result → today/battle; medianoche en combate mantiene el reto de inicio.
- CMP-25 Pantalla de equipo (`PartyScreen.test.tsx`): 6 placas con nombre, PS y estado accesibles; icono, nivel y placa roja del debilitado; menú Cambiar / Datos / Cancelar; Cambiar envía el `slot`; Escape cierra el menú y devuelve el foco; sin Cancelar/Volver en el forzado; desactivada si el turno no está abierto. (RF-49, RF-70)
- CMP-26 Pantalla de datos: tres páginas con ← →, botones « » y pestañas, sin pasar de los extremos; ↑ ↓ cambian de Pokémon dando la vuelta; Habilidades con las 5 estadísticas reales, PS, habilidad y descripción; naturaleza marcada con texto; detalle del movimiento (categoría, potencia, precisión, descripción, `aria-pressed`); PP actuales/máx; Volver, Escape y Cerrar; el foco vuelve a la placa. (RF-71)
- CMP-27 Cambio animado (`BattleScreen.switch.test.tsx`): retirada a los 0,5 s y envío con su texto; rival; forzado sin retirada (`-send`); controles bloqueados y abiertos al terminar; mensajes uno a uno y sin duplicados en el historial; x4; un toque adelanta el texto; `drag` sin bola; `prefers-reduced-motion`; no se anima en el primer update. (RF-72)
- CMP-28 Mochila atenuada con motivo accesible y aviso en la caja de texto (`BattleScreen.intro.test.tsx`). (RF-73)
- CMP-30 Orden de las fases (`introTimeline.test.ts`): en la intro y en los cambios el entrenador termina de salir antes de que empiece a aparecer su Pokémon (leído de `battle.css`). (RF-76)
- CMP-29 Escala del lienzo (`useStageScale.test.ts`): fraccionaria por debajo de x2 a todo el ancho (360, 400 px), entera desde x2, entre 1 y 4, el alto manda con ventanas bajas. (RNF-06)

## 3. Integración del motor (Node)
- INT-01 20 semillas × 5 retos, jugador trivial vs rival heurístico: todas terminan, turnos ≤ 301.
- INT-02 Misma semilla y elecciones → log idéntico byte a byte; semillas distintas difieren.
- INT-03 El reto no cambia tras correr partidas; dos combates del mismo reto con distinto `battleSeed` difieren; `battleSeed` de `crypto.getRandomValues`.
- INT-04 PS rival en `/100`; jugador con PS reales; sin `|debug|` ni `|raw|`.
- INT-05 Formato: sin Team Preview; Nv. 50; IV rival por categoría, jugador con los IV del rival/EV 0; stats del sim = `calcStats`; sin cláusula de sueño ni OHKO (Frío Polar usable); sin cláusulas de especie/objeto en combate.
- INT-06 Inicial del jugador y del rival (`alwaysLeadsWith`); índices de `switch N` tras reordenar.
- INT-07 Restricciones del request (Elección, Anulación, Mofa, Otra Vez, sin PP, atrapado, recarga, dos turnos); elección inválida rechazada sin avanzar.
- INT-08 Cambios forzados (KO, Ida y Vuelta, Voltiocambio, arrastre); sin banquillo se resuelve sin bloqueo.
- INT-09 Debilitamientos simultáneos y empate → derrota.
- INT-10 300 turnos exactos siguen; superarlos → `turnLimit` (con `maxTurns` bajo forzado).
- INT-11 `forfeit` → derrota; `choose` posterior ignorado.
- INT-12 Tras cada `choose`, la IA responde a todos los requests de p2 (incluido `forceSwitch`); sin cuelgues.
- INT-13 En ≥100 partidas el rival usa al menos un movimiento de estado y un cambio.
- INT-14 Dificultad preliminar: 50 partidas con jugador "mejor daño" sobre los 5 rivales; informe de % de victorias (detecta extremos <10 % o >95 %), sin aserción estricta.
- INT-15 Turno completo (jugador + IA + traducción) < 300 ms (mediana y p95 en 200 turnos).
- INT-16 Sin `debug`/`raw` en las líneas a la UI; un nombre con HTML se renderiza como texto.

## 4. E2E (los casos sensibles al tiempo llevan `@timing` en el título —E2E-03 de las 23:59:55, E2E-21, E2E-47, E2E-48, E2E-49, E2E-50, E2E-51—: `npm run test:e2e` los excluye de la tanda principal y los ejecuta después con `--workers=1`, `npm run test:e2e:timing`; chromium + webkit; ganchos `?date=`, `?trainer=`, `?variant=`, `?seed=`, `?ai=trivial`; `page.clock`)

Las fechas "D0", "3 fechas" y "5 fechas" de abajo son, desde DEC-35, escenarios por rival (`e2e/support.ts`: Plubio, Misty, Máximo, Camila, Rojo, Brock); la fecha de cada escenario es un literal que solo siembra el equipo del jugador.
- E2E-01 Hoy completo con `?date=2026-10-19`: `#1`, cuenta atrás, rival, 6 especies, 6 tarjetas, "Combatir" desactivado con motivo, aviso fan, consola limpia. F3 (22/10/2026, cambio de requisito): la cabecera tiene los botones de Estadísticas, Ayuda y Ajustes (antes se exigía que no hubiera ninguno).
- E2E-02 Dos contextos (distinto `timezoneId`) con la misma fecha → mismo reto.
- E2E-03 `page.clock` 23:59:55 + 10 s: `#1`→`#2`, cambia el reto, reinicia la cuenta atrás, sin recarga; variante 2027-03-27 (~23 h). La cuenta atrás del #2 se espera con la duración real de ese día en Madrid (23 de octubre de 2026: con `LAUNCH_DATE` = 2026-10-24, el #2 es el 25, de 25 h, y se espera «24:59:..»; antes se suponía siempre 23:59).
- E2E-04 Medianoche con combate en curso: sigue el reto original; Hoy muestra el nuevo al volver.
- E2E-05 Partida completa contra IA trivial (3 semillas × 3 fechas) hasta Resultado; registro en español; misma semilla y decisiones → mismo resultado. Límite por partida: 420 s (24/10/2026; con equipos más fuertes las de Plubio rozaban los 240 s con 4 trabajadores en paralelo). El ayudante `waitForActionOrResult` espera a las placas de la pantalla de equipo si está abierta (cambio forzado) en vez de intentar pulsar Luchar, que queda tapado mientras cargan. `BattlePage.chooseFirstMove` espera a Luchar, al resultado o a la pantalla de equipo y, en los dos últimos casos, no pulsa nada (30/10/2026): con la máquina cargada veía aún activo el menú del turno que terminaba el combate o acababa en un cambio forzado y se quedaba esperando con «Victoria» o «Elige el siguiente Pokémon» en pantalla (también E2E-06).
- E2E-06 Cambio voluntario y forzado tras KO.
- E2E-07 Rendirse: cancelar sin cambios; confirmar → Derrota; "Volver a Hoy" y "Otro combate".
- E2E-08 Salir del combate pide confirmación y descarta.
- E2E-09 Toggle del rival: oculto por defecto, mostrar/ocultar con datos (ya no hay toggle de emparejamientos).
- E2E-44 Hoy precarga los 10 dígitos de PS y las 3 barras antes del combate (sin parpadeo de dígitos viejos). Unitario: `preloadAssets.test.ts`; propiedad de PS exactos y sin subidas fuera de curaciones: `viewReducer.hpSequence.test.ts`.
- E2E-45 Ocultar los sets del rival (1280 y 360 px y con `prefers-reduced-motion`): texto «Ver/Ocultar…», `aria-expanded` y panel del rival a la vista tras ocultar. Unitarios en `TodayScreen.test.tsx` (texto, `aria-expanded`, `scrollIntoView` con `smooth`/`auto`). (RF-34)
- E2E-46 Cambio forzado: la pantalla de equipo se cierra al elegir y el nuevo Pokémon sale con la Poké Ball (`data-switch="player-send"`, bola animada). (RF-47)
- E2E-48 Hoy solo pide sprites del reto de hoy (≤12 especies con frente y espalda y 1 entrenador). (RF-11b)
- E2E-49 Con la red lenta (retardo en `/ui/battle/*.png`), Equipo y Datos no se enseñan a medio cargar: todas las `<img>` ya cargadas en el primer fotograma. Falla sin la precarga y la espera. (RF-11b)
- E2E-50 Los PS numéricos del jugador bajan monótonos, con valores intermedios y a la par de la barra (≤1 px), y terminan en el PS exacto. Unitarios: `DataBox.hpAnimation.test.tsx` (bajada, curación, varios golpes, x2/x4, `prefers-reduced-motion`, cambio de Pokémon). (RF-11c)
- E2E-51 Orden del debilitado (`e2e/faint-order.spec.ts`, chromium y webkit, x1/x2/x4, tiempo real, sin `page.clock`): muestreo cada 50 ms de la anchura del relleno de la barra (`--fill`), el atributo `data-fainted`, la opacidad del sprite y el mensaje; en cada paso a debilitado (jugador y rival) el relleno ya es 0, el mensaje «se ha debilitado» ya se ve y el sprite seguía opaco justo antes. Falla con la vista marcando debilitado en el golpe (relleno 11-12 px al pasar a debilitado). Unitarios: `faintOrder.test.ts` (vista del golpe letal) y `BattleScreen.faint.test.tsx` (con reloj simulado: barra -> mensaje -> sprite, jugador y rival). (DEC-42)
- E2E-52 Recargar a mitad del oficial (`e2e/official.spec.ts`, chromium y webkit): tras tres decisiones, recargar y Reanudar deja el mismo Registro, PS y contadores, no recorre ninguna fase de intro y no duplica decisiones guardadas; se puede seguir jugando. (PRD §14.7 y §14.17, DEC-43)
- E2E-53 Salir y volver a Hoy: el oficial pasa a Reanudar, habilitado sin elegir inicial, y retoma el mismo estado. (PRD §4.3)
- E2E-54 Rendirse en el oficial es derrota; el botón queda deshabilitado con «Derrota · N turnos · X/6 en pie», también tras recargar; una práctica posterior (a medias o terminada) no cambia lo guardado. (PRD §14.8, §14.9, §14.10)
- E2E-55 Una práctica antes del oficial no lo gasta, no escribe en `localStorage` y no se reanuda al recargar.
- E2E-56 `@timing` (`page.clock`), RF-80b: un oficial empezado a las 23:59:30 y sin terminar a medianoche sale del combate a Hoy con el aviso, queda como derrota (`expired`) del día de inicio y Hoy muestra el reto nuevo (#N+1) con el oficial libre. (PRD §4.3)
- E2E-57 `localStorage` bloqueado (lanza): el sitio funciona, avisa de que no se guarda, el oficial queda gastado en memoria y la consola queda limpia.
- E2E-58 Registro guardado irreproducible (versión de datos y variante que ya no existen): aviso en español, oficial «Anulado» y deshabilitado, también tras recargar, y la práctica sigue disponible. (política de DEC-43)
- E2E-59 JSON corrupto en `daily-pwt:v1`: Hoy carga sin errores y el oficial está libre.
- E2E-60 (F3) `e2e/official.spec.ts`: tras rendirse en el oficial, Resultado enseña jugados 1, 0 % y racha de días 1; Copiar copia (Chromium) el texto con el formato de PRD §11 sin el nombre del rival; Estadísticas se abre desde Hoy y se cierra con Escape. E2E-11 pasa también axe con Estadísticas abierto.
- E2E-61 a 63 (F3) `e2e/menu.spec.ts`: Ayuda desde Ajustes → Cómo se juega con créditos y aviso legal (Escape vuelve a Ajustes); la velocidad de Ajustes sobrevive a recargar y la usa el combate; borrar datos tras el oficial lo deja otra vez «Jugar» y sin claves `daily-pwt*`. E2E-11 pasa axe también con Ayuda y Ajustes abiertos.
- E2E-64 (F3) `e2e/menu.spec.ts`: a 1440×900 el combate va enmarcado con escala 2; a 1280×720, sin marco.
- Humo en CI (DEC-50): los casos marcados `@smoke` (E2E-01, E2E-05 registro en español, E2E-17 build sin ganchos, E2E-60 y E2E-61) corren en Chromium en el job `e2e-smoke` de `ci.yml` (`npm run test:e2e:smoke`).
- E2E-65 `e2e/intro-slide.spec.ts` (DEC-51): tras un KO, la animación del entrenador rival es `bt-visit-right-send` y, recorrida con la Animation API, empieza fuera por la derecha, está en el centro al lanzar (30 %) y acaba fuera. E2E-49 (red lenta) vuelve a pasar con `useImagesLoadedIn` y los fondos de Datos montados siempre.
- UT-68 `partyModel.test.ts` (DEC-52): `rivalMembers` da los 6 en orden con set y estadísticas reales, PS en porcentaje, debilitado, estado y activo desde la vista, y los PP que le quedan desde la vista (llenos si no los trae; antes `pp: null`, cambio de requisito del 22/10/2026); `engine.test.ts`: la vista de los dos bandos trae los PP. `BattleScreen.intro.test.tsx` y E2E-23 (cambio de requisito, antes la Mochila atenuada): RIVAL abre el equipo rival con 6 placas en %, sin Cambiar, Datos con los PP que quedan («x/y»; antes solo el máximo), y se cierra.
- UT-69 `src/ui/battle/fx/effects.test.ts` (DEC-53): los 95 efectos (17 genéricos, 17 especiales por tipo y 61 propios: tres tandas de 20 y Maldición; 23/10/2026) caben en el tiempo del mensaje, dibujan algo, con coordenadas finitas, puntos de 1 a 7 px y dentro del lienzo, son deterministas con la misma semilla y sus temblores son pequeños y se apagan al terminar; 40 propios; `effectFor` elige el propio, el especial de su tipo (uno distinto por cada uno de los 17 tipos) o el genérico; físicos clasificados por cómo golpean (muerden, puñetazo, patada, corte); `move-fx.json` con clases conocidas y bien clasificadas. `generated.test.ts`: `move-fx.json` igual a su regeneración y cubre todos los movimientos de los equipos.
- UT-70 `src/hooks/moveFxCues.test.ts` (DEC-53, DEC-55): movimiento, usuario y objetivo de la línea `|move|` (Maldición sin ser Fantasma y Danza Espada, sobre el propio usuario); no se anima con `[miss]`, `[still]` ni `[notarget]`.
- UT-74 `src/hooks/moveFxCues.test.ts` y `effects.test.ts` (DEC-55): estados (al caer, `cant`, daño de quemadura y veneno, confusión), bayas que suben una característica, subidas y bajadas (sin flechas con 0 niveles) y golpes múltiples (desde el segundo `-damage` sin `[from]` del objetivo; ni retroceso, ni objetos, ni el turno siguiente, ni movimientos sobre uno mismo); cada estado, la baya y las flechas tienen su efecto; Maldición se dibuja sobre el usuario o sobre el objetivo. `translate.test.ts`: «¡La Baya Aslac ha subido la Velocidad de…!» y los demás objetos con el mensaje de siempre.
- UT-71 `BattleScreen.test.tsx` (DEC-53): el lienzo recibe el movimiento usado; con las animaciones desactivadas, ninguno. `settings.test.ts` y `AppMenu.test.tsx`: la opción se guarda, se lee activada en ajustes antiguos y se cambia en Ajustes.
- UT-72 `src/core/hiddenPower.test.ts` (DEC-54): Lucha 30, Siniestro 30 y Lucha 70 con IV 20, 25 y 30; coincide con el simulador en IV variados; `resolveHiddenPowerId` solo cambia Poder Oculto.
- UT-73 `src/ui/hiddenPowerDisplay.test.ts` (DEC-54): tarjeta, datos (propios y del rival) y menú del combate enseñan «Poder Oculto» (sin el tipo en el nombre, 28/10/2026) con su tipo y su potencia reales.
- E2E-66 `e2e/battle.spec.ts` (DEC-53): al usar un movimiento el lienzo pinta algo; con las animaciones desactivadas en Ajustes no hay animación.
- UT-75 `scripts/build-audio.test.ts` (DEC-57): las 10 pistas de combate tienen puntos de bucle (vuelta de más de 40 s, después de 5 s y a más de 10 s del final) y `victory-pwt` no; `planAudio` rechaza un punto sin el otro o el final antes del principio.
- UT-76 `src/audio/audioEngine.test.ts` (DEC-57), con un `AudioContext` falso: nada suena antes de la primera interacción y la música pedida antes empieza al tocar; bucle con sus puntos y jingle sin bucle; volumen y silencio en la ganancia maestra al instante; parar funde y una descarga tardía no la vuelve a encender; cada audio se descarga y decodifica una vez bajo la raíz del sitio; sin Web Audio o con la red caída, mudo y sin lanzar; `crossfadeLoopSeam` funde la costura; la música de vida baja corta la del rival y empieza desde el principio en bucle, al quitarla la del rival sigue por donde iba (contando las vueltas de su bucle) con transición (la de vida baja se apaga en 0,8 s y la del rival sube desde 0) y al entrar corta en seco, avisa una vez cuando el navegador deja sonar, lo precargado antes de tocar se decodifica al tocar, pedida otra vez vuelve a empezar, pedida antes de la interacción suena ella y no la del rival, y parar la música la quita también.
- UT-77 `settings.test.ts` y `AppMenu.test.tsx` (DEC-57): `sound` y `volume` se guardan; los ajustes guardados sin ellos, o con un volumen fuera de 0-100 o no entero, se leen activado y a 70; en Ajustes, Activado/Silenciado y el deslizador «Volumen» (en %) avisan con el valor nuevo.
- UT-78 `battleSfx.test.ts` y `useBattle.replay.test.tsx` (DEC-57): golpe neutro, supereficaz o poco eficaz según la misma acción y el mismo objetivo (no la siguiente ni otro Pokémon), uno por golpe en los múltiples, ninguno con `[from]`; tiempos de la Poké Ball; `conditionSoundFor`, un sonido por estado, la baya y las subidas y bajadas, y ninguno para los movimientos (cambio de requisito del 23/10/2026: antes la baya y las flechas no sonaban); en vivo suenan las 4 de la intro y los golpes, y al reproducir un combate guardado nada.
- E2E-68 `e2e/sound.spec.ts` (RF-91): Silenciado y el volumen bajado con el teclado a 40 % siguen así al recargar.
- E2E-70 `e2e/sound.spec.ts` (RF-91): en combate, el botón Sonido abre su ventana; Silenciado y subir el volumen a 75 % se guardan en `daily-pwt:settings`.
- E2E-69 `e2e/sound.spec.ts` (RF-87, RF-92): sin interacción, Hoy no pide audio; el combate pide la pista de su rival (`gym-`/`champion-` + región), la del último Pokémon (`last-pokemon`) y la de vida baja (`critical-health`), las dos desde el 30/10/2026, y todos los efectos del índice; sin errores en consola. **Límite:** el Chromium de Playwright no trae AAC (`canPlayType` vacío, `decodeAudioData` falla), así que los E2E no oyen nada: que suene de verdad (bucles, volumen, efectos) se comprueba a mano en Chrome, Firefox o Safari.
- UT-79 `menuSounds.test.ts` (DEC-57): «elegir» en los botones de la pantalla táctil, el equipo y los datos (también al tocar dentro del botón), «cancelar» en volver y cerrar; nada en botones desactivados, fuera del menú o en lo que no es botón.
- UT-80 `battleModel.pinch.test.ts` y `audioEngine.test.ts` (DEC-57): el pitido de vida baja solo con el activo del jugador en rojo (≤ 20 %) y en pie; nunca por el rival, ni en amarillo, ni con PS a 0, ni con otro activo; el motor lo hace en bucle, lo arranca al tocar si se pidió antes y lo para con `null`.
- UT-81 `BattleScreen.test.tsx` (RF-77b): tras pulsar un movimiento, la caja de mensajes está vacía (antes asomaba el último mensaje del turno anterior hasta la respuesta del motor).
- UT-82 `bag.test.ts` y `challenge.test.ts` (apertura del lanzamiento, DEC-03): en el primer ciclo, el de la apertura sale el día 0 intercambiado con quien estaba; el resto de ciclos no cambia; un id ausente se ignora; con los datos reales, el #1 (y las fechas anteriores) es Misty.
- E2E-67 `e2e/mobile.spec.ts` (PRD §0, 22/10/2026): a 360 px la cabecera de Hoy va en una fila (bola, `#N`, cuenta atrás y los tres iconos, sin solaparse ni salirse), y el título «Daily PWT» y «Próximo reto en» siguen para lectores de pantalla.
- UT del progreso guardado (DEC-43): `src/storage/localStorageStore.test.ts` (un oficial por día, dos pestañas, versión del esquema, JSON y días corruptos, almacenamiento nulo/bloqueado/cuota llena y su recuperación); `src/hooks/useBattle.replay.test.tsx` (reproducción con el motor real: mismo estado, petición e historial que en vivo, sin intro, sin notificar decisiones reproducidas, fallos por checkpoint, decisión rechazada y fin anticipado, rendición como última decisión); `src/App.official.test.tsx` (un intento, reanudar, resultado, rendirse, prácticas sin efecto, regla del día de inicio, día anterior sin terminar, política de reproducción fallida, sin almacenamiento); `src/ui/today/TodayScreen.official.test.tsx` (estados Jugar / Reanudar / Victoria / Derrota / Anulado, práctica, avisos); `src/ui/battle/BattleScreen.mode.test.tsx` (etiqueta y diálogos).
- E2E-47 Intro (`e2e/intro-slide.spec.ts`, chromium y webkit, tiempo real: sin `page.clock` ni saltar la transición): muestreo cada 50 ms con `getBoundingClientRect`; cada entrenador presenta >= 3 posiciones x intermedias distintas dentro del lienzo durante >= 400 ms en total, parte del borde, y la fase `enter` empieza con el iris ya revelado (opacidad < 5 %). Con el código anterior falla (iris a ~30 % al empezar la entrada). (PRD §10.2.1, DEC-30)
- E2E-10 Teclado completo: partida jugable sin ratón, foco visible, diálogos devuelven el foco.
- E2E-11 `@axe-core/playwright` sin violaciones serias/críticas en Hoy, Combate, Resultado y diálogo; contraste AA.
- E2E-12 360 px táctil: `scrollWidth ≤ 360`, objetivos ≥ 44 px, jugable con `tap`.
- E2E-13 Datos corruptos (`page.route`) → error en español.
- E2E-14 Fallo del worker → error con volver a Hoy.
- E2E-15 GIF abortado → caja con nombre.
- E2E-16 `image-rendering: pixelated`; tamaño renderizado múltiplo entero del natural; GIF animado.
- E2E-17 Build sin `VITE_TEST_HOOKS`: ganchos ignorados y ausentes del bundle.
- E2E-18 Táctil en espera durante animación y turno rival; cinco clics = una decisión; «Turno N» no sale en pantalla. (RF-77, RF-78)
- E2E-19 Solo peticiones del mismo origen; fuente local.
- E2E-20 Resultado mínimo (RF-60/61).
- E2E-21 Throttling 4G + CPU ×4: Hoy < 3 s; ruta crítica < 239 KB gzip (provisional, DEC-40); sim y `@smogon/calc` fuera de ella.
- E2E-22 E2E-01, 05, 07, 10 y 12 pasan en chromium y webkit; Firefox si el entorno lo permite.
- E2E-23 Mochila atenuada: `aria-disabled`, motivo accesible y aviso en la caja de texto. (RF-73)
- E2E-24 El sprite del jugador asoma sobre la caja de mensajes. (RF-44)
- E2E-25 Equipo desde el combate: 6 placas con nombre, nivel, PS, estado e icono; Volver; elegir Pokémon abre Cambiar / Datos / Cancelar y cambiar desde el menú envía el cambio. (RF-70)
- E2E-26 Datos: tres páginas con botones y teclado, otro Pokémon, detalle de movimiento, Volver y Escape; los PS y PP reflejan el combate. (RF-71)
- E2E-27 Cambio forzado: sin Cancelar ni Volver, Escape no sale, Datos disponible. (RF-49)
- E2E-28 axe sin violaciones serias en equipo, menú y las tres páginas de datos. (RNF-04)
- E2E-29 Teclado en el equipo: Tab, Enter abre el menú con el foco en Cambiar, Escape devuelve el foco a la placa.
- E2E-30 Alineación en Hoy: iconos de tipo del mismo ancho; en cada lista de movimientos tipo, categoría, potencia y precisión en la misma columna; cabeceras y tarjetas de la misma fila con la misma altura; tarjetas del jugador con la misma rejilla. (RF-34, RF-35)
- E2E-31 El contenido de Hoy termina por encima de la barra fija «Combatir». (RF-35b)
- E2E-32 Texto de los iconos de tipo centrado (RF-35; PRD §0, «Texto centrado en los recuadros»). Tinta de las letras medida como la skill armonia-visual: captura normal y con el texto transparente, sin sombra, en px CSS a la densidad de la pantalla. Horizontal: dentro de 2 px. Vertical: centrado o hasta 1 px más abajo, nunca más arriba, con medio píxel físico de redondeo (un icono en posición con decimales). Cambio del 06/11/2026: la medida anterior se saltaba un margen fijo que recortaba las letras y contaba la sombra; a densidad 2 (WebKit de escritorio) daba por descentrado un texto que cumple la regla.
- E2E-33 Pantalla de datos sin desbordes en 5 fechas × 6 Pokémon × 3 páginas (cajas dentro del lienzo, `scrollHeight ≤ clientHeight`, nombre del movimiento a la derecha del icono, descripción de la habilidad centrada en vertical). (RF-71)
- E2E-34 Ningún texto con `overflow` oculto corta los descendentes de la fuente (se mide el alto de tinta de `ÁÉÍÓÚpgjqyÑ` con la fuente cargada frente al alto útil de la caja) en Hoy, combate, equipo y datos.
- E2E-35 Cambio animado: el entrenador y la bola aparecen en el campo durante el cambio y desaparecen al terminar, sin bloquear el turno. (RF-72)
- E2E-37 Rejillas de Hoy (equipo rival, tarjetas del jugador y detalle del rival) a 360, 768, 1280 y 1440 px: el último elemento de cada fila llega al borde derecho del panel (±2 px).
- E2E-38 Datos: texto de los iconos de tipo de las placas de movimientos centrado (≤ 1 px lógico); el selector « Página » y el título de la cabecera se comprueban en E2E-42. (RF-71)
- E2E-42 Pantalla de datos: las mayúsculas de cada texto quedan centradas en la franja del fondo que le corresponde (`data-band`, tabla `summaryLayout.ts`), ≤ 1 px nativo, en las tres páginas. (RF-71)
- E2E-43 Equipo: las mayúsculas del nombre, el nivel y los PS de cada placa quedan centradas en su franja (`PANEL_BANDS`), ≤ 1 px nativo. (RF-70)
- E2E-39 Intro: el entrenador sale antes de que aparezca su Pokémon (rival y protagonista, leído de `getAnimations()`) y no queda ninguno tras la intro. (RF-76)
- E2E-40 Barra superior en una línea en escritorio. (RF-75)
- E2E-41 Teselas de movimiento: sin icono de tipo, nombre accesible con tipo y PP, PP centrados con el mismo hueco, botón Volver ripeado. (RF-46)
- E2E-36 Escala: a 360 y 400 px el lienzo ocupa todo el ancho (fraccionaria); a 1280×800 escala 2 y sin escala fraccionaria en los sprites. (RNF-06)

- E2E-79 `e2e/vs-stage.spec.ts` `@timing`: observar desde el montaje la secuencia escenario → pancarta → iris → fin, a x1/x2/x4; nombres, retratos y sprites de lado correctos, jugador a la izquierda, escudo y logo y nombre accesible estable. Medir 2/4/8,9 s divididos por la velocidad, con tolerancia de muestreo de −50/+800 ms. Se ejecuta en Chromium y WebKit en la tanda en serie. E2E-47 conserva sus umbrales y su timeout de 20 s; el resto de `@timing` conserva sus tiempos. E2E-48 añade la comprobación de que solo se precargan el retrato VS y el sprite de lado del rival del reto.
- E2E-80 `e2e/vs-stage.spec.ts`: con animaciones «Nunca» o «Según el sistema» y `prefers-reduced-motion`, pancarta directa, escudo visible, logo opaco y entrenadores sin silueta, sin escenario previo.
- E2E-81 `e2e/vs-stage.spec.ts`: con la Animation API, el fundido a negro (`.bt-vs-fade`) arranca a la vez que la franja (menos de 50 ms) y con un retardo de al menos 1,5 s (con esperas reales fallaba con la máquina cargada). Cubre el fallo del 11/11/2026: el fundido era un `::after` del contenedor, que se monta con el escenario, y tapaba la pancarta.
- E2E-82 `e2e/vs-stage.spec.ts`: con la Animation API, la entrada del retrato del jugador va hacia la derecha (viene de la izquierda) y la del rival hacia la izquierda, con el mismo recorrido. Cubre el fallo del 11/11/2026: el retrato del jugador está volteado (`scale: -2 2`) y su desplazamiento se volteaba con él.
- E2E-83 `e2e/campaign.spec.ts` T6: entrar en Teselia desde Modos, reclutar, combatir contra Cheren con el motor, ver el símbolo de macho de Patrat, guardar una decisión y reanudarla tras recargar sin intro. Usar la consola del diario, nunca `.emerald-battle`; al terminar, cerrar el registro y volver a Ruta/draft (si se pierde, pantalla final, como T4). Generar capturas de escritorio y móvil en `e2e-artifacts/combate-teselia/`; comprobar los paneles con la barra sobre el rival a 1606×929 y los contadores en móvil. Ejecución y comparación visual pendientes por `listen EPERM` en el sandbox; la tanda completa corresponde al coordinador.
- E2E-84 `e2e/campaign.spec.ts` T7: con un Eevee al entrar en la Liga de Teselia y las tres piedras libres, comprobar que las siete formas se pueden pulsar a 1440 y 360 px, y que elegir Vaporeon guarda y muestra la evolución en Equipo y PC.
- E2E-85 `e2e/campaign.spec.ts` T8. Abre Movimientos desde el PC de Teselia, muestra la descripción al tocar la placa equipada de Ascuas y guarda Nitrocarga al sustituirla.
- E2E-86 `e2e/campaign.spec.ts` T9. Las opciones de dificultad de Teselia tienen el mismo tamaño y conservan sus posiciones al seleccionar a 1440 y 360 px.
- UT-181 `BattleScreen.intro.test.tsx` y `preloadAssets.test.ts`: la intro se queda en `loading` hasta que están listas las imágenes del escenario y la pancarta (fondo, escudo, logo y retrato y sprite de lado de los dos); después dura lo mismo. `introImagesReady` las pide con prioridad alta y no espera más de 4 s. Los tests que miden el guion inyectan una espera inmediata; los de App que buscan la pancarta al llegar el combate dejan pasar la espera (`settle(10)`).
- UT-182 `src/ui/battle/side/sideModel.test.ts` (RF-44c): en la ficha del movimiento, las cifras que empiezan por «1» llevan `bt-side-fact-one`, que compensa los 157/2048 em vacíos a la izquierda del «1» de pokemon-dp.ttf (quedaban 1–2 px a la derecha de su rótulo; Jose, 11/11/2026). Medido en navegador: Potencia, Precisión y PP empiezan en la misma columna que su rótulo.
- UT-214 `supabase/pwt.test.ts` y `src/ui/account/accountUi.test.tsx` (RF-111d, Jose, 13/11/2026): cualquiera con sesión, con cuenta o sin ella, ve las estadísticas y el historial de cualquier jugador con nickname (también sin cuenta) con las reglas de la vista de un amigo; desde el ranking y desde «Ver» en la búsqueda; «‹ Rankings» vuelve al mismo ranking.
- E2E-78 `e2e/nickname.case.ts` (RF-137): cuenta registrada simulada, texto «Jose_11» y nombre accesible «Jose_11 contra Misty» en la pancarta; Chromium, WebKit y móvil de 360 px. Ejecutar `npx playwright test --config e2e/nickname.config.ts` por separado de la batería habitual: comparte `dist-e2e` y su puerto. La configuración usa exclusivamente `https://vs-account.invalid`, con sesión local y API interceptada; no usa cuentas ni servicios reales. La batería habitual mantiene las cuentas desactivadas.

## 5. Verificación visual (360×740 y 1280×800, fechas fijas; capturas en `e2e-artifacts/vis/` con `npm run vis`, ignoradas por git)
| ID | Estado | Comprobar |
|---|---|---|
| VIS-01 | Hoy en D0, D+1, D+3 | Jerarquía, sin scroll horizontal, estilo de los menús de N2/B2 y del PWT |
| VIS-02 | Hoy con el panel del rival abierto | Sin desbordes ni truncados |
| VIS-03 | Inicial elegido / sin inicial con motivo | Selección distinguible sin color |
| VIS-04 | Nombres largos, "—" en movimientos | Sin recortes, stats alineados |
| VIS-05 | Error de datos | Mensaje legible |
| VIS-06 | Combate: inicio | Lienzo 256×192 a escala entera, campo, caja de texto, menú 2×2, barras |
| VIS-07 | Movimientos desactivados / PP bajos | Desactivado sin solo color, tipo en texto |
| VIS-08 | Cambio y cambio forzado | Legible a 360 px, sin cancelar en forzado |
| VIS-09 | Estados, clima, PS bajos | Etiquetas de estado, contraste |
| VIS-10 | Diálogo de Rendirse | Foco, contraste, tamaño táctil |
| VIS-11 | Registro | Español, sin ids ni inglés |
| VIS-12 | Resultado victoria y derrota | Datos de RF-60 |
| VIS-13 | Pixelado | Sprites sin difuminar |
| VIS-14 | `prefers-reduced-motion`, alto contraste | Sin desplazamientos, sin pérdida de información |
| VIS-16 | Pantalla de equipo (360, 400, 1280) y menú Cambiar / Datos | Comparada con `BW_Party`/`B2W2_Party`: posiciones de placas, texto y barras |
| VIS-17 | Datos, páginas 1 a 3 (360, 400, 1280) | Superpuestas a `BW_summary_1/2/2_desc` (50 %): cada texto en su hueco, sin restos del fondo original |
| VIS-18 | Hoy (360, 1280) con el rival abierto | Cajas integradas, iconos de tipo en español alineados |
| VIS-21 | Elegir ataque, espera y turno siguiente (400 px) | Menú de movimientos → táctil en espera → menú principal |
| VIS-19 | Lanzamiento de la intro y cambio (hoja de contactos) | La bola sale de la mano y cae sobre el Pokémon; retirada con rayo rojo |

Aceptación: las 14 capturas × 2 anchos revisadas sin hallazgos de severidad alta abiertos; cada hallazgo corregido o justificado.

## 6. Trazabilidad resumida
RF-01 UT-03/18, E2E-02/03 · RF-02/03 UT-01/02/08/09 · RF-04 UT-08/17 · RF-05 UT-10..13 · RF-06 UT-14 · RF-07 UT-15 · RF-08 UT-16, INT-06 · RF-09 UT-04 · RF-10..16 UT-19..26 · RF-17..21 UT-27..32 · RF-30/31 UT-05, CMP-01/02, E2E-03/04 · RF-32..36 y RF-38/39 CMP-03..07 y CMP-09 (RF-37 eliminado) · RF-40..43 INT-01..06, UT-42 · RF-44/45 UT-49, INT-04, CMP-17/18 · RF-46..49 CMP-12..15, INT-07/08 · RF-70 CMP-25, UT-51, E2E-25/27..29, VIS-16 · RF-71 CMP-26, UT-51/52/54, E2E-26/28/33, VIS-17 · RF-72 CMP-27, UT-53, E2E-35, VIS-19 · RF-73 CMP-28, E2E-23 · RF-74 VIS-06 · RF-50 UT-36..44, INT-12/13 · RF-51/53 UT-45..48, INT-16 · RF-52 CMP-21 · RF-54..56 UT-50, INT-10/11, CMP-19, E2E-07 · RF-57 VIS-06..11 · RF-60/61 CMP-23, E2E-20 · RNF-01 E2E-21 · RNF-02 INT-15 · RNF-03 E2E-12 · RNF-04 E2E-10/11 · RNF-05 UT-32/46/48 · RNF-06 UT-34, CMP-29, E2E-16/36 · RNF-07 E2E-19 · RNF-08 E2E-22 · RNF-10 VIS · criterios 1..13 cubiertos por los casos anteriores (1: UT-08, E2E-02; 2: CMP-02, E2E-03; 3: UT-10/12; 4: UT-17; 5: INT-05/06; 6: UT-36/40/41; 7: CMP-19, E2E-07; 8: UT-19/20; 9: UT-28/29; 10: UT-34, E2E-16; 11: E2E-05; 12: VIS; 13: E2E-10/11).

## 7. Entorno y limitaciones
- Node ≥ 22.12; `@pkmn/sim` 0.10.11 y `@smogon/calc` 0.12.0 exactas; `@axe-core/playwright` como devDependency; Playwright con chromium y webkit (`npx playwright install`).
- `VITE_TEST_HOOKS=1` para el build de E2E; segundo build sin ella para E2E-17. `TZ` controlable por proceso en UT-03/05.
- Limitaciones: Safari iOS real, Firefox y móviles modestos quedan como prueba manual; rendimiento con throttling simulado; axe cubre solo parte de WCAG; RF-57 (fidelidad N2/B2) y el criterio 12 son revisión visual; los datos se validan en forma y legalidad, no en exactitud frente al juego (revisión manual con dos fuentes); el sim puede diferir de N2/B2 en casos concretos; el pool provisional es pequeño y puede forzar la relajación de RF-14.

## Beta del Árbol · K5a

- UT-258 `src/App.arbol.test.tsx`, `src/cloud/betaAccess.test.ts` y `supabase/betaAccess.test.ts`: por la decisión de acceso beta por cuenta (30/11/2026, ARBOL-BATALLA §2.1), sustituye la entrada siempre visible por entrada y URL condicionadas a concesión. Cubre cuenta autorizada/sin acceso, sin sesión/nube, fallo de red cerrado, consulta pendiente sin bloquear Hoy, respuesta tardía tras salir, lectura de modos propios con RLS, ausencia de escrituras cliente e idempotencia de la migración. Conserva miniatura Rojo/Azul y apertura en desarrollo/ganchos; prueba `betaAccess=denied`.
- UT-259 `src/ui/arbol/arbolDaily.test.tsx` (antes `ArbolScreen.test.tsx`; desde DEC-128 monta `App`): reto real, detalle rival, bloqueo de práctica antes del oficial, elección del inicial, inicio Gen 7, Resultado, reanudación con la misma semilla, decisión Z completa, exclusión mutua mega/Z, práctica sin modificar el historial y caducidad del oficial anterior. Verificar aislamiento de `daily-pwt:v1:arbol` frente a la clave PWT.
- UT-260 `src/battle/translate.test.ts` (DEC-122): la vuelta silenciosa a la forma base (`[silent]`) no da mensaje; un cambio de forma normal, sí.
- UT-261 `src/ui/battle/usum/UsumSummaryTop.sprite.test.tsx` (DEC-122): el frontal fijo de Datos con la base de la silueta en el centro de la sombra, centrado y llenando 156 × 112 por una de sus medidas.
- UT-262 `src/ui/hiddenPowerDisplay.test.ts` (DEC-122): `hiddenpowerfire` y `hiddenpowerfire60` (tarjeta, datos y menú del combate) se llaman «Poder Oculto» con su tipo.
- UT-263 `src/ui/offline/OfflineCell.test.tsx` (DEC-123): casilla «Sin conexión» de cada modo: botón con el tamaño que descarga el paquete; barra, porcentaje y cancelar mientras descarga; ✓ (y «hoy» en el reto diario) cuando está listo; el diario y el Árbol sin botón; sin red no se empieza una descarga y un fallo ofrece reintentar.
- UT-264 `src/ui/offline/OfflineCell.test.tsx` (DEC-123): la etiqueta «Sin conexión» de la cabecera solo sale sin red; Modos enseña una casilla por modo y mira qué paquetes están guardados; mientras se instala el service worker las casillas salen en gris y no se pulsan; sin service worker no hay columna.
- UT-265 `src/storage/towerStore.test.ts`, `src/cloud/campaign.test.ts` y `src/ui/campaign/CampaignCloud.test.tsx` (DEC-123): con cuenta y copia en el dispositivo, sin red se sigue jugando (las escrituras van al diario, solo vale el último cambio tras el pendiente) y se sube en orden al reintentar o con el evento `online`; un cambio en otro dispositivo da el conflicto; sin copia sigue el bloqueo con «Reintentar». Sustituye a los casos de UT-193 y UT-223 que pedían bloquear con un fallo de red.
- UT-266 `scripts/lib/offline-packs.test.ts` (DEC-123): `offline-packs.json` lleva la huella y los bytes de cada sprite y audio (sin efectos) y los grupos con su carpeta y filtro; la huella cambia con el contenido y la del build coincide con la que calcula el navegador.
- UT-267 `src/ui/offline/OfflineCell.test.tsx` (DEC-123): la casilla de un modo preparado es un botón «Borrar la descarga»; abre la confirmación con el tamaño, Borrar llama a `deletePack` y Cancelar o Escape no.
- UT-268 `src/offline/manifest.test.ts` (DEC-123): lo que pesa el paquete de un modo y lo que falta por descargar salen de los bytes de cada fichero del manifiesto; por debajo de 1 MB se enseña en KB.
- UT-269 `src/cloud/account.test.ts` (DEC-124): sin red al abrir, con la marca de cuenta del navegador, sesión de Google con el nickname y el historial guardados y la campaña del dispositivo; igual si solo falla el perfil; al volver la red se abre la sesión y se sube lo terminado sin conexión; sin marca, local como siempre; con red baja en segundo plano campaña y Torre; cerrar sesión borra el nickname guardado.
- UT-270 `src/cloud/campaign.test.ts` (DEC-124): con la copia del dispositivo anticuada y nada pendiente, se toma la de la cuenta sin conflicto.
- UT-271 `src/core/attackless.test.ts` (DEC-125): `hasAttack`; las bolsas tienen sets sin ataque; desde `ATTACKLESS_FROM`, ningún set sin ataque en el equipo del daily del PWT ni del Árbol (60 días) ni de la Torre (40 rachas).
- UT-273 `src/ui/battle/fx/effects.test.ts` (DEC-53, Árbol): todo movimiento de rivales y pool del Árbol tiene clase en `move-fx.json` (los de 7.ª incluidos; Fuerza Lunar `shot`, Campo de Hierba `weather`, Última Palabra `drop`), los 60 de las tandas 10 a 12 tienen animación propia y los especiales de Hada usan el suyo.
- UT-272 `scripts/arbol-assets.test.ts` (DEC-126): `sprite-boxes.json` del Árbol coincide con `buildSpriteBoxes({ cardBoxes: true })`; Talonflame crece más de un 30 % en la tarjeta con el mismo suelo; Garchomp, Pyukumuku y Snorlax no tienen caja `card`.
- UT-274 `src/ui/battle/party/partyModel.test.ts` (DEC-127): con la mega en combate, los paneles muestran su habilidad, tipos y estadísticas (rival por `forme`, jugador por los detalles de la petición) y conservan el nombre y el objeto del set. `UsumTopScreen.test.tsx`: la tinta del nombre, género y Lv queda separada al menos 4 px y el nombre completo cabe a nivel 50 (Tentacruel, Crabominable…). `arbolSprites3d.test.ts`: la precarga incluye la mega de quien lleva megapiedra, y solo la de su piedra (cambia el requisito: antes solo las doce vistas).
- UT-275 `src/ui/arbol/arbolDaily.test.tsx` (DEC-127): el resultado del combate oficial del Árbol tiene Copiar; el de práctica no.
- UT-276 `src/ui/arbol/arbolDaily.test.tsx` y `src/App.arbol.test.tsx` (DEC-128): el Árbol va por el Hoy, el combate y el Resultado comunes: pie, sin historial abajo, estado del oficial en su botón, Resultado con estadísticas, Copiar y Ver repetición; la beta en su almacén y el día público (#54) en el común. `App.arbol.test.tsx` fija la fecha (11/12/2026): antes dependía del día en que se lanzaba. `partyModel.test.ts`: el panel lateral del jugador (montado con la vista) toma la mega de la forma de la vista.
- E2E-99 `e2e/arbol.spec.ts` (DEC-128): el 16/12/2026, Hoy del Árbol con barra fija y pie, sin historial abajo; rendirse en el oficial lleva a un Resultado con estadísticas, Copiar y Ver repetición, y Hoy enseña el oficial jugado.
- E2E-100 `e2e/arbol.spec.ts` (15/12/2026): en la repetición del Árbol, la pantalla de abajo (controles) va centrada bajo la de arriba, como en 3DS.
- E2E-94 `e2e/offline.spec.ts` (DEC-123, chromium): tras abrir Hoy con red y guardarse el reto, sin conexión la web recarga, enseña «Sin conexión» y el oficial se juega con sus sprites.
- E2E-95 `e2e/offline.spec.ts` (DEC-123, chromium): «Preparar sin conexión» de la Torre se cancela, se vuelve a lanzar, acaba en ✓ (botón «Borrar la descarga») y después, sin red, un sprite y una pista del paquete se sirven desde la caché.
- E2E-96 `e2e/offline.spec.ts` (DEC-123, chromium): una copia guardada de un sprite del reto con otra huella se vuelve a descargar al recargar con red y queda con la huella del manifiesto.
- E2E-97 `e2e/offline.spec.ts` (DEC-123, chromium): con la Torre preparada, su casilla pide confirmación; Cancelar y Escape cierran solo la confirmación sin borrar; Borrar quita de la caché los ficheros solo de la Torre, conserva los del reto de hoy y la casilla vuelve a «Preparar».
- E2E-98 `e2e/offline.spec.ts` (DEC-123, chromium): con Hoenn preparado y un grito guardado con otra huella, al volver a abrir Modos el ⬇ enseña solo lo que falta (en KB), no el paquete entero.
- E2E-102 `e2e/offline.spec.ts` (DEC-134, chromium): con el service worker al mando y un `index.html` guardado distinto del publicado, al recargar con red se carga el publicado; sin red y sin la caché de páginas, el del precaché.
- E2E-93 `e2e/arbol.spec.ts` (`@smoke`): con ganchos, entrar por URL, desplegar rival y seleccionar inicial; práctica bloqueada hasta terminar el oficial. Con `betaAccess=denied`, el enlace presenta Hoy del PWT y Modos no ofrece la entrada beta.
- VIS-22: comparar Hoy con rival plegado/desplegado y Resultado de victoria/derrota con `docs/maquetas/arbol/`, a 360 px y escritorio; comprobar además los selectores provisionales mega/Z en Luchar. La revisión USUM del combate completo corresponde a K4. Capturas y mediciones pendientes del coordinador por `listen EPERM` en el sandbox de K5a.

### Sprites 3D del Árbol (DEC-117)

- Selecciona la forma y el lado publicados en Gen 7; conserva X4a para ausencias,
  estados dudosos/fallidos y defectos visuales excluidos, y conserva el sustituto.
- Compensa `spriteScale` y coloca el origen de cámara en el apoyo del campo sin
  usar alturas de la Pokédex ni modificar el HUD. Aplica el mínimo de encuadre
  de combate documentado en ARBOL-MODELOS; Rotom no puede quedar como un icono.
- Conserva los tres encuadres de `combate.png` con la función compartida de la
  maqueta; verifica compensación de encuadre y proporciones Garchomp/Cintia y
  Lurantis/Lulú. Prueba los límites de todas las siluetas publicadas y los extremos
  Wailord, Steelix y Ribombee, además de Rotom y Manectric: ningún rival invade el HUD
  superior y al menos el 60 % del cuerpo propio queda sobre el HUD inferior.
  Joltik y Cutiefly no tienen WebP publicado en este pool; cubre dimensiones
  diminutas con metadatos sintéticos sin confundirlas con renders reales.
- Si falla el WebP, muestra el GIF y recupera su ajuste de límites X4a.
- Comprueba que están publicados los 14 entrenadores y que la precarga solo enumera
  seis vistas propias, seis rivales y el entrenador del reto.
- Comprueba correspondencia índice/manifiesto/assets y perfil q90 con SHA-256.
  Ejecuta `gen:arbol-sprites3d -- --comprobar` con la caché para cotejar las huellas.
- Captura escritorio (incluido 1280 px y «Velocidad: x4»), móvil e intro con los
  recursos de la maqueta aprobada; revisión visual a cargo del coordinador.

### Texto ROM USUM

- `UsumText.test.tsx`: contorno cardinal desde la máscara original, sombra del
  HUD, tinta al final, celdas completas sin recorte y render sin suavizado.
  Comprueba el búfer a resolución física con escala fraccionaria y DPR 2,
  compresión de nombres largos y alineación derecha sin `transform` local.
- Contrasta en navegador textos de cambio/Datos, movimientos, HUD y títulos
  laterales en móvil/escritorio y DPR 1/2. Esta comprobación y las revisiones
  visuales corresponden al coordinador; los mocks de canvas no las sustituyen.

### Ajustes de beta del Árbol (DEC-118)

- `arbolDaily.test.tsx`: objeto y habilidad abren la ficha con un toque, muestran
  la descripción Gen 7 y cierran con Escape; los movimientos conservan desplegable.
- `UsumMenus.test.tsx`: comprueba blanco sobre el fondo oscuro de las dos fichas
  laterales, contraste ≥4,5:1 y categoría de 48 × 16 sin invadir PP/tipo/nombre.
- `UsumTopScreen.test.tsx`: conserva sprite y encuadre del entrenador entre fases
  a x1/x2/x4; comparte aparición en intro y relevos de ambos lados; mantiene el
  debilitado para su caída, separa retirada/envío y suprime los efectos sin animaciones.
- `preloadUsumAssets.test.ts`: coteja el inventario con todos los PNG públicos,
  espera `decode()` y excluye USUM del inventario PWT y los sprites 3D del lote.
  `BattleScreen.usum.test.tsx` comprueba la espera antes de la intro sin pasar por Hoy.
- Ejecuta los estados visuales y la prueba con caché vacía de
  [ARBOL-BATALLA](ARBOL-BATALLA.md#ajustes-de-la-beta-hoy-intro-y-recursos-01122026)
  en móvil 375 px y escritorio. Los tests DOM no verifican fotogramas ni fluidez.


### Texto y menú de cambio USUM (DEC-119)

- `UsumText.test.tsx`: origen y caja coinciden con píxeles físicos a escala
  fraccionaria/DPR 2; celda completa para «Gigadrenado», sin mover la línea base.
- `UsumMenus.test.tsx`: PS/nivel con estilo y línea común, barra inferior alineada,
  misma pieza en Cambio/Datos y estados accesibles; centro del botón de una sola
  columna, solape de remates y zoom exclusivo de USUM.
- `UsumTopScreen.test.tsx`: cajas de una/dos líneas enteramente dentro de la placa
  de 46 px; seis estados en ambos lados mediante PNG y anuncio oculto conservado.
- `python -m unittest discover -s scripts/rom -p test_usum_font_status.py`: extracción
  de la fila de borde con una fuente sintética, tinta publicada de g/j/p/q/y,
  contraste ≥4,5 sobre todos los píxeles de fondo bajo PS/nivel y seis placas con
  procedencia española.
- Captura los estados, tamaños y DPR indicados en
  [ARBOL-BATALLA](ARBOL-BATALLA.md#cambio-mensajes-y-placas-de-estado-usum-01122026-dec-119)
  y verifica posición, foco y toque tras cambiar entre paneles y vertical.


### Regresión USUM: revelación, escala, HUD y foco (01/12/2026)

- `useBattle.usumIntro.test.tsx`: comprueba fases y reloj con revelación de 450 ms,
  x1/x2/x4 y animaciones activadas/desactivadas.
- `UsumTopScreen.test.tsx`: conserva entrenador/lienzo/URL entre fases, revela
  sin desplazamiento ni escala durante todas las fases y omite efectos con movimiento reducido.
  Comprueba separación de nombre/género/nivel con avances reales de la ROM para
  Typhlosion, Talonflame y Manectric, géneros M/F/ausente y niveles 50/100.
- `arbolSpritePlacement.test.ts`: usa metadatos publicados v2 de Manectric,
  Typhlosion y Rotom para verificar escala relativa, cuerpo sin recorte superior
  o izquierdo en Manectric y al menos el 60 % sobre el HUD. El mínimo propio
  pasa de 160 a 104 px por el requisito de conservar escala entre especies.
- `UsumMenus.test.tsx`: no enfoca LUCHAR al habilitar acciones; Tab y Enter
  permiten seleccionarlo. Captura adicional obligatoria con ratón y teclado:
  sin contorno inicial, indicador visible siguiendo la silueta tras Tab.
- Coordinador: ejecutar pruebas focalizadas y cierre completo, render diagnóstico
  de la bola y capturas móvil/escritorio. Revisar iris, anuncio, retirada y envío
  a las tres velocidades, movimiento reducido, HUD con nombres largos y foco.
  La pose fija de diagnóstico no valida ni sustituye las animaciones de bola.


### Regresión USUM: encargo 5 (01/12/2026, DEC-120)

- `translate.test.ts`: líneas reales `-singleturn` de Pico Cañón, Coraza Trampa,
  Capa Mágica, Robo y demás efectos presentes en el pool; quemadura por contacto
  con `-status` y ausencia de mensaje redundante de Respiro.
- `UsumText.test.tsx`: contorno posterior a la rasterización con desplazamientos
  de ±1 píxel físico, huecos conservados y ausencia de compresión horizontal
  aunque `maxWidth` sea inferior al avance. Conserva alineación física/DPR 2.
- `UsumMenus.test.tsx`: ancho natural de PP, categoría sin solape, un solo grupo
  animado del iris en cierre/apertura y bola central dentro del mismo grupo.
- `UsumTopScreen.test.tsx`: posición/escala definitivas y ninguna animación de
  entrenador en todas las fases a x1/x2/x4; origen de lanzamiento fijo ante
  distintos encuadres de Pokémon. Conserva supresión por movimiento reducido.
- `arbolDaily.test.tsx`: cuatro filas `MoveList`, categoría/tipo/PP y fichas con
  descripción y PP de Gen 7; sin desplegables ni aviso de progreso local.
- Coordinador: ejecutar pruebas focalizadas y cierre completo; capturas de Hoy,
  cabecera (reposo/hover/foco/pulsado), menú de movimientos y mega, intro a las
  tres velocidades y movimiento reducido en Chromium/WebKit, móvil/escritorio
  y DPR 1/2. Revisar con `web-design-guidelines` y `armonia-visual`; no atribuir
  fidelidad visual basándose solo en DOM o mocks de canvas.


### Datos USUM en dos pantallas: placas y alineación (02/12/2026)

- `UsumPartyScreen.test.tsx`: fondo ROM y placas separadas para sprite,
  estadísticas y franja inferior; nombre/género con separación de 4 px, sin
  punto, nivel con espacio y estado presente. Comprobar límites de las placas,
  cinco estadísticas, PS de tres cifras y dos tipos.
- Comprobar dos filas iguales con etiquetas Habilidad/Objeto, icono de objeto,
  valores y descripciones alineados en x=90; ambas descripciones deben usar
  la misma escala y ocupar una o dos líneas, sin elipsis y dentro de su fila.
- En cada movimiento, comprobar categoría 36 × 12 centrada con la píldora,
  después de PP y antes de (i), dentro del marco y con muestreo de píxel.
  Conservar las pruebas de navegación, fichas, Escape, foco y respaldo GIF.
- Coordinador: ejecutar pruebas focalizadas y cierre completo; capturar Datos
  en móvil 375 px y escritorio 1280 × 800, DPR 1/2, con Goodra hembra,
  Hidratación y Gafas Elección; repetir con dos tipos, nivel 100, estado,
  nombres/descripciones largos, categorías física/especial/estado y PP de
  tres cifras. Capturar sprite 3D y GIF, fichas abiertas y vuelta a Cambio.
  Revisar tinta y separación entre líneas con `armonia-visual`, y los cambios
  con `web-design-guidelines`. Las cajas de jsdom no validan la tinta pintada.

### Frontales fijos de Datos del Árbol (DEC-117)

- `scripts/arbol-sprites3d-nitidez.test.ts`: ningún sprite 3D del campo ni de Datos se amplía por encima de su
  resolución (Dhelmise, 22/12/2026). `scripts/lib/model-render.test.ts`: piezas ocultas por su grupo y pose fija ceñida a lo pintado.
- `scripts/arbol-sprites3d-fijos.test.ts`: cotejar índice, manifiesto, dimensiones,
  encuadre, bytes y hashes; excluir defectos rechazados y frontales animados;
  comprobar que los WebP no contienen animación.
- `scripts/rom/test_publish_arbol_sprites.py`: publicar solo el primer PNG a q90,
  conservar anclaje/escala/framing y verificar sin escrituras; rechazar origen
  modificado o publicación corrupta. Mantener las regresiones v1/v2 del animado.
- `UsumSummaryTop.sprite.test.tsx`: elegir animado, fijo y GIF; aplicar encuadre
  3D suavizado al fijo; usar GIF ante error; aislar modos ajenos al Árbol.
- Verificación visual del coordinador: Datos con frontal animado/fijo/GIF en
  móvil y escritorio, incluida comparación con el campo y las seis variantes
  marcadas `dudoso` en el manifiesto original.

### Entrenadores especiales e insignia (DEC-131 y DEC-132)

- `scripts/arbol-specials.test.ts`: sets oficiales de la ROM, propuestas con origen y `verified: false`, EV, legendarios exclusivos de su jefe y límites de megapiedra y cristal Z en 100 semillas por rival.
- `src/core/arbol/challenge.test.ts`: 14 rivales en el primer ciclo y 22 desde el segundo; los 14 primeros retos conservan su contenido; el insignia, si sale, va el último; el legendario cierra siempre.
- `src/core/signature.test.ts` y UT-16: en el PWT, el insignia abre hasta `SIGNATURE_LAST_FROM` y cierra desde entonces; Rojo y Azul no tienen.
- `scripts/validate-arbol.test.ts`, `scripts/import-arbol.test.ts`, `scripts/build-arbol-player-sets.test.ts`: los datos regenerados sin red son iguales, el calendario amplía la lista en el día 14 y el pool del jugador no cambia.
- `scripts/rom/test_model_catalog.py`: entradas de los modelos nuevos, legendarios solo de frente y Sina en 2D.

### Sina fuera del Árbol (DEC-135, 22/12/2026)

- `src/core/arbol/challenge.test.ts`: calendario completo del primer ciclo con Lulú en el 01/01/2027 y los demás días como estaban; Sina no sale en ningún día público; desde el segundo ciclo, los 22 de la bolsa.
- `scripts/validate-arbol.test.ts` y `scripts/arbol-specials.test.ts`: la bolsa ampliada no la incluye y el validador rechaza una que la lleve.

### Iris, invitada del PWT (DEC-136, 22/12/2026)

- `src/core/guests.test.ts`: Iris el 04/01/2027 con su equipo y Haxorus al final; los otros 105 retos de los dos primeros ciclos, idénticos; en la bolsa desde el 08/04/2027; fuera de la Torre y del pool del jugador.
- `src/core/bag.spread.test.ts` (UT-88): 40 ciclos, los dos primeros de 53 y los demás de 54, con las mismas reglas de reparto.
- `src/core/challenge.snapshot.test.ts` usa solo la entrada original del calendario: el fichero de referencia no cambia.

### Máximo y modelos de Rubí Omega (DEC-137, 22/12/2026)

- `scripts/arbol-specials.test.ts`: Máximo lleva su equipo del PWT con los dos objetos cambiados y Metagross al final. `src/core/arbol/challenge.test.ts`: 22 rivales desde el segundo ciclo (cambio de requisito).
- `scripts/build-audio.test.ts`: la pista de la ROM y su bucle; rechaza una ROM fuera de la caché.
- `scripts/rom/test_h3d.py` (con las dos ROM): la espera cierra el bucle, solo se mueven tronco, cabeza y hombros, y todas las superficies llevan el mismo contorno. `scripts/lib/model-render.test.ts`: ese contorno no se aplica a los cristales.

### Árbol sin entrenamiento y tamaño de los rivales (DEC-133, 17/12/2026)

- `src/core/arbol/challenge.test.ts`: hasta `ARBOL_UNTRAINED_FROM`, el rival y el jugador llevan los EV y la naturaleza de su set; desde entonces, 0 EV y Seria, con los mismos IV, sets y orden. El snapshot del Árbol solo cambia en EV y naturaleza, y solo desde esa fecha (cambio de requisito).
- `src/ui/common/arbolSpritePlacement.test.ts` (cambio de requisito): exponente 0,75 también por encima de 1,6 m; tope de 158 px sobre el cuerpo y de 240 px de ancho; Gyarados por encima de Drampa; los pies de todos los rivales publicados en (300, 153) salvo que crucen el borde izquierdo; Aquiles, 5 px a la derecha y 4 hacia delante, y el resto sin retoque.
- `src/ui/battle/usum/UsumTopScreen.test.tsx`: la sombra del rival mide la mitad del ancho de su silueta, con un mínimo de 52 px, y cubre la huella hasta su punto más bajo; la de un Pokémon que flota queda en el origen.
