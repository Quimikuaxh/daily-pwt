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
| Rivales | Los 23 entrenadores del Árbol: las Leyendas Rojo y Azul y Destra, Acromo, Cintia, Dexio, Aza, Guzmán, Kiawe, Kukui, Lulú, Francine, Sina, Blasco, Giovanni, Chris, Lylia, Magno, Aquiles, Helio, Ghechis, Lysson y Máximo. Los nueve últimos, desde el segundo ciclo (DEC-131, DEC-137). Sina no combate desde el 31/12/2026 (DEC-135). Bolsa barajada por ciclo (DEC-03): no se repite ninguno hasta que salen todos | Mismo mecanismo |
| Equipo del rival | **6 contra 6.** Seis especies distintas de su pool del Árbol y, de cada una, uno de sus sets al azar. A los que no llegan a 6 (Rojo, Cintia, Kiawe, Francine y Blasco) se les añaden las especies fijadas en los datos (§3.2) | El PWT usa equipos fijos por variante; aquí el sorteo sustituye a la variante |
| Primer Pokémon del rival | Sorteado con el PRNG del día | Sí (no hay reglas de «siempre saca primero») |
| Nivel | 50 en los dos bandos | Sí |
| IV | Leyendas (Rojo, Azul) 30 y especiales 25; el jugador, los mismos que el rival del día | Sí: la misma escala que campeones 25 y Rojo 30 |
| EV y naturaleza | Desde `ARBOL_UNTRAINED_FROM`, los dos bandos sin EV y con naturaleza Seria, como el PWT (DEC-133). Hasta entonces: el rival, los publicados para cada set del Árbol. El jugador, los de su set: los de Smogon Gen 7 o los de los sets de los entrenadores del Árbol (§3.3). Hay que comprobar que los dos bandos quedan equilibrados: la importación informa del total de EV de cada set y, si algún set rival no llega al tope (504 = 252 + 252; los de 170 × 3 suman 510), se revisa con Jose antes de usarlo | No: en el PWT los dos bandos van con 0 EV y naturaleza neutra porque sus fuentes no publican EV ni naturaleza; el Árbol sí los publica |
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
- **Rotación con el PWT (Jose, 30/11/2026):** la idea final no es un modo aparte, sino que el daily **alterne** entre el PWT y el Árbol: unos
  días toca un reto y otros el otro. El Árbol **no se activa para el público** hasta la fecha que fije Jose (constante de fecha, como
  `POOL_RULES_FROM`); hasta entonces los días siguen siendo todos del PWT y nada cambia para los jugadores. El patrón se concreta a continuación. La rotación no puede alterar retos ya publicados: el snapshot del PWT sigue en verde.
  **Patrón decidido (Jose, 02/12/2026):** semanas alternas en bloques de 7 días. Empieza el **miércoles 16/12/2026**, el día siguiente
  al final del primer ciclo de la bolsa del PWT (53 entrenadores desde el 24/10: retos #1–#53, último el 15/12). Del 16 al 22/12 toca
  Árbol, del 23 al 29/12 PWT, y así de miércoles a martes. Motivo: no cortar el ciclo del PWT a medias. El patrón puede cambiar más
  adelante, así que vive en una sola función con la fecha de inicio y la duración del bloque como constantes.
  **Sorteo diario (Jose, 16/12/2026, sustituye a las semanas alternas desde el 17/12/2026):** cada día sale PWT o Árbol al 50 %, con la
  semilla de su fecha (`modo-daily:<fecha>`), y nunca más de 3 días seguidos del mismo modo (contando los de antes del 17/12). El modo de
  cada día no se anuncia antes. `DAILY_RANDOM_FROM` y `DAILY_MODE_MAX_STREAK` en `launch.ts`; hasta el 16/12, los bloques de 7 días. El
  calendario SQL (`pwt.daily_mode_for`, migración `20261216000000_pwt_daily_random.sql`) lleva el resultado de `dailyModeFor` ya calculado
  hasta el 16/12/2046 y un test lo compara día a día. *Descartado:* 50 % puro (rachas largas de un modo), 3-4 días de cada uno por semana,
  avisar en Hoy del modo de mañana, y reimplementar el generador en SQL.
  - La bolsa de cada modo avanza solo con sus días: el PWT sigue donde lo dejó y no se salta entrenadores; el Árbol igual con los 14
    suyos. *Descartado:* contar todos los días del calendario (cada ciclo perdería los entrenadores que caen en semanas del otro modo).
  - Un solo número de reto para el daily (#N global por fecha: el 16/12 es el #54, sea del modo que sea).
  - Estadísticas acumuladas juntas (racha, media, rankings globales): es un solo daily; el historial indica el modo de cada día. El
    ranking de cada día ya es el del reto de ese día. *Descartado:* separar acumulados por modo (dos dailies en la práctica).
  - Hasta el 16/12 nada de esto se aplica al daily: el Árbol sigue como modo aparte solo para betatesters (Jose, 02/12/2026). En esa beta,
    los betatesters ven la rotación de entrenadores del Árbol desde el 30/11 para poder probar varios rivales; desde el 16/12, el Árbol
    entra en el calendario del daily para todos y la entrada de beta deja de hacer falta.
- **Beta por cuenta (Jose, 30/11/2026):** muestra «Daily Battle Tree (beta)» en Modos y acepta `?modo=arbol` solo para cuentas
  registradas con el modo `arbol` concedido en `pwt.pwt_beta_access`. Sin sesión, nube o concesión, y ante un error de consulta,
  oculta la entrada y presenta Hoy del PWT. Lee los modos con una consulta al abrir la cuenta, en el bloque diferido de nube,
  sin esperar a ella para usar Hoy. Las concesiones no se guardan en el navegador; concede o retira por SQL administrativo
  (README, «Daily Battle Tree (beta)»). Recarga la página para recoger cambios de concesión.
  El motivo es limitar la visibilidad a las cuentas elegidas por Jose y permitir retirar el acceso individualmente.
  Descarta un enlace con código guardado en el navegador: se puede compartir y no permite retirar el acceso a una persona.
  El bloque diferido del modo sigue siendo descargable: esta lista controla la visibilidad, no protege el código como secreto.
  En desarrollo o builds con `VITE_TEST_HOOKS=1`, abre la beta para maquetas y e2e; `?betaAccess=denied` simula ausencia de acceso.
  La entrada y su miniatura son exclusivas del betatesting; no son la forma final de acceso.
- **Mismas funciones que el PWT (Jose, 11/12/2026, DEC-128):** el Árbol usa el Hoy, el combate y el Resultado del PWT con su kit (`arbolKit.tsx`); solo cambia la presentación. Lo que se añada al daily vale para los dos modos.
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
- **Recursos de la interfaz y del fondo (Jose, 29/11/2026):** la interfaz de combate de USUM (cajas de PS, botones de movimiento,
  botones de megaevolución y Z, cambio de Pokémon, caja de texto) sale de la ROM de Ultraluna con `npm run gen:usum-ui` (DEC-112): no
  está publicada en The Spriters Resource ni en Bulbagarden Archives. Las piezas que use la interfaz se eligen con las maquetas. El fondo es un **render del modelo 3D** del escenario de combate del Árbol, sacado también de la ROM (The Models Resource no lo
  tiene) y renderizado con three.js con el encuadre de combate de referencia (DEC-113; cámara nativa no localizada): `t1` para los combates normales y `t2`, la arena de los
  Campeones Legendarios, para Rojo y Azul. *Descartados:* redibujar
  la interfaz con CSS (menos fiel) y un fotograma de vídeo como fondo (menos fiel que el render).
- **Antes de programar cada pantalla hace falta su maqueta aprobada** (CLAUDE.md, «Maquetas aprobadas»), en `docs/maquetas/arbol/`:
  combate (menú de lucha, con mega y Z), cambio de Pokémon, datos, Hoy del Árbol, Resultado y miniatura de Modos.

### Cámara de t2 (03/12/2026, DEC-113)

Usa en `data/arbol/field-render.json` la cámara de `t1` trasladada entre los centros del suelo de combate:
`C2 = C1 + A2 − A1`, `T2 = T1 + A2 − A1`, `FOV2 = FOV1`. Conserva también el desplazamiento del objetivo
respecto al suelo: apuntar directamente al centro cambiaría el encuadre que usa `arbolSpritePlacement.ts`.

**Fuente y límite de la búsqueda.** En la ROM local de Ultraluna, `a/0/8/1` contiene las arenas G de `t1/t2`
en las entradas 66/67, las piezas próximas N en 127/128 y las lejanas F en 149/150. `usum_field.py` extrae esas
capas sin transformarlas; `field_proposal.py` solo compone una hoja comparativa, no calcula cámaras.
Los BG 66/67 tienen 30 partes: la 0 es GFModelPack (modelo, texturas y shaders); las 1–4 y 14–16 son GFMotion v6
con secciones 0/3/5/6 y nombres de materiales de fuego, lluvia y nieve o sus mallas; las restantes están vacías.
No se ha localizado posición/objetivo/FOV por escenario en esas piezas. Las entradas 166/167 contienen `GFBENV`
y movimientos de entorno/luces. Esto no demuestra una cámara común en el ejecutable: la selección de cámara
del motor y otros archivos de la ROM quedan sin decodificar. Trata estos valores como **cálculo relativo**, no como cámara extraída.

**Medidas en unidades del modelo, sin N/F ni vegetación.** En el material `btl_G_b_<variante>_grd03`, selecciona
los vértices del plano `y = −0,5` (tolerancia 0,001) y su anillo interior de radio ≈521,126 (tolerancia 0,01).
En ambas variantes hay 21 posiciones X/Z distintas en esa circunferencia. Ajustar un círculo por mínimos cuadrados
da los mismos resultados; redondea su centro a `[0, -0.5, 0]` al trasladar la cámara, sin incorporar ruido del exportador.

| Medida | t1 | t2 |
|---|---:|---:|
| Centro X/Z ajustado | (−0,001361; 0,000362) | (−0,001361; 0,000362) |
| Cota del suelo de apoyo | −0,5 ±0,001 | −0,5 |
| Radio interior ajustado | 521,126125 | 521,126125 |
| Radio de otra circunferencia del mismo suelo | 834,999888 | 834,999888 |
| Plano exterior distinto del apoyo | 29,5 | −90,5 |

Como `A1 = A2`, la traslación daría `t2.camera = [0,330,1450]`, pero el render mostró que **en `t2` hay un pebetero
justo en ese eje**, en primer plano y tapando el centro (en `t1` no lo hay). Validado por el coordinador (03/12/2026):
**`t2.camera = [0,330,1000]`**, mismo `target = [0,150,−600]` y **`fov = 42,69°`**, calculado para que el suelo a la distancia
del objetivo salga al mismo tamaño que en `t1`: `tan(fov2/2)·d2 = tan(fov1/2)·d1`, con `d1 ≈ 2057,9` y `d2 ≈ 1610,1`. Así el
círculo de runas queda donde lo espera `arbolSpritePlacement.ts`. Se probaron giros de 30°, 45° y 60° alrededor de la arena: tapaban
con estandartes o con otros pebeteros.
**Descartados:** conservar `[0,450,2600]` / `[0,200,−400]` / 38° (aleja el encuadre y cambia la perspectiva
de apoyo respecto a `t1`); usar el mínimo Y o la caja completa del escenario (incluye troncos, cielo y planos exteriores,
no el círculo donde pisan los Pokémon); dirigir el objetivo al propio centro del círculo (pierde el encuadre de referencia).

**Regresión y validación.** `scripts/rom-n3ds.test.ts` fija los desplazamientos relativos y el FOV sin necesitar ROM;
con la ROM local, el test de extracción comprueba el centro/cota del anillo en ambos glTF mediante tres puntos separados.
El coordinador debe ejecutar las suites y regenerar las capas con `npm run gen:usum-field -- RUTA_ROM` si faltan N/F
(esta copia de la caché solo tiene las G). Después, ejecutar `npm run gen:arbol-field -- t1 t2`, comparar `t2` con la
referencia `t1` y comprobar Rojo/Azul con sprites en móvil y escritorio, incluida la intro. Revisar con
`web-design-guidelines` y `armonia-visual`. Publicar solo tras esa comprobación el PNG de `t2` y su huella mediante
el flujo de assets; la configuración por sí sola no cambia `public/ui/usum/escenario/t2.png`.

### K4: presentación USUM (30/11–01/12/2026; pendiente de validación)

- `src/ui/console/themes/usum.ts` declara las pantallas 400 × 240 y 320 × 240. `ConsoleStage` admite tamaños individuales y centra la inferior; los temas sin tamaños individuales conservan su comportamiento. El combate aplica estas dimensiones solo en Gen 7, con escala inferior a uno en móvil (DEC-116). Separa las pantallas con 4 px y reserva un lienzo de 484 px de alto. En disposición vertical, amplía la táctil uniformemente ×1,25 para ocupar los 400 px del campo y reserva 544 px de alto, también al abrir Cambio o Datos; el formato de cada pantalla conserva su proporción.
- `src/ui/battle/usum/UsumTopScreen.tsx` pinta escenario, entrenador, sprites X4a con `battleSpriteFit`, forma mega y sustituto, HUD de PS/nivel/género/estado y mensajes con las tres fuentes publicadas de la ROM. Los PS siguen la velocidad del motor; los efectos de movimientos usan el campo 400 × 240. El menú de elección deja visible el HUD propio. Los anuncios largos conservan todo su texto, con ajuste de anchura cuando supera dos líneas.
- Cambia las futuras URL de sprites 3D del campo en `arbolBattleSprite`, sin dispersar la resolución por los componentes. Rojo/Azul usan `t2`; los demás, `t1`. **Pendiente de producto:** asignación de `tw`; no hay un campo de escenario ni una asignación de rival en el contrato de datos.
- `ArbolScreen` carga e inyecta el HUD y los menús para que reanudar no oculte el campo al cargar un componente diferido. Las tablas de glifos quedan fuera de las importaciones estáticas del combate compartido y de Hoy del PWT. `BattleScreen` mantiene respaldos diferidos para el acceso Gen 7 directo.
- `UsumTouchScreen` usa el atlas rotulado del menú aprobado y las piezas de movimiento teñidas por tipo. Mega y Z se seleccionan dentro del menú; conserva la exclusión mutua, los slots y las restricciones del request. La información de cada movimiento abre una ventana; los botones son nativos y admiten ratón y teclado. `UsumIcon` resuelve la hoja y el índice Gen 7, incluidos los iconos que no existen en el PWT.
- `UsumPartyScreen` ocupa la pantalla inferior y deja el campo visible. Ofrece cambio, Datos, selector de los seis miembros, consulta del rival y ventanas de habilidad/objeto/movimiento con las descripciones del proveedor del Árbol. Bloquea el cambio de activos, debilitados y atrapados y la cancelación del cambio forzado. Datos permite volver a la selección incluso durante un cambio forzado. No inventes experiencia: el Árbol no la concede.
- `UsumFieldPanel` muestra el lado elegido, PS, tipos, siete niveles de características y efectos/turnos de la vista presentada. Los efectos que exceden el hueco siguen disponibles mediante desplazamiento; la ventana de información conserva el foco y vuelve al control de origen al cerrarse.
- `UsumSidePanel` usa paneles de 380 px, títulos con glifos de la ROM, Poké Balls USUM, estadísticas, tipos, iconos de categoría del PWT y detalles compartidos. El escalado del Árbol reserva ese ancho antes de mostrar los dos paneles; muéstralos cuando quede al menos el ancho nativo de 400 px para la consola (1216 px de contenedor). Así 1280 × 800 usa la barra de escritorio compartida con el PWT. Mantén las Balls del encabezado en una fila flex; las imágenes globales son bloques. No cambies el ancho de los paneles del PWT.
- `UsumIntro` y `USUM_INTRO_DURATIONS` presentan silueta, rayos, cierre del iris con franja/anillo de Poké Ball, pausa negra y apertura sobre el entrenador. Las fases siguen bajo control del motor (avance, salto y velocidad); Gen 3/5 conserva su guion. Los lanzamientos de la intro usan los tiempos de sonido existentes. `classEs` se conserva en el adaptador del Árbol para las frases de presentación; no conviertas su clase en «Líder» al pintar el texto.
- El botón mega usa `Battle_Megashinka_g.png` (ROM `a/0/6/7`, entrada 8), con gráfico y rótulo español, publicado como `interfaz/megaevolucion.png` por `gen:usum-assets`. `Battle_MegaButton_01.png` es una máscara blanca, no el botón rotulado. Usa las mismas dimensiones que Poder Z; si el request ofrece ambos, cada gráfico cabe en una zona separada de 100 px de alto.
- Coloca OFICIAL/PRÁCTICA arriba a la izquierda en USUM para dejar libre el HUD rival. Mantén toda la tinta de los glifos dentro del campo: el nombre rival partía de y=−4 y los PS propios en y=229 llegaban al borde de 240 px, incluida la sombra.
- **Límites:** `tw` está identificado como modelo `btl_G_b_tw`, entrada 51 de `a/0/8/1`; ni el extractor ni `data/arbol/trainers.json` contienen una correspondencia entre esa entrada y un rival. No asignes `tw` por parecido visual ni por su nombre; verifica la selección de escenario en los scripts de combate de la ROM antes de cambiarla. Los renders 3D y la validación visual final siguen pendientes. Las pruebas en `src/ui/battle/usum/UsumMenus.test.tsx` cubren controles, cambios forzados, consultas, descripciones, estado e intro; el coordinador debe ejecutarlas junto a `BattleScreen.usum.test.tsx` y `UsumTopScreen.test.tsx`.
- **Verificación del coordinador antes de integrar:** capturas móvil/escritorio comparadas con `docs/maquetas/arbol/combate.png`, revisión `web-design-guidelines` y `armonia-visual`, suite completa y E2E (incluido E2E-21). Esta entrega no abre Chromium, usa servicios externos ni modifica las maquetas.

### 2.5 Cuentas, rankings e historial

- La migración `20261202000000_pwt_daily_rotation.sql` añade `mode` por fecha a resultados, estados, dificultad, repeticiones y directo. Conserva las claves y RPC del único daily; los triggers asignan el modo del calendario, sin aceptar puntos de la beta.
- Rankings, rachas, medias y estadísticas son comunes; el historial indica PWT o Árbol.
- **Dibujos del historial (Jose, 14/12/2026; maqueta `docs/maquetas/arbol/historial-*.png`, opción A):** los rivales del Árbol no tienen sprite de mapa, así que su fila lleva el busto de la ilustración del VS (`ui/usum/vs/<id>.png`, a la mitad, en el hueco de 64 px del PWT) y el equipo con los iconos de Gen 7 de la hoja USUM; el nombre sale de los datos del Árbol. Lo da el kit (`historyArt`, `src/ui/arbol/arbolHistoryArt.ts`, con el encuadre de cada busto en `BUST`); `App` lo trae al abrir un historial con días del Árbol y la lista se vuelve a pintar al llegar. *Descartado:* la ilustración entera en pequeño (opción B: en móvil no se distingue al rival). Antes, esos días salían sin dibujos y con el id del rival (`lulu`) salvo Rojo, Azul y Cintia.
- Usa las claves comunes para el daily público. Mantén `daily-pwt:v1:arbol` exclusivamente para la beta anterior al 16/12; no importes sus resultados.
- Desde el 16/12, Hoy elige el modo del calendario para todos. Oculta la entrada beta; `?modo=arbol` deja de forzar el modo y muestra el daily de la fecha.
- **Beta K5a (30/11/2026):** `src/ui/arbol/ArbolScreen.tsx` carga el reto y los índices Gen 7 en diferido al entrar, sin precargarlos desde Modos. Reutiliza `LocalStorageStore` con `daily-pwt:v1:arbol` para el oficial y su historial; conserva decisiones mega/Z, checkpoints, reanudación, invalidación y cierre a medianoche de Madrid. No recibe la cuenta ni envía resultados o repeticiones a las RPC del PWT. Motivo: K6 debe añadir primero `mode` a la nube. Hoy y Resultado siguen las maquetas aprobadas; el combate reutiliza `BattleScreen` con `generation: 7`, sprites Gen 7 y música del rival registrada desde el índice del Árbol. El menú USUM de K4 integra los selectores mega/Z. Los textos de detalle en combate usan el proveedor de descripciones del Árbol; fuera de él se conserva la tabla del PWT.

## Entrenadores especiales (DEC-131)

Desde el segundo ciclo (día 14 del modo, 20/01/2027) entran Giovanni, Chris, Lylia, Magno, Aquiles, Helio, Ghechis, Lysson y Máximo, todos con IV 25. El porqué y las alternativas descartadas, en ARQUITECTURA (DEC-131 y DEC-137).

- **Sets:** Giovanni, Chris y Lylia parten de los suyos del Árbol; Máximo, de los del PWT (`data/trainers.json`); el resto son propuestas aprobadas, en `data/arbol/raw/specials/` (fuentes y límites en su `README.md`). Para cambiar uno, edita el texto y lanza `npm run gen:arbol -- --offline`.
- **Legendario:** va en todos los equipos de su jefe y cierra el equipo (DEC-132). Helio y Lysson alternan entre dos.
- **Clases** (`a/0/3/6`, fichero 111): Giovanni «Entrenador» (190), Lylia «Entrenadora» (189), Magno «Equipo Magma» (200), Aquiles «Equipo Aqua» (198), Helio «Equipo Galaxia» (199), Ghechis «Equipo Plasma» (201) y Lysson «Team Flare» (202). Máximo, «Campeón». Chris es «Capitán» por decisión de producto, como Kiawe; la ROM usa «Entrenador».
- **Recursos:** modelos 3D de la ROM (`ARBOL-MODELOS.md`); ilustraciones del VS de WikiDex, como las demás (`VS` en `scripts/rom/usum_assets.py`), salvo Magno, Aquiles y Máximo, hechas con su modelo de ROZA (`roza_vs.py`); música del Team Rainbow Rocket para los seis jefes (Magno y Aquiles comparten pista) la de entrenador para Chris y Lylia, y la de campeón de ROZA para Máximo.

### Pokémon insignia (DEC-132)

Destra, Alakazam · Acromo, Klinklang · Cintia, Garchomp · Dexio, Espeon · Aza, Bisharp · Guzmán, Golisopod · Kiawe, Marowak de Alola · Kukui, Incineroar · Lulú, Tsareena · Francine, Salazzle · Sina, Glaceon · Blasco, Gallade · Chris, Togedemaru · Lylia, Clefable. Los jefes, su legendario; Rojo y Azul, ninguno. Lista (`signatures`) aprobada por Jose el 17/12/2026.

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
de USUM. Las Leyendas tienen pool de individuales normal (combate 20) y superior (combate 50). Los datos conservan los dos, fieles al juego,
pero el sorteo **solo usa el superior** y las completaciones (`pickRivalSets` descarta `poolTier: "normal"`; Jose, 03/12/2026): los sets
del combate 20 son de tanteo (p. ej. Pidgeot con Aerostal Z, Espejo, Ataque Arena y Doble Equipo) y desentonan en un reto diario. Se
descartó mezclar ambos pools. Como el Árbol público aún no se había publicado, se regeneró `arbol.reference.json`.

### 3.2 Especies añadidas a los rivales que no llegan a seis

Aprobadas por Jose el 28/11/2026. Cada una lleva la marca `source: 'completion'` y el motivo. El set se toma, por este orden, del
pool de otro entrenador especial del Árbol que tenga esa especie, del pool genérico del Árbol, de Smogon Gen 7 o, si no hay en ninguno, del
set del propio rival en el PWT (`PWT_COMPLETIONS` de `scripts/import-arbol.mjs`); la importación
deja constancia del origen elegido.

| Rival | Añadidas | Motivo |
|---|---|---|
| Rojo | Pikachu | Su Pokémon emblema; en todos sus equipos. No hay Pikachu en el Árbol ni en Smogon Gen 7: su set del Torneo Campeones del PWT (Bola Luminosa, Placaje Eléctrico, Cola Férrea, Demolición, Sorpresa) con naturaleza Alegre y 252 EV en Ataque y Velocidad, supuestos (Jose, 29/11/2026; descartado: su set de HGSS) |
| Cintia | Roserade | En su equipo de Platino y del PWT |
| Blasco | Roserade y Azumarill | Roserade, de sus dos combates de ROZA; Azumarill, de su revancha del Área Combate de ROZA. Su as en ROZA es Mega-Gallade, que ya está en su pool del Árbol |
| Kiawe | Turtonator | Ningún juego le da un sexto Pokémon de combate (su Charizard es la montura); Turtonator es su compañero en el anime. Hay un set en el pool de Dexio |
| Francine | Golisopod | Ningún juego le da otro salvo Golbat, la preevolución de su Crobat; Golisopod es el as del Team Skull. Hay un set en el pool de Guzmán |

*Descartados:* Gardevoir para Blasco (era su as en RZE, no en ROZA), Delcatty y Talonflame para Blasco, Charizard para Kiawe, y Golbat
y Muk de Alola para Francine.

### 3.3 Ficheros

- `data/arbol/raw/`: capturas HTML usadas y el informe de cruce.
- `data/arbol/trainers.json`: los 22 rivales (id, nombre en español, clase, categoría `legend | special`, sprite, pista) y su pool de
  sets en el esquema `PokemonSet` de PRD §8.2, con naturaleza y EV, más `game` (`sm | usum`), `pool` (`normal | super`) y `source`.
- `data/arbol/player-sets.json`: pool del jugador con naturaleza y EV, como el del PWT: los sets de Smogon Gen 7 en individuales
  más los de los entrenadores del Árbol (los genéricos y los de los especiales), con las mismas etiquetas de sinergia
  (`scripts/lib/set-synergy.mjs`). Un informe da el total de EV de cada set de los dos bandos (§1, «EV y naturaleza»).
- `src/generated/arbol/`: dex Gen 7, nombres, descripciones (movimientos Z, megapiedras y cristales Z incluidos), cajas de sprite,
  índice de iconos y de audio.
- `public/sprites/gen7/`, `public/sprites/trainers/arbol/`, `public/ui/usum/`, `public/audio/usum/`.
- `npm run validate:data` valida también los datos del Árbol: 22 rivales con al menos 6 especies tras completar, sets legales en
  Gen 7, nombres en español para todo lo que sale en pantalla y que cada sprite y pista referenciados existan.

### 3.4 Peso

Los GIF de `ani/` pesan unos 25 KB (más que los de Gen 5). Se descargan solo las especies del pool del jugador, las de los rivales y
sus megas, en frente y espalda. Antes de versionar, el script informa del total; si pasa de 90 MB (Jose aceptó unos 85 MB, ver abajo), se decide con Jose (recortar el pool
o reducir los GIF). La app descarga solo los sprites y la pista del combate en curso.

**Decisión de Jose (29/11/2026):** se aceptan unos 85 MB de sprites animados de Gen 7 (unos 84 KB por GIF; 447 especies más sus megas, en frente y espalda), tal cual vienen de Showdown. *Descartados:* comprimirlos con pérdida (gifsicle) y la espalda en PNG estático. La web sigue descargando solo los del combate en curso.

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
y las megas, usan el nombre español de la especie base, como en el PWT. Aplica primero los overrides del proyecto y después `data/arbol/names-es-overrides.json`, exclusivos del Árbol. Registra su hash en el manifiesto del modo.
El generador falla si falta cualquier nombre o descripción de Gen 7 (movimientos Z, megapiedras y cristales incluidos).

El origen de los textos que usa la aplicación es PokeAPI. El contraste independiente con WikiDex se genera según §3.6;
las diferencias se conservan para revisión y no sustituyen automáticamente los textos primarios de USUM.

Para actualizar las fuentes, conserva el commit común de `build-names-es.mjs`, reemplaza los CSV comprimidos y sus hashes en
el manifiesto, y regenera los cuatro ficheros. Ejecuta las pruebas de regeneración del PWT y del Árbol para comprobar que no
cambian datos de otro modo.

### 3.6 Contraste de textos (X3)

Ejecuta `npm run gen:arbol-names -- --offline` y después `npm run gen:arbol-contrast -- --offline`. Añade `--check` al segundo
comando para comprobar byte a byte `data/arbol/raw/text-contrast.json` sin escribir. Las ocho tablas y los doce artículos de contexto histórico de WikiDex se conservan comprimidos en `data/arbol/raw/wikidex/`; su manifiesto incluye URL, revisión, enlace permanente, fecha, crédito, licencia y los hashes
del HTML y del gzip. La regeneración verifica ambos hashes y no necesita caché ni conexión.

Compara la columna de español de España, sin mezclarla con Hispanoamérica ni con otros idiomas. Expande `rowspan` y `colspan`
antes de identificar las columnas y conserva todas las referencias cuando una misma entrada tiene valores distintos. Para las
formas, contrasta el nombre de la especie base por número de Pokédex; para Poder Oculto de cada tipo, deriva la referencia del
nombre del movimiento y del tipo, ambos contrastados. La comparación normaliza Unicode NFC, espacios y mayúsculas; en los
identificadores ingleses retira también los acentos (`Poké Ball` → `pokeball`).

El informe distingue `match`, `different`, `not-found` y `ambiguous`. Una fuente ausente o contradictoria no cuenta como
coincidencia. Las diferencias de nombres conservan ambos valores. Las descripciones se comparan mediante sus hashes normalizados;
consulta los textos primarios en `src/generated/arbol/descriptions-es.json` y la tabla correspondiente en las capturas de WikiDex.
Las listas capturadas de WikiDex no son una transcripción histórica de USUM: una diferencia puede ser de redacción, de nombre o
de efecto entre ediciones. Conserva los textos primarios USUM/SM; no los reemplaces por una lista posterior para hacer coincidir
el informe. Antes de cambiar un texto, comprueba la edición y la entrada concreta del juego.

**Resultado de las revisiones capturadas el 28/11/2026:** coinciden 984 nombres de especies y formas, 725 de movimientos, 230 de
habilidades, 330 de objetos y 18 de tipos. Difieren tres nombres de habilidades (`airlock`, `liquidooze`, `truant`) y siete de
objetos (`bignugget`, `dragonscale`, `expertbelt`, `focussash`, `metalcoat`, `poweranklet`, `weaknesspolicy`). `stick` no tiene
referencia por su identificador inglés de Gen 7; `ultraball` tiene dos referencias contradictorias en la lista. No añadas alias
ni cambies los nombres aprobados a partir de esas diferencias sin comprobar su contexto histórico. En las descripciones hay
567 coincidencias, 725 diferencias, una entrada sin referencia y cuatro ambiguas. Estos recuentos describen el contraste con las
revisiones capturadas, no una validación independiente de todos los textos de USUM.

La revisión de los doce artículos individuales se define en `data/arbol/raw/name-history.json`; cada nota incluye la frase
que debe existir en la captura, el nombre de Gen 7 cuando se puede establecer y el tipo de evidencia. El generador comprueba
esas frases antes de incluirlas en `historicalReview`. Los doce casos concuerdan con los nombres del Árbol. Aplica la decisión
de nombres de PRD §0 mediante los overrides del modo: `stick` se muestra como «Palo» y el PWT conserva «Puerro». No traslades
correcciones del Árbol a los overrides globales, porque cambiarían un modo cuya nomenclatura no se ha pedido modificar.
La conclusión de `ultraball` se identifica como inferencia por la fecha del cambio de nombre, no como una transcripción literal.

`data/arbol/raw/usum-item-name-proof.json` conserva los dos extractos necesarios de un volcado público de USUM de CPokemon,
fijado al commit `85e44888e2a49fc61bb988bd196992dae0e07704` (06/07/2018): `metalcoat` es «Revest. Metálico» y `stick` es «Palo».
Incluye la URL del original, su SHA-256, la codificación UTF-16LE, el bloque, los índices y las líneas. No se incorpora el resto
del texto del juego. Para repetir la extracción sobre el original descargado, ejecuta
`npm run gen:arbol-contrast -- --offline --check --usum-dump /ruta/game_es.txt`; comprueba su hash completo, el bloque y las dos
líneas, además de la regeneración del informe. Sin ese argumento, el contraste offline usa los extractos versionados y registra
su hash. La abreviatura de `metalcoat` se conserva por esta evidencia de USUM, no por inferirla del nombre editorial de WikiDex.

Para actualizar las fuentes, descarga sus revisiones desde los enlaces permanentes del manifiesto, conserva el HTML comprimido
con gzip de fecha cero y recalcula sus hashes. Regenera el informe y ejecuta las pruebas del parser y de regeneración antes de
sustituir una captura. Mantén las fuentes y las discrepancias en el repositorio para poder revisar el contraste sin depender de
que WikiDex siga disponible.

### 3.7 Pool del jugador (X2)

Ejecuta `npm run gen:arbol-player-sets -- --offline` para generar `data/arbol/player-sets.json` (`dataVersion: "arbol-1"`)
y `data/arbol/raw/player-sets-report.json`. Añade `--check` para comprobar ambos ficheros byte a byte sin escribir. El comando
siempre funciona sin red ni caché: usa `readArbolSource` de X1, que verifica los hashes del gzip y del original en
`data/arbol/raw/trainers/manifest.json`. Requiere también `trainers.json` y `raw/report.json` de X1; no los modifica.

Incluye los siete tiers individuales capturados de Smogon Gen 7 (Ubers, OU, UU, RU, NU, PU, ZU; excluye LC), el pool genérico
de Bulbapedia y los sets `tree` de los especiales y Leyendas de `trainers.json`. Excluye `completion`, preevoluciones, las 39
especies prohibidas y sus formas, megaevoluciones como especie y sets ilegales en Gen 7. Conserva naturaleza y EV publicados,
sin completar ni redistribuir EV. No usa los límites de objetos ni de movimientos exclusivos del PWT.

Reutiliza `resolveSmogonSet` del PWT con Gen 7: elige la primera opción de objeto y habilidad y, en cada hueco, el primer
movimiento válido que aún no figure en otro. Elige también la primera naturaleza y reparto de EV; no genera el producto
cartesiano de alternativas. Conserva el tipo de Poder Oculto. Si falta naturaleza o EV, descarta el set con su motivo.
Cuando falta habilidad, usa las normales de la especie en Gen 7 salvo la oculta y registra la suposición; conserva las
habilidades explícitas de Smogon y de X1. `verified` conserva el contraste acreditado por X1; no presupone un segundo contraste
para Smogon o el pool genérico.

Deduplica por especie, objeto, habilidades y movimientos (sin atender al orden), naturaleza y los seis EV. Conserva el id,
`source` y URL del primer origen y acumula todos sus tags `source:smogon-<tier>`, `source:tree-generic` o `source:tree-<rival>`.
Los ids `<origen>-<especie>-<n>` cuentan las filas del origen y especie, incluidos descartes y duplicados; un cambio de filtro
no renumera las filas siguientes. Los prefijos `tree-` evitan colisiones con los ids de rivales. Las posiciones presuponen
las fuentes fijadas; sustituir o reordenar una captura exige revisar los ids y su informe.

Aplica `scripts/lib/set-synergy.mjs` con Gen 7 y mantiene Gen 5 por defecto para el PWT. Marca `quality:no-synergy` con los mismos
criterios del PWT; a un set con algún origen Smogon solo le aplica la dependencia de Rayo Solar. Conserva los sets marcados
para que el generador del reto pueda filtrarlos. No cambia los pools ni los informes del PWT.

El informe conserva las fuentes, hashes de entradas de X1 y reglas, descartes con motivo, duplicados, habilidades supuestas,
motivos de sinergia, total de EV de cada set y lista de totales inferiores a 504. `summary.bySource` cuenta el origen primario
sin solapamiento; `summary.byOrigin` cuenta todos los tags, incluidos los de tiers, y puede solaparse. `species` cuenta formas
por separado y `baseSpecies` agrupa por especie base. Consulta `species` del informe para la lista completa de formas cubiertas.

La captura fijada produce 2.115 sets de 445 especies/formas (399 especies base): 974 de origen primario Smogon y 1.141 del
Árbol, 425 sin sinergia y ninguno por debajo de 504 EV. Los totales publicados son 504, 508 o 510; los repartos de 170 × 3 se
conservan. El validador rechaza un fichero del jugador existente con pool vacío. Los tests de X2 comprueban filtros, opciones,
ids, regeneración y que las salidas del PWT conservan sus bytes.

### 3.8 Música por rival (X5b)

Cada rival suena con su tema de combate (Jose, 28/11/2026), en la grabación de USUM si existe y si no en la de su juego de origen. La
asignación vive en un solo sitio, `arbolTrainers` de `data/audio.json`; `npm run gen:arbol` la copia al campo `music` de cada rival y
`npm run gen:audio` descarga, codifica y escribe `src/generated/arbol/audio-index.json` (pistas `arbol-*`, las de otros modos que usan
sus rivales y el mapa `trainers`). `validate:data` comprueba que cada rival tiene tema, que está en el índice y que su fichero existe.

| Rival | Pista (id) | Grabación y origen |
|---|---|---|
| Rojo, Azul | `arbol-battle-tree-boss` | «Battle! (Battle Tree Boss)», Super Music Collection de SM (Internet Archive) |
| Destra | `arbol-frontier-brain` | «Battle! (Frontier Brain)», disco de Esmeralda del Super Music Collection de RZ (Internet Archive) |
| Acromo | `arbol-colress` | «Battle! (Colress)», Super Music Collection de N2/B2 (Internet Archive) |
| Cintia | `arbol-cynthia` | Combate contra la campeona Cintia de DPPt, vídeo de YouTube (`rXefFHRgyE0`): DPPt no está en Internet Archive |
| Dexio, Sina | `arbol-trainer-usum` | «Battle! (Trainer)» de USUM, disco de USUM del Super Music Collection de SM |
| Aza | `unova-elite` | «Battle! (Elite Four)» de N/B; la misma pista que la campaña de Teselia |
| Guzmán | `arbol-team-skull-boss` | «Battle! (Team Skull Boss)», SM |
| Kiawe, Lulú | `arbol-island-kahuna` | «Battle! (Island Kahuna)», SM |
| Kukui | `arbol-champion-usum` | «Battle! (Champion)» de USUM, disco de USUM del Super Music Collection de SM |
| Francine | `arbol-team-skull-admin` | «Battle! (Team Skull Admin)», SM |
| Máximo | `arbol-steven` | Combate contra Máximo de ROZA, de la ROM (`sound/bgm_sg_vs_champ_sg`) |
| Blasco | `arbol-wally` | Combate contra Blasco de ROZA, vídeo de YouTube (`9sX_54hHcEE`): ROZA no está en Internet Archive |

Jingle de victoria del Resultado (Jose, 11/12/2026, «el de USUM»): `arbol-victory`, «Victory! (Trainer)» del disco 1 del Super Music
Collection de SM. El disco de USUM no trae victorias: USUM reutiliza la de Sol y Luna. Suena una vez, sin bucle, como el del PWT.

Decisiones de Jose (29/11/2026): Destra, el de los Cerebros del Frente Batalla de Esmeralda (no el del Árbol); Kiawe y Lulú, capitanes
sin tema propio, el de los kahunas; Dexio y Sina, sin tema propio en ningún juego, el del Árbol. El Árbol no tiene tema de combate propio
para sus entrenadores normales: «The Battle Tree» del OST es la música del vestíbulo y sus combates normales suenan, según entendemos (pendiente de confirmar con un vídeo del juego), con el de entrenador,
así que «el del Árbol» es «Battle! (Trainer)» en su versión de USUM. *Descartados:* el tema genérico de entrenador de Alola para los que
no tienen tema propio (salvo Dexio y Sina, por lo anterior), el del Árbol para todos y los títulos de la propuesta inicial que no existen
en ningún álbum («Battle! (Professor Kukui)», «Battle! (Trainer Battle)»).

### 3.9 Generación de sprites, iconos y gritos (X4a)

Con los datos X1/X2 presentes, ejecuta en local con red, en este orden:

```bash
npm run gen:arbol-sprites
npm run gen:arbol-cries
npm run validate:data
```

Requiere Node según `package.json`, ImageMagick (`identify` y `convert`) para quitar el parpadeo de Lanturn y
`ffmpeg`/`ffprobe` para AAC. No ejecutes estos comandos sin `--offline` en un entorno sin red. No descargan música.
Los originales se conservan en `scripts/.cache/arbol/sprites/` y `scripts/.cache/arbol/cries/`, ignoradas por git;
solo se solicitan los ausentes o inválidos. Para regenerar desde esa caché sin ninguna petición:

```bash
npm run gen:arbol-sprites -- --offline
npm run gen:arbol-cries -- --offline
```

Versiona las salidas, no la caché. Conserva una copia de los originales si necesitas regenerarlas fuera del equipo que
las descargó. Los PNG/GIF de `scripts/fixtures/assets/` son fixtures mínimos de prueba; no son recursos del juego.

`gen:arbol-sprites` reúne las especies de ambos pools y la mega indicada por `item.megaStone[species.name]` de `@pkmn/data`
Gen 7. Usa el mismo identificador de sprite del dex del proyecto, incluidas formas de Alola y megas. Descarga frente y espalda
de Showdown `sprites/ani/` y `sprites/ani-back/` a `public/sprites/gen7/{front,back}/`. Reutiliza la validación de cabeceras,
los recortes y el cálculo de cajas del PWT; conserva los valores por defecto de sus generadores. Escribe:

- `src/generated/arbol/sprite-boxes.json`: cajas visibles de frente y espalda calculadas después del filtrado anti-parpadeo.
- `src/generated/arbol/sprites-manifest.json`: URL, SHA-256 y bytes del original y de cada salida, transformación y créditos.
- `src/generated/arbol/sprites-report.json`: rutas y URL pendientes y peso total generado. Avisa por encima de 90 MB decimales;
  consulta con Jose antes de versionar si supera el límite. El total incluye los recursos nuevos generados por ese comando,
  sin sumar iconos de objetos preexistentes compartidos con el PWT.
- `src/generated/arbol/icon-index.json` y `public/ui/usum/pokemonicons-sheet.png`: hoja e índices de Showdown en celdas de
  40 × 30, doce columnas. La tabla `BattlePokemonIconIndexes` del cliente de Showdown se conserva en caché y se analiza sin
  ejecutar su código; admite índices literales y sumas enteras, falla si falta un índice de mega o Alola o sale de la hoja.
  Las formas sin entrada propia comparten el icono de su número de Pokédex, como en el cliente. No modifica la hoja del PWT.
- `public/sprites/items/<id>.png`: solo objetos ausentes. Reutiliza el slug de PokeAPI, con `--held` para cristales Z equipados;
  conserva sin recortar el formato de bolsa y no reescribe los objetos existentes.
- `public/sprites/trainers/arbol/<sprite>.png`: PNG de entrenador recortado a sus píxeles visibles.

La tabla `TRAINER_CANDIDATES` de `scripts/lib/arbol-assets.mjs` fija las URL. Base:
`https://play.pokemonshowdown.com/sprites/trainers/`. Confirmados en el encargo: `red-gen7.png`, `blue-gen7.png`,
`cynthia-gen7.png`, `grimsley-gen7.png`. Sin confirmar: `sina.png`, `guzma.png`, `plumeria.png`, `wally.png`, `kukui.png`,
`kiawe.png`, `mallow.png`, `colress.png`, `anabel.png`, `dexio.png`. Un 404 o un original ausente offline se incluye en el
informe y no interrumpe la generación por tratarse de un retrato candidato. Los demás recursos ausentes dejan código de
salida 1. Un error de red persistente o un contenido inválido sí detiene el proceso: no se guarda una página HTML como imagen.
Comprueba los retratos y revisa animaciones con destellos rápidos antes de integrar; la limpieza automática conocida solo
cubre Lanturn (fotogramas pares retirados y los restantes a 100 ms), siguiendo la corrección documentada del PWT.

`gen:arbol-cries` reutiliza la descarga y codificación del PWT, con sus candidatos `spriteId`, sin guiones y especie base.
Solo convierte los que faltan a `public/audio/cries/<spriteId>.m4a` (AAC 96 kb/s, 48 kHz estéreo, silencio recortado).
El índice adicional `src/generated/arbol/cries-index.json` contiene exclusivamente las entradas nuevas: al consumirlo,
combínalo con `src/generated/cries-index.json`, dando prioridad al del Árbol. El índice del PWT y sus ficheros se conservan.
`src/generated/arbol/cries-manifest.json` registra URL efectiva, hash del MP3, hash/bytes del AAC y conversión de las entradas
nuevas. Un grito ausente se informa y deja código 1. La reproducción byte a byte del AAC requiere conservar la versión de
ffmpeg y su codificador, además de la caché; los JSON no incluyen fechas ni rutas locales.

`validate:data` omite la cobertura de recursos mientras no exista ningún manifiesto o índice de sprites del Árbol. En cuanto
exista uno, exige frente, espalda, cajas e iconos de todas las especies y megas y retratos de los 22 rivales, aunque alguno
fuera candidato: un informe de descarga incompleto no acredita el cierre de X4. No acredita aún pistas musicales (X5a es
solo propuesta). Los tests offline verifican fixtures, recortes, cajas, megas, Alola, caché sin red, generación determinista,
ausencias y regresión byte a byte de las cajas e índice de iconos del PWT.

Antes de integrar, ejecuta `npx vitest run scripts/`, `npx tsc -b`, `npm run lint`, `npm run validate:data` y los controles de
cierre de `CLAUDE.md`. Ejecuta también `npm run gen:sprite-boxes` y `npm run gen:icon-index` y comprueba que sus dos salidas
versionadas no tienen diff. El coordinador ejecuta las pruebas y verifica los recursos descargados en esta entrega.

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

### K5a · Ajuste de sprites en la beta N2/B2

Inyectar `generated/arbol/sprite-boxes.json` desde `ArbolScreen` al combate provisional. Recortar el lienzo transparente con los seis valores de X4a antes de escalar: límites visibles y dimensiones del GIF completo. Ajustar el contenido de espaldas a un máximo de 72 × 64 píxeles lógicos antes del 2x del jugador, y el frontal a 88 × 72. Usar las mismas medidas para sombra, pies, llegada de la bola y centro de efectos, también al megaevolucionar. El límite de alto Gen 5 por sí solo no controla el ancho ni los márgenes de los GIF Gen 7. El PWT conserva el índice y la escala Gen 5; no importar el índice del Árbol desde módulos compartidos de ejecución para preservar su carga perezosa.

En Resultado, fijar por CSS la altura de los 14 entrenadores a 114 px, con ancho automático y pies a 18 px del borde inferior del escenario de 150 px. Contener el escenario con `overflow: hidden`. Los atributos HTML de tamaño no bastan: el preflight de Tailwind impone `height: auto` y conserva la proporción respecto al ancho, desbordando el escenario con sprites altos.

En Hoy móvil, mantener ilustración y datos en la misma fila, reducir la ventana de ilustración a 76 × 72 px y conservar el equipo rival compacto en dos columnas de tarjetas de 120 px de alto.

### Sprites 3D en K4 (DEC-117)

Usa el render WebP q90 publicable por especie/forma y lado en el campo Gen 7.
Lee escala y anclaje del índice generado; conserva el GIF X4a y su recorte cuando
no exista el render o falle su descarga, así como el sustituto. La precarga en
reposo se limita a las vistas de los doce Pokémon y el rival del reto. Hoy y
Resultado conservan sus GIF; la pancarta VS y el entrenador propio conservan los
recursos de la maqueta. Publicación, exclusiones y mediciones en
[ARBOL-MODELOS](ARBOL-MODELOS.md#publicación-web-q90-dec-117-jose-30112026).

#### Tamaño mínimo en el campo (02/12/2026; el del rival, sustituido el 16/12/2026)

El rival se acerca hasta que su dimensión dominante ocupe al menos **72 px**; el Pokémon propio, 104 px;
entrenadores e intro no se acercan (`MIN_SIZE` en `arbolSpritePlacement.ts`). Motivo: con 104 px en el rival,
Lucario (1,2 m) salía tan alto como el entrenador. Se descartó agrandar a los entrenadores ×1,35: quedaban más
altos que Garchomp (1,9 m), que con la escala de `combate.png` ya guarda la proporción. Aplica solo al campo
de combate; Datos y la intro no usan este mínimo.

#### Tamaño del rival según su altura y entrenador retrasado (16/12/2026)

Sustituye, para el rival, el mínimo de 72 px. Un Pokémon de **1,6 m** sale tan alto como el entrenador medio:
`ARBOL_SIZE.referencePx` = 92 px, la media de las siluetas de los 14 entrenadores sin retrasar (`arbolTrainerReference`;
un test lo comprueba). Es la misma en todos los combates, así que cada Pokémon tiene siempre el mismo tamaño; con la del
entrenador de la escena, Sina (modelo bajo, 53 px) y Guzmán (agachado, 72 px) dejaban diminutos a sus Pokémon. La altura
en pantalla de la silueta del rival es `92 × (altura / 1,6)^k`, con k = ¾ (con ½, Toucannon, de 1,1 m, salía al 86 % de Trevenant, de 1,5 m; con 1, todo lo que mide 0,8 m o menos se queda en el mínimo). Hasta el 17/12/2026, k = ⅓ por encima de 1,6 m: dejaba pequeños a los legendarios (Xerneas, de 3 m, apenas un tercio más alto que Lysson). Topes: 48 px de alto como mínimo, 158 px de alto del **cuerpo** (la mediana por fotograma, no la unión del aleteo: con la unión Yveltal salía con 86 px) y 240 px de ancho
(con 158 de ancho, alas y colas encogían: Gyarados, de 6,5 m, salía más bajo que Drampa, de 3 m; con 200, volvía a pasar al subir k; maqueta anterior: `docs/maquetas/arbol/rivales-ancho-200.png`). Se mide la altura de la silueta y no la dimensión mayor: Garchomp es más
ancho que alto y con la mayor salía más bajo que el entrenador. Y se mide la **mediana por fotograma**, no la unión de
toda la animación: la unión incluye el aleteo y el vaivén, y dejaba pequeños a los voladores (Mandibuzz: 328 px de unión
frente a 219 de mediana; Crobat, 1,6 veces). **Los pies del rival no se mueven** (Jose, 17/12/2026): el origen del modelo queda siempre en (300, 153) y lo que no cabe se corta en el borde de la pantalla o pasa por detrás de su barra de vida; solo se desplaza a la derecha si cruzaría el borde izquierdo de su hueco (x = 180). *Descartados:* empujarlo dentro del hueco (y de 32 a 190, x hasta 395), que bajaba y llevaba a la izquierda a los grandes, delante del entrenador y hacia el centro; encogerlo hasta que quepa, que perdía el tamaño; y limitar su borde derecho a x = 380 para no tapar al entrenador (Jose prefirió la posición fija). **Sombra** del rival a escala (`rivalShadow`): la mitad del ancho de su silueta en pantalla, mínimo 52 px, y cubre la huella desde el origen hasta el punto más bajo del modelo, con un alto mínimo del 20 % del ancho. *Descartados:* la fija de 52 × 8 en el origen (apenas se veía bajo Groudon o Kyogre) y la escalada pero solo en el origen (plana, con las patas delanteras de Groudon, Dialga o Palkia por delante). La del jugador sigue fija. **Aquiles** (`TRAINER_NUDGE`) va 5 px a la derecha y 4 px hacia delante: abre las piernas más que los demás y el pie de detrás quedaba en el borde de la tarima. Maqueta aprobada: `docs/maquetas/arbol/rivales-tamano-3-4.png`. Las alturas salen de la Pokédex
de `@pkmn/sim` y las medianas, de los WebP publicados (`npm run gen:arbol-heights`, con Python y Pillow, escribe
`src/generated/arbol/heights.json` para cada modelo frontal; un test exige que no falte ninguno). El Pokémon del jugador, Datos y la intro no cambian.

El Pokémon del jugador conserva su encuadre (cámara del render y mínimo de 104 px), aunque no siga la altura de la
Pokédex (Yanmega, 1,9 m, sale más bajo que Corsola, 0,6 m; de Raichu se ve sobre todo la cola). Se probó y Jose la
descartó (16/12/2026) una regla por altura y volumen del cuerpo con el 55 % de la silueta sobre el mensaje: con mensaje,
la ficha de PS seguía tapando a los pequeños, y Yanmega y Stunfisk salían 2,5 veces mayores, borrosos o cortados.

El entrenador se retrasa para que el Pokémon quede delante: 90 % de tamaño y pies 8 px más arriba, a la altura de los
del Pokémon (y ≈ 153). Más abajo parecía más cerca de la cámara aunque se pintara detrás (Rojo y Azul tapaban a su
Pokémon a la vista); más arriba quedaba en el borde de la tarima, contra el escalón y el mar. Se acerca al centro del
puente, donde el borde está más lejos: en `t1`, 15 px a la izquierda; en `t2` (Rojo y Azul), 20 px, sin llegar a la
barandilla (`TRAINER_DEPTH`). La bola sale de la mano desplazada (`arbolTrainerHand`). Maquetas aprobadas en `docs/maquetas/arbol/`:
`tamanos-por-altura.png`, `entrenador-retrasado-t1.png`, `entrenador-retrasado-t2.png` (desplazamiento horizontal) y
`entrenador-detras.png` (altura de los pies; versiones intermedias) y `entrenador-final.png` (posición aprobada).

#### Frontales fijos de Datos (02/12/2026, DEC-117)

En Datos, elige el frontal 3D animado publicado; si no existe, el frontal 3D
fijo; si falta o falla la descarga, conserva el GIF. Colocación (Jose, 03/12/2026,
DEC-122; antes, la de combate con `arbolSpritePlacement`, que lo dejaba pequeño y
flotando): `summaryFit` escala la silueta (`bounds`) hasta llenar 156 × 112 px por
una de sus medidas, con su base en el centro de la sombra (85, 122 del hueco de
170 × 132) y centrada en ella; el GIF de respaldo, con su base en el mismo sitio.
La sombra es discreta: la mitad del ancho de la silueta (36 a 72 px), 6 px de alto
y difuminada, porque los renders traen la cámara de combate (de lado y desde arriba)
y una elipse ancha y nítida marcaba una base recta que no casaba con ellos. El campo y su precarga siguen
usando exclusivamente `arbolBattleSpriteUrls`; Datos no tiene precarga propia.

Publica solo el primer PNG indicado por `frames.json`, como WebP estático q90
sin animación, en `public/sprites/arbol3d-fijo/`. Conserva las dimensiones,
`anchor`, `spriteScale` y `framing` del render; calcula `bounds` sobre la pose
publicada. Genera juntos `manifest.json` (bytes y SHA-256 de origen/publicación)
y `src/generated/arbol/sprites3dFijos.json`. Reutiliza el publicador del lote
animado: no recodifiques el WebP animado ni alteres la caché original.
El formato fijo evita sumar los megabytes de cientos de bucles al límite de
1 GB de GitHub Pages (DEC-117).

Regenera offline desde los renders de 256 px, 2 fps, brillo 1,18 y `--pose-fija`
(ARBOL-MODELOS, «Piezas ocultas y pose fija»):

```bash
npm run gen:arbol-sprites3d-fijos
npm run gen:arbol-sprites3d-fijos -- --comprobar
# Origen y manifiesto alternativos, sin modificar la caché:
npm run gen:arbol-sprites3d-fijos -- --origen <renders> --modelos <manifest-frontales.json>
```

El origen predeterminado es `scripts/.cache/arbol/frontales/todo/` y el
manifiesto `scripts/.cache/arbol/models/manifest-frontales.json`. Acepta sus
modelos `ok` y `dudoso`, correspondientes al render con `--include-doubtful`;
excluye siempre Vivillon, Pheromosa y Torkoal y cualquier frontal ya animado.
Las variantes aún marcadas `dudoso` conservan esa condición en el manifiesto
original: Castform Lluvia/Nieve/Sol, Gourgeist Super, Minior y Minior Meteorito;
requieren contraste visual del coordinador. Las exclusiones sin modelo propio
se heredan del manifiesto animado: Gourgeist Pequeño/Grande y Wormadam Arena/Basura
conservan GIF. El lote contiene **389 WebP, 3.491.072 bytes**; el manifiesto y
el índice se contabilizan aparte: **4.171.126 bytes** en la carpeta pública
(WebP + manifiesto), más **313.033 bytes** del índice fuente. `--comprobar`
verifica huellas, perfil, índice,
metadatos y archivos sobrantes sin escribir; requiere los renders locales.
La validación de datos/CI no ejecuta el publicador animado ni requiere la ROM;
los tests comprueban los assets fijos versionados sin esa caché.

### Nitidez de texto ROM USUM (01/12/2026)

Pinta todos los `UsumText` con el atlas ROM en un bitmap, conservando el avance
y la celda completa de cada glifo. Compón cuatro desplazamientos cardinales de
la máscara original para el contorno, o una sombra diagonal para combate/números.
Antes de pintar el contorno, identifica los píxeles transparentes que no están
conectados al exterior por sus cuatro vecinos; deja esos huecos libres y repón
la tinta original al final. El contorno de 1 px no debe rellenar los huecos de
«o»/«e»: en el atlas general algunos solo tienen 1–2 px de ancho.
No encadenes `drop-shadow`: cada filtro vuelve a rasterizar y expande la sombra
anterior. Comparte la carga y el teñido de atlas con `glyphSheets`.

Presenta el bitmap con **sharp bilinear** a la resolución física final
(`getBoundingClientRect` por DPR): amplíalo primero con vecino próximo a una
escala entera común a ambos ejes, el máximo entre 1 y el techo de las razones
ancho/alto físicos respecto al bitmap. Reduce ese intermedio al tamaño físico
con suavizado lineal (`imageSmoothingEnabled=true`, calidad `low`), y usa
`image-rendering: auto` en el canvas final. No apliques vecino próximo directamente
a una escala fraccionaria: distribuye cada píxel original en 1 o 2 px desiguales,
deformando los trazos y huecos. El paso entero conserva su uniformidad antes de
la reducción, también con DPR y nombres comprimidos mediante `maxWidth`.

Usa `zoom` en el lienzo y en la ampliación táctil **solo USUM**, conservando los
anchos y alturas lógicos y la reserva física del contenedor. En Cambio apilado,
compensa el `top` absoluto por el zoom táctil (195,2 × 1,25 = 244), porque zoom
escala también ese desplazamiento. Ajusta origen y tamaño
de cada canvas al píxel de dispositivo y vuelve a pintar al cambiar ventana,
contenedor o atributos de escala/diseño de sus antepasados. Un búfer con DPR
correcto dentro de `transform: scale()` aún puede sufrir una segunda interpolación
de la capa del padre; por eso no basta con aumentar su resolución. No cambies la
escala aprobada ni el PWT. No uses vecino próximo fraccionario o `will-change` para
el texto, ni filtros encadenados: deforman trazos o fuerzan rasterizados intermedios.

Extrae la celda TGLP completa, incluida su fila/columna de borde (`cellHeight + 1`,
`cellWidth + 1`). Las descendentes de g/j/p/q/y ocupan la fila final: ampliar solo
el canvas consumidor no recupera esa tinta. Conserva el origen, el ascenso y los
avances de la fuente, y reserva además un píxel por lado para sombra/contorno.
Regenera `gen:usum-font -- RUTA_ROM` antes de `gen:usum-assets`; no publiques las
fuentes antiguas de una caché que no se haya regenerado. En una caché de solo
lectura, extrae las fuentes a un directorio temporal con `usum_font.extract`
y pasa sus rutas a `usum_assets.publish`, sin escribir en la caché original.

### Cambio, mensajes y placas de estado USUM (01/12/2026, DEC-119)

Usa `ListHp` para Cambio y Datos con tinta `#303828`. En Cambio, reserva
42 px: nivel en y=0, PS en y=16 y barra en y=32. En Datos, usa `showLevel={false}`
para reservar 26 px (PS en y=0, barra en y=16); el nivel pertenece a la fila del
nombre y el género. Conserva el ancho natural de PS, incluido 999／999.
Evita números blancos sobre verde claro y el indicador amarillo del nivel:
dificultan leer el conjunto.

#### Composición de Datos (02/12/2026)

Reparte Datos entre las dos pantallas. En la superior (400 × 240), presenta
identidad con nombre y género separado 4 px, sin punto intermedio; alinea
«Nv. 50» a la derecha y coloca el estado junto al nivel. Usa el fondo ROM
`lista-fondo-datos` publicado en el manifiesto y placas de su paleta con borde
claro: banda de cabecera, placa de sprite, placa de tipos/PS/estadísticas y
franja de habilidad/objeto. No dejes texto flotando sobre un degradado liso. Usa sprite frontal 3D solo si existe esa vista en el índice;
no sustituyas un frontal ausente por un render de espalda. Si falta o falla,
centra el GIF frontal sobre una sombra, con escala entera calculada desde sus
dimensiones naturales e `image-rendering: pixelated`: estirarlo al tamaño de la
columna difumina sus píxeles. Conserva el encuadre `arbolSpritePlacement` del 3D.

Alinea la columna derecha en x=188..388: fila de tipos, PS con número alineado a
la derecha, barra `HpGauge` a todo el ancho y cinco estadísticas en las mismas
columnas. Conserva 12 px de margen exterior a ambos lados del panel. Reserva
la placa de estadísticas en y=34..166 y sus cinco filas en y=78 con paso de
17 px. Reserva y=166..202 y y=202..238 para habilidad y objeto exclusivamente
arriba. Usa dos filas iguales con etiqueta («Habilidad»/«Objeto»), valor en
x=90 relativo a la fila e icono de objeto en x=72. Alinea ambas descripciones
bajo los valores en x=90, con 278 px de ancho y hasta dos líneas completas,
sin «…». Calcula una sola escala para las dos descripciones a partir de la más
larga (máximo 0,6); no ajustes cada descripción por separado, porque produce
dos tamaños de letra distintos. Usa `zoom` para conservar el rasterizado final
del texto. Los nombres completos son botones con nombre accesible que abren
la ficha y recuperan el foco al cerrarla.

En la táctil (320 × 240), conserva selector lateral y Volver. Reserva cuatro
filas de 56 px con paso de 59 px para movimientos, tipo, categoría, PP y (i).
Amplía solo el marco: conserva las proporciones de letras, píldoras y categoría.
Coloca la categoría a 36 × 12 px en x=188/y=34 del botón de movimiento (x=8
dentro del marco), centrada verticalmente con la píldora de y=30/alto=20 y
antes de (i), que empieza en x=236 del marco. Reserva 100 px para PP desde
x=76 y usa `image-rendering: pixelated` en el atlas de categoría. No coloques
la categoría en la fila del nombre ni junto al borde superior.
No repitas habilidad ni objeto en el pie. Potencia y precisión permanecen en la
ficha completa. Conserva los nombres accesibles originales, Escape y la
recuperación del foco al cerrar fichas.

Monta el panel superior como hermano del campo y de la táctil dentro de `bt-ds`,
fuera del zoom de la táctil apilada. Oculta el campo con `visibility` mientras
exista ese panel; no lo desmontes, porque reiniciaría sus animaciones y perdería
el estado visual al volver. Al cerrar Datos o desmontar el equipo, retira solo
el panel y muestra el mismo campo. No compactes toda la información en la táctil:
reduce innecesariamente el espacio de los movimientos.

Comprueba con tests las cajas y separaciones declaradas, la selección y las tres
clases de ficha. Antes de integrar, captura Datos en móvil apilado y escritorio,
con nombres largos, dos tipos, nivel 100, PS de tres cifras, estado, sprite 3D y
GIF de respaldo, equipo propio/rival y fichas abiertas; comprueba también la
vuelta al campo sin reiniciar sprite ni mensaje. Verifica tinta, foco y alineación
con `web-design-guidelines` y `armonia-visual`. Los tests de jsdom no acreditan
la geometría pintada por el navegador.

Compón los botones de lista en un solo canvas. Muestrea la última columna de la
pieza izquierda para el centro y solapa un píxel bajo cada remate; no estires una
imagen completa mediante `scaleX` dentro de una caja recortada, porque el filtro
puede incorporar la columna vecina y dibujar costuras verticales.

Sitúa el mensaje superior dentro de su placa de 46 px: origen lógico y=12 con
una línea, y=5/23 con dos, conservando las celdas y descendentes completas. Los
anuncios accesibles mantienen el mensaje completo, incluidos los saltos.

Publica las seis placas españolas de `a/1/2/5` desde `iconos.png`, con celdas
registradas en `usum_assets.STATUS_CELLS` y huellas en el manifiesto. Usa esas
placas en ambos HUD (25×10, junto a la barra), Cambio y Datos; conserva el nombre
del estado en el anuncio oculto del HUD y en el `alt` del menú. El atlas ya está
localizado y no requiere redibujar rótulos ni abreviaturas (criterio DEC-114).
`gen:usum-assets` recorta los estados en temporal, también con caché de solo
lectura. Veneno y veneno grave usan sus dos variantes de color del atlas.

Antes de integrar, captura móvil 375 px, escritorio con escenario ~1,5× y
1280×800, con DPR 1/2: Cambio voluntario/forzado, Datos, nombres/objetos largos,
«Gigadrenado»/«Voltiocambio», botones activos/desactivados, PS lleno/bajo/0 y
porcentaje rival. Captura mensajes de una/dos líneas con descendentes y los seis
estados en ambos HUD. Redimensiona entre paneles y disposición vertical para
comprobar nitidez, alineaciones, interacción y ausencia de recortes o costuras.
El coordinador debe ejecutar `web-design-guidelines` y `armonia-visual` en esas
capturas; los tests DOM y de bitmap no acreditan el resultado visual final.

### Ajustes de la beta: Hoy, intro y recursos (01/12/2026)

Aplica [DEC-118](ARQUITECTURA.md): objeto y habilidad de Hoy abren la ficha compartida con los textos de Gen 7; los paneles muestran sus descripciones en blanco. La intro y los relevos comparten la aparición en el encuadre final, y el inventario de imágenes USUM se precarga exclusivamente al entrar en el Árbol. Conserva los GIF de Hoy/Resultado y la precarga 3D limitada al reto.

Antes de integrar, revisa capturas y grabación a 375 px y en escritorio: entrada del entrenador y envío de ambos Pokémon a x1/x4, relevo propio y rival tras caer, cambio voluntario, animaciones desactivadas y movimiento reducido del sistema. Con caché vacía, abre inmediatamente el combate y recorre Luchar, Cambio, Datos y Estado, sus ventanas y ambos paneles; comprueba fuentes, fondos, máscaras e iconos desde el primer fotograma y las categorías con nombres largos y PP de tres cifras. Revisa las fichas de Hoy con toque, teclado, Escape y cierre exterior. Ejecuta e2e completo, E2E-21 (<238 KB gzip), `web-design-guidelines` y `armonia-visual`. No atribuyas al sprite de espera del entrenador una pose corporal de lanzamiento.


### Revelación, fila del HUD y foco USUM (01/12/2026)

Revela al entrenador en su posición y escala definitivas de combate, sin
transformaciones ni desplazamientos en ninguna fase. Usa 450 ms para abrir el
iris y conserva el anuncio y el envío;
divide las duraciones por x1/x2/x4. Con animaciones desactivadas, elimina los
efectos y conserva las fases del guion. No hay sprite del entrenador propio en
este campo. El gesto corporal del lanzamiento sigue requiriendo su animación.

Reserva la fila de 120 px del HUD desde la derecha: nivel según los avances de
`numeros`, separación de 12 px, género, otros 12 px y nombre ajustado con
`combate`. Reserva la celda completa de 14 px más el contorno de `UsumText`,
no solo los 10 px de avance del género: el lienzo excede ese avance y se
redondea al píxel físico bajo `zoom`. Comprueba las cajas de los lienzos
publicados además de los avances. No fijes el género en x=80 y el nivel en x=89: esas posiciones no
reservan separación suficiente entre glifos de la ROM y nombres largos.

No enfoques LUCHAR automáticamente al habilitar las acciones: el foco
programático puede activar `:focus-visible` sin pulsación de teclado. Conserva
Tab/Enter sobre el botón nativo y aplica el indicador solo con
`:focus-visible`; usa sombras sobre su alfa para que siga la silueta del atlas.
Los demás controles conservan su indicador de teclado.

La Poké Ball nativa y la limitación de animaciones están documentadas en
[ARBOL-MODELOS](ARBOL-MODELOS.md#poké-ball-modelo-y-animación-por-programa-01122026).


### Cabecera compartida con el PWT (01/12/2026)

Reutiliza `TodayHeader` y `AppMenu`: logo/bola, número del reto, cuenta atrás y
accesos en una fila. Aplica la paleta del Árbol (fondo verde oscuro, bordes
verdes y acento amarillo), conserva la marca beta también en móvil y ofrece
la bola como botón «Volver al PWT», con nombre accesible y tooltip. Conserva
también un botón visible con ese texto al principio del contenido: el tooltip
no basta para descubrir la vuelta desde un móvil.

Muestra los mismos cuatro iconos de Cuenta, Historial, Estadísticas/rankings y
Ajustes del PWT; el Árbol no necesita el acceso Modos. Mantén Historial visible
a 360 px y oculta allí el nombre de la cuenta para reservar sus 44 px táctiles.
Recibe el contexto del menú PWT desde `App` y abre sus paneles y su historial
PWT hasta que K6 aporte los del Árbol. No les pases el almacén local del Árbol:
mezclaría estadísticas e historiales de ambos modos. No copies iconos ni paneles.
Esta distribución y los destinos provisionales son decisión de Jose; sustituye
la cabecera de título y botón aislados para conservar el patrón de navegación
entre modos sin perder la estética del Árbol.

Verifica con el coordinador E2E-67 a 360 px, nombre de cuenta largo, reto de
cinco cifras, vuelta al PWT, los cuatro paneles, escritorio, HUD de ambos sexos
y nombres largos a zoom/DPR distintos. Los tests DOM de separación de lienzos
no sustituyen las capturas de la tinta final. Para la bola, renderiza y publica
con los comandos de ARBOL-MODELOS y reinicia Vite tras cambiar el manifiesto;
sin assets publicados o ante un fallo de carga, conserva vuelo 2D y destello.


### Preparación de movimientos y presentación USUM (01/12/2026, DEC-120)

Traduce los avisos `-singleturn` de Pico Cañón, Coraza Trampa, Capa Mágica y
Robo. Conserva los avisos de Protección, Aguante y Puño Certero y traduce los
restantes efectos de un turno presentes en el pool mediante su nombre español.
No anuncies `Roost`: comunica solo la pérdida temporal de Volador, mientras
que `-heal` ya anuncia la recuperación. La quemadura por contacto de Pico Cañón
llega como `-status|…|brn` y usa el mensaje compartido de quemadura.
Verifica la frase de calentamiento con la ROM antes de acreditarla como oficial.

Pinta el contorno después de rasterizar la tinta a resolución física final:
cuatro desplazamientos de un píxel físico, preservando los huecos interiores.
No comprimas texto en horizontal para cumplir `maxWidth`: abrevia con elipsis
en los huecos limitados y conserva el contenido completo en la capa accesible. Redistribuye la fila
de movimientos: tipo de 50 × 20 desde x=8, PP desde x=62 y categoría de
36 × 12 desde x=130 (atlas de 36 × 36, filas de 12 px). Reserva los 62 px
naturales de «PP 32/32», con 4 px tras el tipo y 6 px antes de la categoría.
Usa íntegra `Battle_Megashinka_g.png`: el original ya lleva «MEGAEVOLUCIÓN»
en español. No tapes ni reescribas ese rótulo con CSS o `UsumText`: el fondo
superpuesto produce un parche visible. No necesita inpainting ni otra textura. En el HUD,
abrevia con elipsis el nombre que exceda el hueco; conserva el nombre completo
en el texto accesible, sin invadir género o nivel.

Construye el iris con un solo path `evenodd` y un grupo visible que contenga
la silueta y la bola central. Anima únicamente ese grupo, sin transformar
`mask` o `clipPath` dentro de `defs`. Conserva cierre de 1050 ms, apertura de
450 ms, división por velocidad y supresión con movimiento reducido. Usa una
escala mínima de 0,001 y un exterior grande para mantener negro el campo al
cerrarse sin degenerar el path. Sitúa el lanzamiento rival desde (366, 106)
en coordenadas del campo: calcula los desplazamientos respecto al centro de
cada Pokémon para que el origen no dependa de su encuadre.

Reutiliza `MoveList` y `DetailTrigger` en Hoy del Árbol. Activa los PP opcionales
y proporciona `BattleDescriptions` de Gen 7 a toda la pantalla, incluidos los
portales de fichas. Obtén tipo, categoría, potencia, precisión y PP del mismo
modelo de tarjeta con el dex del Árbol. Conserva únicamente la marca beta de
la cabecera; elimina el aviso de guardado local del rival.

Configura el tema de `TodayHeader` mediante variables de superficie, hover,
pulsado y tinta. Desactiva su textura de placa con `--plate-texture: none`.
La tinta `#e9c46a` sobre superficies `#1d3326`, `#27492f` y `#285533` mantiene
contraste AA en reposo, hover y pulsado; conserva el foco visible. Los valores
por defecto y la textura del PWT se mantienen en el componente compartido.


### Ventanas compartidas del Árbol (01/12/2026)

Propaga `OverlayTheme` con valor `arbol` desde Hoy, `AppMenu.headerVariant` y
`BattleScreen` de generación 7. Publica `data-theme="arbol"` en cada superficie
compartida (`Modal`, `Dialog`, `HistoryDialog` y `DetailPopover`), también cuando
se monte en un portal: el contexto de React atraviesa el portal, la herencia CSS
del contenedor de origen no. No cambies el tema de `body` ni dupliques ventanas;
ambas alternativas acoplan el PWT al ciclo de vida de otra pantalla.

Limita `overlayTheme.css` a superficies que declaren ese atributo. Usa fondos
verdes lisos, bordes redondeados, títulos amarillos y tipografía de sistema.
Suprime las texturas y recortes de las placas solo dentro de esas superficies.
Conserva las clases, estilos y variables por defecto del PWT cuando el contexto
no tenga valor. La velocidad de combate se cambia con su botón directo; no abre
un panel. Cuenta, historial, estadísticas/rankings/amigos, ajustes, ayuda y borrar
datos comparten el tema, igual que registro, sonido, rendirse y salir del combate.

Usa `#285533` para selecciones con amarillo `#e9c46a`: el verde `#2f6b3a` no
alcanza 4,5:1 con ese amarillo. Usa borde `#668f6c` sobre `#1d3326` en controles
para superar 3:1. Conserva el foco amarillo visible y permite envolver opciones
y controles de música en ventanas estrechas. Verifica los contrastes y la
propagación en portales con `OverlayTheme.test.tsx`; verifica la selección de
tema en `AppMenu`, `ArbolScreen` y `BattleScreen.usum`.
