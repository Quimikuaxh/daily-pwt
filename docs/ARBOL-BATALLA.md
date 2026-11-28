# Daily Battle Tree (Árbol de Combate de Ultrasol y Ultraluna)

Segundo reto diario, junto al del PWT: un combate al día contra un entrenador especial del Árbol de Combate de USUM (en inglés, Battle Tree), con mecánicas
de Gen 7 (megaevolución y movimientos Z) y la estética de USUM. Las decisiones de producto están en PRD §0, «Daily Battle Tree
(28/11/2026)»; este documento fija las reglas, la arquitectura, los datos y el reparto del trabajo entre Claude y Codex.

## 1. Reglas del reto

En la interfaz (Modos de juego, cabeceras, rankings) el modo se llama **Daily Battle Tree**. En el código y en los datos, `arbol`.

Nombres en español según WikiDex: el lugar es el **Árbol de Combate**, sus jefes son los **Campeones Legendarios** (Rojo y Azul) y Grimsley y Anabel se llaman **Aza** y **Destra**. En el texto que ve el jugador se usan esos nombres; el del modo es la excepción que eligió Jose.

Se aplican las del daily PWT (PRD §4 a §6 con sus cambios de §0) salvo lo que se indica aquí. Ante una duda no resuelta en este
documento, se copia el comportamiento del daily PWT.

| Tema | Regla en el Daily Battle Tree | Igual que el PWT |
|---|---|---|
| Reto | Uno por día natural, numerado desde `ARBOL_LAUNCH_DATE` (#1 = lanzamiento del modo). Misma fecha local, mismo reto para todos | Sí, con numeración propia |
| Semilla | `hash("daily-arbol:v1:" + YYYY-MM-DD)`; independiente de la del PWT | Mismo mecanismo |
| Rivales | Los 14 entrenadores especiales del Árbol: las Leyendas Rojo y Azul y Destra, Acromo, Cintia, Dexio, Aza, Guzmán, Kiawe, Kukui, Lulú, Francine, Sina y Blasco. Bolsa barajada por ciclo (DEC-03): no se repite ninguno hasta que salen los 14 | Mismo mecanismo |
| Equipo del rival | **6 contra 6.** Seis especies distintas de su pool del Árbol y, de cada una, uno de sus sets al azar. A los que no llegan a 6 (Rojo, Cintia, Kiawe, Francine y Blasco) se les añaden las especies fijadas en los datos (§3.2) | El PWT usa equipos fijos por variante; aquí el sorteo sustituye a la variante |
| Primer Pokémon del rival | Sorteado con el PRNG del día | Sí (no hay reglas de «siempre saca primero») |
| Nivel | 50 en los dos bandos | Sí |
| IV | Leyendas (Rojo, Azul) 30 y especiales 25; el jugador, los mismos que el rival del día | Sí: la misma escala que campeones 25 y Rojo 30 |
| EV y naturaleza | El rival, los publicados para cada set del Árbol. El jugador, los de su set: los de Smogon Gen 7 o los de los sets de los entrenadores del Árbol (§3.3). Hay que comprobar que los dos bandos quedan equilibrados: la importación informa del total de EV de cada set y, si algún set rival no llega al tope (508-510), se revisa con Jose antes de usarlo | No: en el PWT los dos bandos van con 0 EV y naturaleza neutra porque sus fuentes no publican EV ni naturaleza; el Árbol sí los publica |
| Habilidad | Si el juego deja dos posibles, una con el PRNG del día | Sí |
| Megaevolución y Z | Una megaevolución y un movimiento Z por combate y bando, si el set lleva megapiedra o cristal Z (reglas del juego) | Nuevo |
| Equipo del jugador | 6 sets del pool del jugador (§3.3) con las reglas RF-12/13 del PWT: solo formas finales, sin especies, formas ni objetos repetidos, ventana de estadísticas base relativa al rival, máximo 2 por tipo, al menos 4 tipos y algún ataque eficaz. Prohibidos: las 39 especies especiales del Árbol (lista de Bulbapedia, «Special Pokémon»). Como máximo **una megapiedra y un cristal Z** por equipo, porque solo se puede usar uno de cada por combate | Mismas reglas; cambia la lista de prohibidos y se añade el tope de megapiedras y cristales |
| Oficial y prácticas | Un oficial al día que queda registrado al empezar; prácticas ilimitadas; rendirse es derrota | Sí, con registro propio |
| IA | La heurística del daily más dos decisiones nuevas (§2.3). La IA del daily PWT no cambia | La misma base |
| Estadísticas, rachas, historial, repeticiones, compartir, rankings, amigos | Los mismos, separados por modo | Sí, por modo |

## 2. Arquitectura

### 2.1 Modo diario

- Añade `DailyMode = 'pwt' | 'arbol'` y haz que el generador, el almacén, la nube y las pantallas lo reciban. El PWT es el valor
  por defecto en todas partes: lo que hoy existe no cambia de comportamiento ni de claves.
- `getDailyChallenge(date, data, mode)`: el del Árbol vive en `src/core/arbol/` (sin importar fuera de `core/`, como exige el test
  de aislamiento) y reutiliza `bag.ts`, `prng.ts` y las reglas de `team.ts` parametrizadas (lista de prohibidos, tope de megapiedras
  y cristales, IV por categoría).
- Los datos del Árbol se cargan en un trozo aparte, solo al entrar en el modo. El daily PWT no descarga nada del Árbol.
- Ruta: `?modo=arbol` (o la que use ya el enrutado de los modos) y una entrada «Daily Battle Tree» en Modos de juego con su miniatura.
- Test de regresión: snapshot propio `src/core/__snapshots__/arbol.reference.json`. El snapshot del PWT y `reto-intacto.test.ts`
  deben seguir en verde sin regenerarse: es la prueba de que el modo nuevo no toca retos publicados.

### 2.2 Motor Gen 7

- `engine.ts`: `BATTLE_FORMAT[7] = 'gen7customgame@@@!teampreview'`; `EngineInit.generation` admite 7.
- Protocolo y traductor: `-mega`, `detailschange` (forma mega), `-zpower`, `-zbroken`, movimientos Z con su nombre propio, terrenos,
  formas de Alola, Disfraz, Banco y el resto de habilidades nuevas. Mensajes en español con el texto de USUM.
- Elección: la acción de movimiento lleva `mega` y `zmove` (`move 1 mega`, `move 1 zmove`). El worker y la reanudación por decisiones
  las guardan como el resto de decisiones.
- Poder Oculto: en Gen 7 ya pega 60, así que `HIDDEN_POWER_60_FROM` no aplica al Árbol.

### 2.3 IA

- Megaevoluciona en cuanto puede, como la IA del juego.
- Usa el movimiento Z cuando es su mejor opción de daño y debilita o deja al rival por debajo de la mitad, o cuando el Z de estado
  es el movimiento que ya iba a elegir.
- Las dos decisiones solo existen con `generation: 7`. La heurística del daily PWT queda intacta (DEC-98: la IA del diario no se
  altera), con un test que lo compruebe.

### 2.4 Estética USUM

- No hay escena 3D. El combate se aproxima con los sprites animados de los modelos 3D (Showdown `ani/` y `ani-back/`) sobre el fondo
  del Árbol de Combate, con la interfaz 2D de USUM: cajas de PS, caja de texto, menú de lucha con los botones de movimiento, botón de
  megaevolución, botón Z, pantalla de Pokémon y de datos.
- Nuevo tema de consola `usum` en `src/ui/console/themes/` (DEC-95): pantalla superior de 400 × 240 e inferior de 320 × 240. El tema
  actual supone pantallas del mismo ancho: hay que admitir anchos distintos por pantalla.
- Animaciones nuevas: megaevolución (esfera y destello) y aura del movimiento Z, con CSS y efectos 2D.
- Intro: la de USUM contra un entrenador del Árbol (sin la pancarta VS del PWT).
- **Antes de programar cada pantalla hace falta su maqueta aprobada** (CLAUDE.md, «Maquetas aprobadas»), en `docs/maquetas/arbol/`:
  combate (menú de lucha, con mega y Z), cambio de Pokémon, datos, Hoy del Árbol, Resultado y miniatura de Modos.

### 2.5 Cuentas, rankings e historial

- Una migración añade `mode text not null default 'pwt'` a las tablas de resultados y combates del día (`day_results`,
  `battle_states`, `day_difficulty`, repeticiones y directo) y la incluye en sus claves y RPC (`p_mode` con valor por defecto
  `'pwt'`). Así las RPC existentes siguen respondiendo igual para el PWT. *Descartado:* tablas propias del Árbol (duplicaría todas
  las RPC y sus permisos; ver «Duplicar es una señal»).
- Rankings, Estado, historial y repeticiones: un selector de modo. Los puntos de cada modo van por separado.
- Almacenamiento local: claves con sufijo de modo para el Árbol; las del PWT no cambian.

## 3. Datos

Todo lo descargado se versiona con su manifiesto (origen, fecha, SHA-256, crédito) y se genera con scripts `gen:arbol-*`. La app no
depende de nada externo en ejecución. Se cruzan al menos dos fuentes por campo y las discrepancias van a un informe, como en
`F2-DATOS.md`.

### 3.1 Fuentes

| Qué | Fuente principal | Contraste |
|---|---|---|
| Rivales especiales y Leyendas, con sus pools (Pokémon, objeto, movimientos, naturaleza, EV) | Bulbapedia vía Internet Archive: `Battle_Tree` (Leyendas) y `List_of_Battle_Tree_Trainers` (especiales) | Serebii, datos extraídos de la ROM (pkNX u otro volcado público) o WikiDex |
| Pool genérico del Árbol (pool del jugador) | Bulbapedia, `List_of_Battle_Tree_Pokémon` | La misma segunda fuente |
| Sets de Smogon Gen 7 en individuales | `data.pkmn.cc/sets` (gen7*), como `gen:smogon` | — |
| Nombres y descripciones en español | CSV de PokeAPI (commit fijado), como `gen:names` | WikiDex |
| Sprites de Pokémon | Showdown `sprites/ani/` y `sprites/ani-back/` (también megas y formas de Alola) | — |
| Sprites de entrenador | Showdown `sprites/trainers/*-gen7.png` cuando existe (Rojo, Azul, Cintia, Aza (`grimsley-gen7`) confirmados; Sina, Guzmán, Francine, Blasco no tienen `-gen7`) y, si no, otra fuente con el modelo de USUM | — |
| Interfaz de USUM y fondo del Árbol | The Spriters Resource (3DS, USUM) vía Internet Archive o descarga manual con el navegador (da 403 a los scripts) | Capturas reales para comparar |
| Música | El tema de combate propio de cada rival (Jose, 28/11/2026): su versión de USUM si la tiene y, si no, la de su juego de origen. Banda sonora en Internet Archive o `yt-dlp`. Codex propone la tabla rival → pista y Jose la aprueba antes de descargar. *Descartado:* el tema del Árbol para todos | — |
| Efectos y gritos | The Sounds Resource (3DS, USUM) y gritos de Showdown | — |

Pools contados en Bulbapedia el 28/11/2026 (especies distintas): Aza 9, Azul 9, Kukui 8, Dexio 7, Guzmán 7, Lulú 7, Sina 7,
Acromo 7 (Porygon2 y Porygon-Z cuentan como dos), Destra 6, Rojo 5, Cintia 5, Kiawe 5, Francine 5, Blasco 4. Si un entrenador tiene sets distintos en SM y en USUM, vale el
de USUM. Las Leyendas tienen pool de individuales normal (combate 20) y superior (combate 50): se usan los dos.

### 3.2 Especies añadidas a los rivales que no llegan a seis

Aprobadas por Jose el 28/11/2026. Cada una lleva la marca `source: 'completion'` y el motivo. El set se toma, por este orden, del
pool de otro entrenador especial del Árbol que tenga esa especie, del pool genérico del Árbol o de Smogon Gen 7; la importación
deja constancia del origen elegido.

| Rival | Añadidas | Motivo |
|---|---|---|
| Rojo | Pikachu | Su Pokémon emblema; en todos sus equipos |
| Cintia | Roserade | En su equipo de Platino y del PWT |
| Blasco | Roserade y Azumarill | Roserade, de sus dos combates de ROZA; Azumarill, de su revancha del Área Combate de ROZA. Su as en ROZA es Mega-Gallade, que ya está en su pool del Árbol |
| Kiawe | Turtonator | Ningún juego le da un sexto Pokémon de combate (su Charizard es la montura); Turtonator es su compañero en el anime. Hay un set en el pool de Dexio |
| Francine | Golisopod | Ningún juego le da otro salvo Golbat, la preevolución de su Crobat; Golisopod es el as del Team Skull. Hay un set en el pool de Guzmán |

*Descartados:* Gardevoir para Blasco (era su as en RZE, no en ROZA), Delcatty y Talonflame para Blasco, Charizard para Kiawe, y Golbat
y Muk de Alola para Francine.

### 3.3 Ficheros

- `data/arbol/raw/`: capturas HTML usadas y el informe de cruce.
- `data/arbol/trainers.json`: los 14 rivales (id, nombre en español, clase, categoría `legend | special`, sprite, pista) y su pool de
  sets en el esquema `PokemonSet` de PRD §8.2, con naturaleza y EV, más `game` (`sm | usum`), `pool` (`normal | super`) y `source`.
- `data/arbol/player-sets.json`: pool del jugador con naturaleza y EV, como el del PWT: los sets de Smogon Gen 7 en individuales
  más los de los entrenadores del Árbol (los genéricos y los de los especiales), con las mismas etiquetas de sinergia
  (`scripts/lib/set-synergy.mjs`). Un informe da el total de EV de cada set de los dos bandos (§1, «EV y naturaleza»).
- `src/generated/arbol/`: dex Gen 7, nombres, descripciones (movimientos Z, megapiedras y cristales Z incluidos), cajas de sprite,
  índice de iconos y de audio.
- `public/sprites/gen7/`, `public/sprites/trainers/arbol/`, `public/ui/usum/`, `public/audio/usum/`.
- `npm run validate:data` valida también los datos del Árbol: 14 rivales con al menos 6 especies tras completar, sets legales en
  Gen 7, nombres en español para todo lo que sale en pantalla y que cada sprite y pista referenciados existan.

### 3.4 Peso

Los GIF de `ani/` pesan unos 25 KB (más que los de Gen 5). Se descargan solo las especies del pool del jugador, las de los rivales y
sus megas, en frente y espalda. Antes de versionar, el script informa del total; si pasa de 40 MB, se decide con Jose (recortar el pool
o reducir los GIF). La app descarga solo los sprites y la pista del combate en curso.

### 3.5 Textos y dex Gen 7 (X3)

Ejecuta `npm run gen:arbol-names -- --offline` para generar `src/generated/arbol/names-es.json`, `descriptions-es.json`,
`dex-gen7.json` y su manifiesto. Añade `--check` para comprobar los cuatro ficheros byte a byte sin escribir. El comando lee los
CSV comprimidos de `data/arbol/raw/pokeapi/`; verifica el SHA-256 de cada fichero comprimido y del CSV antes de procesarlo.
El manifiesto de fuentes fija el commit de PokeAPI, las URL, la fecha de importación, el crédito y la licencia. No usa red ni
`scripts/.cache`, por lo que también se puede comprobar desde un clon limpio.

Usa las descripciones de USUM (grupo 18) y, solo cuando falta una entrada, las de SM (17). No uses las descripciones de X/Y
para Gen 7 ni textos de generaciones posteriores: los efectos de movimientos y habilidades pueden cambiar. Mantén los valores
por defecto de los generadores del PWT; X3 los parametriza y escribe únicamente en la carpeta del Árbol.

Adapta los identificadores de PokeAPI de los Z físicos (`--physical`) y de los cristales equipados (`--held`) al identificador
único de @pkmn. Conserva sus ids numéricos para enlazar nombres y descripciones; no los confundas con los Z especiales ni con
los cristales de bolsa. El nombre `pretty-wing` de PokeAPI corresponde a `prettyfeather` de @pkmn. Las formas, incluidas Alola
y las megas, usan el nombre español de la especie base, como en el PWT. Los overrides de nombres del proyecto siguen mandando.
El generador falla si falta cualquier nombre o descripción de Gen 7 (movimientos Z, megapiedras y cristales incluidos).

El origen textual de esta entrega es PokeAPI. El contraste independiente con WikiDex de §3.1 queda pendiente; la cobertura
y los hashes verifican integridad y reproducción, no la coincidencia con una segunda fuente.

Para actualizar las fuentes, conserva el commit común de `build-names-es.mjs`, reemplaza los CSV comprimidos y sus hashes en
el manifiesto, y regenera los cuatro ficheros. Ejecuta las pruebas de regeneración del PWT y del Árbol para comprobar que no
cambian datos de otro modo.

## 4. Reparto entre Claude y Codex

Claude coordina, define los contratos e integra. Codex hace los datos y los assets en su propio worktree, para que nunca haya dos
escritores en el mismo checkout. Cada uno revisa lo del otro antes de integrarlo. Ninguno de los dos hace commits, pushes ni
despliegues sin que Jose lo confirme.

- Rama de integración: `feature/arbol-batalla` (Claude, en `daily-pwt/`).
- Rama de datos: `feature/arbol-batalla-datos`, desde la de integración, en un worktree aparte (`../daily-pwt-arbol-datos`) para
  Codex. Claude la integra tras revisarla.

### 4.1 Entregas

| Id | Quién | Entrega | Depende de |
|---|---|---|---|
| C0 | Claude | Contratos: tipos de `src/core/arbol/types.ts`, esquema de los JSON de §3.3 y comprobaciones vacías en `validate:data` | Este documento |
| X1 | Codex | Rivales: capturas, cruce de fuentes, `trainers.json` con los 14 pools y las especies añadidas de §3.2, informe de discrepancias y de EV | C0 |
| X2 | Codex | Pool del jugador: Smogon Gen 7 y genéricos del Árbol, con las etiquetas de sinergia | C0 |
| X3 | Codex | Nombres y descripciones en español de Gen 7 | C0 |
| X4 | Codex | Sprites de Pokémon (con megas, sin parpadeos, cajas visibles), iconos, sprites de entrenador, interfaz de USUM y fondo del Árbol | C0 |
| X5 | Codex | Tabla de temas por rival (la aprueba Jose), música con puntos de bucle, efectos y gritos | C0 |
| K1 | Claude | Motor Gen 7: formato, protocolo, traductor, elección de mega y Z en el worker y la reanudación | C0 |
| K2 | Claude | Generador del reto del Árbol y snapshot | X1, X2, X3 |
| K3 | Claude | IA de mega y Z | K1 |
| M1 | Claude | Maquetas de §2.4 con los assets reales, para que Jose las apruebe | X4 |
| K4 | Claude | Tema de consola `usum` y pantalla de combate | M1 aprobada, K1 |
| K5 | Claude | Hoy, Resultado, Modos y Estadísticas por modo | K2, M1 aprobada |
| K6 | Claude | Migración `mode`, RPC, rankings, historial y repeticiones por modo | K5 |
| K7 | Claude | E2E del modo, documentación (README, PRD, ARQUITECTURA) y cierre | Todo lo anterior |
| R | Codex | Revisión independiente de K1, K3 y K6 (modo lectura) | Cada entrega |

X1 a X5 y K1 van en paralelo. Cada entrega de Codex es un encargo corto (skill `cooperacion`) con objetivo, rutas, criterios de
aceptación y los `CLAUDE.md`/`AGENTS.md` del repo; las largas se parten en entregas más pequeñas.

### 4.2 Criterios de aceptación comunes a las entregas de Codex

- Scripts reproducibles (`gen:arbol-*`) que, con la caché, regeneran byte a byte lo versionado (`--check`).
- Manifiesto con origen, fecha, SHA-256 y crédito de cada fichero descargado; cachés en `.gitignore`.
- `npm run validate:data`, `npx vitest run`, `npx tsc -b` y `npm run lint` en verde.
- Nada del PWT cambia: `git diff` sin cambios en `data/`, `public/` ni `src/generated/` fuera de las rutas del Árbol.

## 5. Orden

1. Jose aprueba este diseño (§7 y §3.2 ya resueltas el 28/11/2026).
2. C0.
3. X1 a X5 (Codex) y K1 (Claude) en paralelo; Claude revisa cada X al llegar y Codex revisa K1.
4. K2 y K3.
5. M1 y aprobación de las maquetas.
6. K4 y K5.
7. K6 (la migración se aplica en producción solo con el visto bueno de Jose, antes de publicar el modo para cuentas).
8. K7 y cierre completo (CLAUDE.md, «Cierre de cualquier cambio»).

`ARBOL_LAUNCH_DATE` se fija al desplegar: el día siguiente al despliegue, como las fechas de `launch.ts`.

## 6. Riesgos

- **Datos de una sola fuente.** Si no aparece una segunda fuente fiable de los pools, se usa Bulbapedia sola y se marca en el informe.
- **Interfaz de USUM tras Cloudflare.** Como con el ZIP de efectos del PWT: Jose la descarga a mano y el script la extrae de la caché.
- **Peso del repositorio** (§3.4).
- **Sprites de entrenador sin versión de Gen 7** para Sina, Guzmán, Francine y Blasco: buscar otra fuente con su modelo de USUM antes
  de dibujar nada.
- **Sin escena 3D**: la fidelidad se limita a la interfaz 2D, los sprites animados y el fondo. Comparar siempre con capturas reales.

## 7. Preguntas resueltas (Jose, 28/11/2026)

1. **IV:** como en el PWT: Leyendas 30, especiales 25 y el jugador igual que el rival.
2. **EV y naturaleza:** los publicados para el rival; los del set para el jugador (Smogon Gen 7 o los entrenadores del Árbol), revisando
   que queden equilibrados con los del rival.
3. **Especies añadidas:** tabla de §3.2.
4. **Música:** el tema propio de cada personaje.
5. **Nombre:** «Daily Battle Tree».
