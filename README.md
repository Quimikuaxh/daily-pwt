# Daily PWT

Reto diario de combate Pokémon. Cada día, todos los jugadores se enfrentan al mismo entrenador, elegido entre los del Pokémon World Tournament (PWT) de Pokémon Negro 2 / Blanco 2, con su equipo definido en el PWT. Mecánicas de Generación 5, todos los Pokémon a Nv. 50, combate 6 contra 6.

Es un **proyecto de fans, no oficial**. Ver [Aviso legal](#aviso-legal).

Sitio 100 % estático: no tiene backend, cuentas ni persistencia de datos de usuario.

## Estado y alcance

El desarrollo se divide en tres fases (detalle en [docs/PRD.md](docs/PRD.md) §0 y §13 y en [docs/PENDIENTE.md](docs/PENDIENTE.md)).

| Fase | Contenido |
|---|---|
| F1 (hecha) | Reto diario determinista; 6 entrenadores (Brock, Misty, Camila, Plubio, Rojo, Máximo) con 9 variantes de equipo; pool del jugador (sets de Smogon Gen 5 y de los rivales); combate 6 contra 6 con IA heurística; pantalla Hoy, combate (con intro, mensajes uno a uno e historial a demanda) y resultado, con el estilo de los menús de N2/B2 y del PWT. |
| F2 (datos hechos; falta fijar `LAUNCH_DATE` y calibrar la dificultad) | Roster completo de 53 entrenadores (46 líderes y 7 campeones) con sus 99 variantes (594 sets, todos verificados con ≥ 2 fuentes), todos barajados juntos en la bolsa; pool del jugador con los sets de los 53 rivales y Smogon; sprites de todos los entrenadores y especies; validación de datos (`npm run validate:data`) y CI. |
| F3 | Combate oficial único y prácticas, reanudar partida, estadísticas, compartir, pantallas Ayuda y Ajustes. |
| F4 (en desarrollo, rama `feature/cuentas`) | Cuentas opcionales con Google (Supabase), historial y rachas en la cuenta, puntos del día, rankings y amigos ([docs/REQUISITOS-F4.md](docs/REQUISITOS-F4.md)). |

En F1 no hay límite de un combate oficial al día ni persistencia: un mismo reto admite combates ilimitados.

Fecha de lanzamiento (`#1`): 2026-10-24 (ver [Configuración](#lanzamiento-launch_date)).

## Daily Battle Tree (beta)

Con una cuenta autorizada para la beta, en «Modos de juego» elige «Daily Battle Tree (beta)», o abre `?modo=arbol`. Sin autorización, sesión o nube, la entrada se oculta y el enlace presenta Hoy del PWT. Selecciona «Sacar primero» y empieza el combate oficial. Puedes desplegar el equipo rival y consultar movimientos, objetos y habilidades antes de jugar. En combate, «Luchar» ofrece Megaevolución o Movimiento Z cuando el motor permite usarlos; selecciona la opción y después el movimiento.

Hay un oficial por día de Madrid, con reanudación al recargar o salir, y prácticas ilimitadas después del oficial. El oficial y su historial se guardan **solo en este navegador**, incluso con cuenta, bajo `daily-pwt:v1:arbol`; el PWT conserva sus claves y su reto. La beta tiene Hoy y Resultado con la paleta aprobada del Árbol; el combate usa la presentación del PWT hasta la entrega USUM (K4). La rotación pública queda pendiente de fecha y patrón aprobados.

### Conceder y retirar acceso beta

Aplica `supabase/migrations/20261130000000_pwt_beta_acceso.sql` antes de desplegar el cliente. Ejecuta las concesiones desde el
SQL Editor de Supabase o la Management API con permisos administrativos. La cuenta debe existir en `auth.users`:

```sql
-- Conceder por correo de la cuenta; repetir no duplica el acceso.
insert into pwt.pwt_beta_access (user_id, mode, note)
select id, 'arbol', 'Betatester autorizado' from auth.users
where lower(email) = lower('persona@example.com')
on conflict (user_id, mode) do nothing;

-- Consultar antes de retirar; comprueba el correo y el modo.
select u.email, b.mode, b.granted_at
from pwt.pwt_beta_access b join auth.users u on u.id = b.user_id
where lower(u.email) = lower('persona@example.com') and b.mode = 'arbol';

-- Retirar solo ese modo de esa cuenta.
delete from pwt.pwt_beta_access b using auth.users u
where b.user_id = u.id and lower(u.email) = lower('persona@example.com') and b.mode = 'arbol';
```

Comprueba que la concesión afecta a una fila (cero indica que el correo no corresponde a una cuenta). Recarga la web después
de conceder o retirar: el cliente consulta los modos una vez al abrir la cuenta y no los persiste. El cliente solo puede leer su
columna `mode`, con RLS sobre sus filas; no puede conceder, modificar ni retirar acceso. La lista controla la visibilidad de la
beta; su código diferido sigue siendo descargable.

Para maquetas y e2e, desarrollo (`npm run dev`) y builds con `VITE_TEST_HOOKS=1` abren la beta sin cuenta.
Añade `&betaAccess=denied` a `?modo=arbol` para simular una cuenta sin acceso. En producción sin ganchos se ignora ese parámetro.

## Campañas Nuzlocke

Abre «Modos de juego» y elige «Nuzlocke de Hoenn» (Esmeralda) o «Nuzlocke de Teselia» (Negro 2 y Blanco 2). No hace falta una URL de prueba para Teselia.

En el editor de movimientos de Teselia, usa las flechas bajo «Puede aprender» para subir o bajar una fila con clic o toque. También funciona la rueda del ratón. Puedes seguir recorriendo la lista y elegir otro movimiento hasta que pulses el que quieres sustituir. La Mochila y el Canje de PB de Teselia usan las mismas flechas cuando hay más filas de las que caben.

La Torre Batalla está en «Modos de juego». Antes de empezar la serie, arrastra las fichas para reordenar el equipo o selecciona Mover. Abre Datos para consultar los movimientos y objetos asignados. Entre rondas verás el siguiente rival y podrás volver a Hoy para continuar más tarde. El juego guarda también el combate en curso y restaura el equipo al empezar cada ronda. Al ganar los siete combates sale la pantalla de victoria, con los rivales vencidos en el escenario del PWT y tu equipo. Desde ahí, «Seguir con este equipo» sortea la siguiente serie con rivales que no han salido en la racha y «Nueva serie» empieza de cero. Tras siete series, los 4 líderes que quedan forman la serie final; al vencer a los 53 sale la victoria de la Torre completada. Perder un combate acaba con la racha.

En las pantallas de equipo (combate del daily, Torre y lockes; Equipo y PC y Liga de los lockes), un icono junto al Pokémon indica que lleva objeto. Con Ilusión, el combate presenta al Pokémon como el último de su equipo hasta que se rompe; Datos muestra siempre el real.

En los lockes, la Tienda sigue abierta tras el octavo gimnasio hasta que se pulsa Continuar hacia la Liga; al preparar la Liga entran los seis en el equipo aunque el último gimnasio admitiera menos. El editor de movimientos de Teselia indica el tipo del movimiento señalado. Los rivales de los lockes llevan el sexo del juego original (en Hoenn, calculado con la regla de Esmeralda); en Hoenn los reclutas reciben sexo al reclutarlos y la caja de PS lo muestra.

En «Datos → Información» de Teselia se ven las evoluciones y sus requisitos. Al ganar un gimnasio de Hoenn o Teselia, confirma el aviso para ver la ruta si el nuevo tramo incorpora objetos o MT/MO.

En combate, pulsa el nombre del objeto equipado en «Pokémon → Datos» para consultar su efecto. En Hoenn aparece en la pestaña «Estadísticas». La ficha se cierra al pulsar fuera o con Escape.

Solo hay una partida de campaña por navegador o cuenta. «En curso · Medallas n/8» o «En curso · Liga» identifica la guardada; con cuenta aparece cuando su estado está cargado. Empezar la otra campaña pide confirmar la pérdida de la anterior, salvo si ya está perdida. La sustitución se guarda al aceptar la dificultad.

El kit, el catálogo de rivales y la progresión de Teselia se cargan en un bloque separado mediante `import()`; el calendario y los objetos se importan desde las reglas comunes de campaña (`rules.ts`). El indicador de «En curso» usa los ocho gimnasios que tienen las dos campañas antes de la Liga, así que el menú no importa ningún catálogo ni kit en el bloque del reto diario.

## Requisitos

- Node.js `>=22.12.0` (campo `engines` de `package.json`).
- npm (se incluye `package-lock.json`).
- Para los tests e2e: navegadores de Playwright (ver [Tests e2e](#tests-e2e)).

## Instalación

```sh
npm install
```

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo de Vite. |
| `npm run build` | Comprueba tipos (`tsc -b`) y genera el sitio estático en `dist/`. |
| `npm run preview` | Sirve `dist/` con `vite preview` para probar el build. |
| `npm run gen:icons` | Regenera los iconos PNG y la imagen de vista previa `public/og.png` (ver «Buscadores y vista previa»). |
| `npm test` | Tests unitarios y de componentes con Vitest (una pasada). |
| `npm run test:watch` | Vitest en modo interactivo. |
| `npm run test:e2e` | Tests end-to-end con Playwright. |
| `npm run test:e2e:install` | Instala los navegadores de Playwright necesarios (chromium y webkit). |
| `npm run lint` | ESLint sobre el proyecto. |
| `npm run vis` | Capturas de verificación visual (ver [Capturas visuales](#capturas-visuales)). |
| `npm run gen` | Regenera los datos precalculados: `gen:names`, `gen:dex` y `gen:player-sets`. |
| `npm run gen:names` | Genera `src/generated/names-es.json` (nombres en español). |
| `npm run gen:arbol-names -- --offline [--check]` | Regenera o comprueba los nombres, descripciones USUM y dex Gen 7 en `src/generated/arbol/`, desde fuentes versionadas; no necesita red ni caché. Ver [Daily Battle Tree](docs/ARBOL-BATALLA.md#35-textos-y-dex-gen-7-x3). |
| `npm run gen:arbol-sprites -- [--offline]` | Genera sprites Gen 7 (megas y Alola), cajas, hoja/índice de menú, objetos nuevos y retratos del Árbol; manifiesto y pendientes propios. Con red rellena caché; offline procesa originales existentes. Requiere ImageMagick para Lanturn. Ver [recursos del Árbol](docs/ARBOL-BATALLA.md#39-generación-de-sprites-iconos-y-gritos-x4a). |
| `npm run gen:arbol-cries -- [--offline]` | Añade los gritos del Árbol ausentes del PWT en AAC, con índice y manifiesto adicionales; conserva el índice PWT. Requiere ffmpeg/ffprobe. Ejecutar después de los sprites. No descarga música. |
| `npm run gen:arbol-player-sets -- --offline [--check]` | Genera o comprueba el pool del jugador Gen 7 y su informe de EV, descartes y sinergia desde las capturas versionadas de X1. Ver [pool del jugador](docs/ARBOL-BATALLA.md#37-pool-del-jugador-x2). |
| `npm run gen:arbol-contrast -- --offline [--check]` | Compara los textos Gen 7 con las capturas versionadas de WikiDex y regenera o verifica el informe de diferencias. Conserva los textos USUM. Ver [contraste de textos](docs/ARBOL-BATALLA.md#36-contraste-de-textos-x3). |
| `npm run gen:dex` | Genera `src/generated/dex-gen5.json` (especies, movimientos y tabla de tipos Gen 5). |
| `npm run gen:smogon` | Descarga los sets de Smogon Gen 5 (individuales) a `data/smogon/` (requiere red; el resultado se versiona). |
| `npm run gen:player-sets` | Genera `data/player-sets.json` (pool del jugador) desde `data/smogon/` y `data/trainers.json`, y `data/smogon/discarded.json`. Sin red. |
| `npm run gen:ui-index` | Genera `src/generated/battle-ui-images.json` (gráficos de interfaz que se precargan desde Hoy). |
| `npm run gen:emerald-ui -- RUTA_POKEEMERALD [--comprobar]` | Recursos de Pokémon Esmeralda desde el decompilado de pret (ver «Recursos de Esmeralda»). Necesita Python 3.10 y Pillow 10. |
| `npm run gen:n2b2-ui [-- RUTA_ROM]` | Piezas de interfaz de la locke de N2/B2 en `public/ui/n2b2/`: de las hojas de `scripts/.cache/n2b2-ui/`, el mapa de Teselia, la ventana, las barras, la franja de título, las medallas, la Ficha de Entrenador (sin el rótulo inglés) y su estuche y los fondos de caja; con la ROM de Negro 2 (no se copia ni se versiona), también el PC (pantalla de cajas, flechas y mano). Ver ARQUITECTURA, DEC-105. Necesita Python 3.10 y Pillow 10. |
| `npm run gen:usum-ui -- RUTA_ROM` | Texturas de la interfaz de combate de Ultrasol / Ultraluna (Daily Battle Tree) desde la ROM descifrada (no se copia ni se versiona) a `scripts/.cache/arbol/usum-ui/`, con su índice. Ver ARQUITECTURA, DEC-112. Necesita Python 3.10 y Pillow 10. |
| `npm run gen:usum-field -- RUTA_ROM` | Escenario de combate del Árbol de Combate (tres variantes y sus capas próximas/lejanas N/F, inventario y luces) desde la ROM de USUM a glTF en `scripts/.cache/arbol/field/`. Ver ARQUITECTURA, DEC-113. Necesita Python 3.10 y Pillow 10. |
| `npm run gen:usum-font -- RUTA_ROM` | Fuentes de USUM (general, combate y números) desde la ROM a hojas de glifos con su tabla en `scripts/.cache/arbol/usum-font/`. Ver ARQUITECTURA, DEC-114. Necesita Python 3.10 y Pillow 10. |
| `npm run gen:usum-relabel` | Atlas del menú principal de combate de USUM con BOLSA → RIVAL y HUIR → RENDIRSE (`Battle_MainButton_All_mmj_diario.png`); antes, `gen:usum-ui`. Ver ARQUITECTURA, DEC-114. Necesita Pillow, NumPy y OpenCV. |
| `npm run gen:usum-assets [-- --comprobar]` | Copia a `public/ui/usum/` (versionado) las piezas de USUM que usan las pantallas del Árbol (interfaz, iconos de tipo, fuentes, renders del escenario) y las ilustraciones VS de los 23 rivales (WikiDex, se bajan a la caché la primera vez; las de Máximo, Magno y Aquiles las hace antes `scripts/rom/roza_vs.py`), con `manifest.json` (origen y SHA-256). Antes, los demás `gen:usum-*` y `gen:arbol-field`. Para leer una caché de otro worktree sin escribir en ella, antepón `USUM_ASSET_CACHE=/ruta/scripts/.cache/arbol`. Ver ARQUITECTURA, DEC-114. |
| `npm run gen:arbol-field [-- variante ...]` | Renderiza esas variantes con three.js en Chromium (Playwright) a `scripts/.cache/arbol/field/<variante>.png`, con la cámara y el tono de `data/arbol/field-render.json`; al renderizar las tres genera también `propuesta-dia.png`. No publica los resultados. La muestra de modelos de día y su comparativa se preparan con los comandos de DEC-113; `render-arbol-models.mjs --output RUTA` permite aislar esa muestra. Necesita red (three.js de jsDelivr). Ver DEC-113. |
| `npm run gen:trainer-side` | Sprites de mapa de pie de lado de los entrenadores (escenario previo a la pancarta VS): recorta las celdas de `data/trainer-side-sprites.json` de las hojas de The Spriters Resource vía Internet Archive. Necesita red. |
| `npm run gen:vs-logo` | Dibuja el logo «VS.» de la pancarta en pixel art (`public/ui/battle/vs-logo.png`); sin dependencias. |
| `npm run gen:trainer-vs` | Retratos de la pancarta VS: último fotograma de cada gif de entrenador (y del sprite de frente de Nate y Rosa) recortado por arriba, en `<sprite>-vs.png`. Necesita `ffmpeg`/`ffprobe`. |
| `npm run validate:data` | Valida `data/*.json`, `src/generated/` y los sprites (PRD §8.3; ver [Validación de datos](#validación-de-datos-y-ci)). Sin red ni `scripts/.cache`; sale con código 1 si hay algún problema. |
| `npm run gen:pwt-raw` / `npm run gen:pwt` | Extraen los equipos del PWT de Bulbapedia, Serebii y WikiDex y los fusionan (ver [docs/F2-DATOS.md](docs/F2-DATOS.md)). `npm run gen:pwt -- --write` además escribe `data/trainers.json`. |
| `npm run gen:sprites` | Descarga a `public/sprites/` los sprites que falten (requiere red). |
| `npm run gen:ui` | Descarga y recorta a `public/ui/` los gráficos de interfaz de N2/B2 (`--force` los rehace todos). Requiere red. |
| `npm run gen:audio` | Codifica a `public/audio/` la música (OST de N2/B2, se descarga) y los efectos de sonido (ZIP descargado a mano) y escribe `src/generated/audio-index.json` (`--force` los rehace todos). Requiere `ffmpeg`, `ffprobe` y `unzip`. Ver «Sonido». |
| `npm run gen:cries` | Baja de Pokémon Showdown los gritos de las especies del juego (rivales y pool del jugador), los codifica a `public/audio/cries/<spriteId>.m4a` y escribe `src/generated/cries-index.json`. Requiere `ffmpeg` y `ffprobe`. Desde la nube Showdown está bloqueado: se lanza en local. Lo ya convertido no se vuelve a bajar. Ver «Sonido». |
| `npm run gen:item-icons` | Baja del repositorio de sprites de PokeAPI (`sprites/items/<slug>.png`) los iconos de la bolsa de los objetos que llevan los sets del juego, a `public/sprites/items/<id>.png` (ficha del objeto de los paneles laterales). Necesita red; lo ya bajado no se vuelve a bajar. `validate:data` comprueba que no falte ninguno. |

`gen:sprites`, `gen:ui`, `gen:audio`, `gen:pwt-raw` y `gen:pwt` no forman parte de `npm run gen`. Tras cargar o cambiar entrenadores: `npm run gen:pwt -- --write`, `npm run gen`, `npm run gen:sprites` (si faltan sprites), `npm run gen:sprite-boxes`, `gen:icon-index`, `gen:descriptions`, `gen:ui-index` (si cambian sprites o especies), `gen:trainer-vs` (si cambian sprites de entrenador) y `npm run validate:data`.

## Validación de datos y CI

`npm run validate:data` (`scripts/validate-data.mjs`) ejecuta las comprobaciones de PRD §8.3 sin red: 53 entrenadores del roster con ≥ 1 variante (líderes ≥ 2: regional y Mundial; los 46 tienen 2), 6 Pokémon por variante, especies, movimientos (aprendibles), habilidades (de la especie) y objetos de Gen 5, nada prohibido por el PWT, ids únicos, nombres en español, IV por categoría, pool del jugador, calendario y sprites existentes. Imprime el informe de cobertura (sets `verified: false`, entrenadores sin variantes).

`.github/workflows/ci.yml` (pull requests, push a ramas distintas de `main` y requisito previo del despliegue) ejecuta `npm ci`, `validate:data`, `npm test`, `npx tsc -b`, `npm run lint` y `npm run build`. El Playwright completo no corre en CI (en local son ~7 min con 4 workers; en CI pasaría de 10 min y es sensible a la carga): se lanza en local antes de hacer merge. En CI solo corre un humo en Chromium (job `e2e-smoke`, casos `@smoke`); el navegador se guarda en caché y las dependencias de sistema (apt) se instalan aparte con reintentos y sin bloquear el job si los espejos de Ubuntu no responden.

## Construcción y despliegue

```sh
npm run build
```

Genera `dist/`: HTML, JS, CSS, fuentes y sprites, con rutas relativas (`base: './'`). Puede copiarse a cualquier servidor de ficheros estáticos.

El build de producción no incluye los ganchos de prueba (ver [Ganchos de prueba](#ganchos-de-prueba)).

### Jugar sin conexión (service worker)

El build genera `sw.js` (`vite-plugin-pwa`, configurado en `vite.config.ts`; DEC-123), `offline-packs.json` y `version.json` (identificador del build, que la web consulta antes de empezar un combate; DEC-138). En la primera visita con red el
service worker guarda el paquete base (código de todos los modos, `public/ui/`, efectos y fuentes; unos 18 MB). Sprites, música y gritos se
guardan al verlos (caché `daily-pwt-recursos`, `src/offline/cacheName.ts`), y además:

- **Reto diario y Árbol:** al abrir el reto de hoy con red se guarda solo (`src/offline/dailyOffline.ts`). Nunca los días siguientes.
- **Campañas y Torre:** «Preparar sin conexión» en Modos de juego descarga su paquete. Qué ficheros lleva cada uno lo decide
  `scripts/lib/offline-packs.mjs` (grupos de carpetas de `public/`); el manifiesto se calcula en cada build, así que un sprite o una pista
  nueva entra sola. Un modo nuevo con recursos propios se añade a `PACKS` de ese fichero. Pulsar la casilla de un modo ya preparado
  ofrece borrar su descarga (`deletePack`): quita sus ficheros salvo los que usan otro modo preparado o el reto de hoy; las partidas no se tocan.
- **Con cuenta:** sin red se sigue jugando con lo guardado en el dispositivo y se sube al volver la red (`src/cloud/campaign.ts`). Si la
  web se abre ya sin red, la sesión de Google de ese navegador sigue abierta sobre lo guardado (`Account.openOffline`) y se abre de verdad
  al volver la red. Con red, al abrir la web se bajan en segundo plano la campaña y la Torre de la cuenta, para tenerlas al día (DEC-124).
- **Versión nueva:** se descarga sola y entra al volver a abrir la web; la pestaña abierta no se recarga. Lo guardado (sprites, música,
  gritos) se compara con la huella de cada fichero en `offline-packs.json` al abrir la web con red, y lo que haya cambiado se vuelve a
  descargar solo; un modo preparado con ficheros nuevos vuelve a enseñar ⬇ con lo que pesan solo esos y baja solo esos.

Todo esto solo con un service worker activo (`src/offline/serviceWorkerReady.ts`): sin él no se descarga nada de más. Mientras se
instala, la columna «Sin conexión» sale en gris; si no puede haberlo (registro fallido o bloqueado), no sale. En `npm run dev` no hay service worker: se prueba con `npm run build && npm run preview`. Los e2e lo bloquean
(`serviceWorkers: 'block'` en `playwright.config.ts`) salvo `e2e/offline.spec.ts`.

### GitHub Pages

`.github/workflows/deploy.yml` valida (job `validate`, el de `ci.yml`), construye y publica `dist/` en GitHub Pages en cada push a `main` (también se puede lanzar a mano desde la pestaña Actions). Como las rutas son relativas, funciona bajo `https://<usuario>.github.io/daily-pwt/` sin configurar `base`.

Configuración única del repositorio: Settings > Pages > Source = **GitHub Actions**.

### Buscadores y vista previa (SEO)

- `index.html` lleva el título y la descripción con las palabras que se buscan, la URL canónica, Open Graph y Twitter (imagen `public/og.png` de 1200 × 630 al compartir el enlace), datos estructurados (`VideoGame`, JSON-LD), iconos y `manifest.webmanifest`. Las URL de la canónica, Open Graph y JSON-LD son absolutas (`SITE_URL`): si cambia el dominio, se cambian ahí y en `public/sitemap.xml`.
- Dentro de `#root` va un texto de presentación que leen los buscadores sin ejecutar JavaScript; React lo sustituye al montar. Solo se ve si la aplicación tarda más de 1,5 s o no carga.
- `npm run gen:icons` regenera desde `public/favicon.svg` los iconos PNG (`favicon-32`, `apple-touch-icon`, `icon-192`, `icon-512`) y `public/og.png` (plantilla `scripts/og/og.html` con la captura `scripts/og/combate.png`). Usa el Chromium de Playwright, sin red.
- **Google Search Console** (lo hace Jose con su cuenta): añadir la propiedad «Prefijo de URL» `https://quimikuaxh.github.io/daily-pwt/`, verificarla con la etiqueta `<meta name="google-site-verification">` (se pone en el `<head>` de `index.html` y se despliega), enviar el sitemap `sitemap.xml` y pedir la indexación de la portada. El `robots.txt` tendría que estar en la raíz del dominio (`quimikuaxh.github.io`), fuera de este repositorio; no hace falta para indexar.

Las acciones de los workflows van en versiones que corren en Node 24 (`checkout@v7`, `setup-node@v7`, `upload-artifact@v7`, `upload-pages-artifact@v5`, `deploy-pages@v5`; 29/10/2026): con las anteriores GitHub avisaba de que Node 20 está obsoleto. El proyecto usa Node 22 (`engines` y `node-version`).

### Cuentas y rankings (Supabase, F4)

Opcional: sin configurar, el juego funciona entero en local (sin cuentas ni rankings). Usa el proyecto de Supabase de claude-test, con todo lo de daily-pwt en el esquema `pwt` ([DEC-63](docs/ARQUITECTURA.md)).

1. En el proyecto de Supabase:
   - Authentication → Providers → **Google** activado con el ID y el secreto del cliente OAuth. El login usa el botón oficial de Google y `signInWithIdToken` ([DEC-70](docs/ARQUITECTURA.md)): en Google Cloud, el cliente necesita en «Orígenes de JavaScript autorizados» `https://quimikuaxh.github.io`, `http://localhost` y `http://localhost:5173`; no necesita URI de redirección ni el dominio de Supabase. El ID del cliente está en `src/cloud/config.ts` (`GOOGLE_CLIENT_ID`). En «Pantalla de consentimiento → Marca», la política de privacidad es `https://quimikuaxh.github.io/daily-pwt/privacidad.html` (`public/privacidad.html`, enlazada desde Ayuda); si cambia lo que se guarda, se actualiza a la vez.
   - Authentication → Sign In / Providers: proveedor **Email desactivado** (si no, cualquiera crearía cuentas con tick sin Google) y **Allow anonymous sign-ins** activado (la sesión anónima hace contar el oficial sin cuenta en la media del día; al entrar con Google, lo jugado pasa a la cuenta con un código de un solo uso). «Enable manual linking» no hace falta.
   - Database → Extensions: **pg_cron** activada (cierre del día cada hora y liberación diaria de los nombres de jugadores sin cuenta inactivos 30 días).
   - SQL Editor: ejecutar las migraciones de `supabase/migrations/` en orden de nombre (cada una se puede volver a ejecutar; crean lo que falte y redefinen las funciones). Con `pg_cron` activada, programa `pwt-close-days` y `pwt-release-nicknames`; si se activa después, volver a ejecutarla.
   - Project Settings → API → **Exposed schemas**: añadir `pwt`.
2. En local: copiar `.env.example` a `.env.local` y rellenar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (Project Settings → API). Los e2e (`playwright.config.ts`) construyen siempre sin estas variables: no usan Supabase aunque exista `.env.local`.
3. En GitHub: secretos del repositorio `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions); `deploy.yml` los pasa al build.

### Aviso por Discord (Supabase, F4)

Opcional ([DEC-77](docs/ARQUITECTURA.md), RF-115 a RF-119): con cuenta, un bot manda un privado por Discord a la hora que elige el jugador si aún no ha empezado el oficial del día. Sin configurar, el apartado de Cuenta da error al conectar; el resto del juego no cambia. `<ref>` es el identificador del proyecto de Supabase (el de `https://<ref>.supabase.co`).

1. **Aplicación de Discord** ([portal de desarrolladores](https://discord.com/developers/applications)) → «New Application», «Daily PWT».
   - General Information: copiar **Application ID** (`DISCORD_CLIENT_ID`).
   - OAuth2: «Reset Secret» y copiar el **Client Secret** (`DISCORD_CLIENT_SECRET`); en «Redirects», añadir `https://<ref>.supabase.co/functions/v1/pwt-discord`.
   - Bot: «Reset Token» y copiar el **token** (`DISCORD_BOT_TOKEN`); desactivar «Public Bot» (así nadie lo mete en otros servidores) y dejar desactivado «Requires OAuth2 Code Grant». No hace falta ningún «Privileged Gateway Intent».
2. **Servidor del juego**: en Discord, «+» → «Crear el mío» → «Daily PWT». Con el modo desarrollador (Ajustes de usuario → Avanzado), clic derecho en el servidor → «Copiar ID del servidor» (`DISCORD_GUILD_ID`). Meter el bot con `https://discord.com/oauth2/authorize?client_id=<DISCORD_CLIENT_ID>&scope=bot&permissions=1` (permiso «Crear invitación», el que pide meter a los jugadores).
3. **Supabase**:
   - Database → Extensions: activar **pg_net** (con pg_cron, que ya estaba).
   - SQL Editor: ejecutar `supabase/migrations/20261103000000_pwt_aviso_discord.sql` y `20261126000000_pwt_discord_link_check.sql` (la función la necesita para comprobar el `state`; sin ella toda vinculación vuelve con `?discord=error`). La primera programa `pwt-discord-reminders` cada 15 minutos) y guardar en Vault la dirección de la función y un secreto inventado (p. ej. `openssl rand -hex 32`):
     ```sql
     select vault.create_secret('https://<ref>.supabase.co/functions/v1/pwt-discord', 'pwt_discord_url');
     select vault.create_secret('<secreto>', 'pwt_discord_cron_secret');
     ```
   - Edge Functions → Secrets: `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `PWT_DISCORD_CRON_SECRET` (el mismo `<secreto>`) y `PWT_SITE_URL` = `https://quimikuaxh.github.io/daily-pwt/`. `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` ya los pone Supabase.
   - Desplegar la función (sin JWT: Discord vuelve a ella sin sesión y `pg_cron` llama con su secreto; también lo dice `supabase/config.toml`):
     ```sh
     npx supabase login
     npx supabase functions deploy pwt-discord --no-verify-jwt --project-ref <ref>
     ```
4. Probar: con cuenta, Cuenta → «Conectar Discord» (llega la bienvenida); poner la hora en la media hora siguiente y esperar el aviso. Lo que hace cada llamada sale en Edge Functions → `pwt-discord` → Logs, y la tarea en `select * from cron.job_run_details order by start_time desc limit 5`.

### Supabase en local

Copia de Supabase en tu equipo (Docker) para probar cuentas, rankings, historial y repeticiones sin tocar producción. `npm run dev` la usa en cuanto existe `.env.development.local`, que manda sobre `.env.local` (producción) solo en desarrollo; el build y el despliegue no la leen.

```sh
npx supabase start          # arranca (la primera vez descarga 2-3 GB de imágenes) y aplica supabase/migrations/ en orden
npx supabase status         # direcciones: API http://127.0.0.1:54321, panel (Studio) http://127.0.0.1:54323
npx supabase db reset       # borra los datos y vuelve a aplicar las migraciones
npx supabase stop           # para los contenedores (conserva los datos)
```

1. Tras el primer `start`, crear `.env.development.local` (ignorado por git) con `VITE_SUPABASE_URL=http://127.0.0.1:54321` y `VITE_SUPABASE_ANON_KEY=` la clave `ANON_KEY` de `npx supabase status -o env`. Sin este fichero, `npm run dev` usa producción.
2. Login con Google en local: `supabase/.env` (ignorado por git) con `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` y `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` (los del cliente OAuth de producción), y abrir la web en `http://localhost:5173` (no en `127.0.0.1`: el botón de Google solo funciona en los orígenes autorizados). Sin esto, en local se juega sin cuenta (sesión anónima) igual.
3. La configuración local está en `supabase/config.toml` (sesiones anónimas, esquema `pwt` publicado, Google, redirección a `http://localhost:5173/`). Producción no la lee: se configura en su panel.

La clave `anon` es pública por diseño: las tablas tienen RLS sin políticas y el cliente solo puede llamar a las funciones de la API del esquema `pwt`, que comprueban quién llama.

## Estructura

```
daily-pwt/
  data/                      Datos editables: trainers.json, player-sets.json, names-es-overrides.json
  docs/                      PRD, requisitos, arquitectura, plan de pruebas, pendientes
  e2e/                       Tests Playwright (*.spec.ts, pages/, support.ts)
  public/sprites/            Sprites versionados: pokemon/{front,back}/<id>.gif, trainers/<id>.gif y <id>-mini.png
  public/ui/                 Gráficos de interfaz de N2/B2 versionados (ver más abajo)
  scripts/                   Generadores y descargas (build-*.mjs, fetch-sprites.mjs, fetch-ui-assets.mjs, capture-vis.mjs)
    lib/                     Utilidades compartidas de los scripts
    .cache/                  CSV de PokeAPI descargados (ignorado por git)
  src/
    core/                    Lógica pura del reto diario (sin React, DOM ni reloj): fechas, PRNG, equipos, LAUNCH_DATE
    battle/                  Motor de combate (Web Worker con @pkmn/sim), IA rival, traducción del registro
    storage/                 Progreso guardado: interfaz GameStore y LocalStorageStore (oficial del día, decisiones para reanudar)
    cloud/                   Cuentas (F4): sesión, caché de la cuenta y envío del oficial a Supabase (cola en el navegador)
    replay/                  Repeticiones (F5): grabación de los pasos del oficial, compresión y reproductor sin worker
    ui/                      Componentes de Hoy, Combate y Resultado
    generated/              Datos precalculados (no editar a mano)
    i18n/es.ts               Textos de la interfaz
    config.ts                Reexporta LAUNCH_DATE y define MAX_TURNS (300)
    testHooks.ts             Ganchos de prueba ?date=, ?seed=, ?ai=, ?trainer=, ?variant=
  supabase/migrations/       Esquema `pwt` de Supabase (F4): tablas, funciones de la API, cierre del día
```

## Combate (cómo se juega)

- El combate sigue la pantalla de Pokémon Negro 2 / Blanco 2: arriba la batalla, abajo la pantalla táctil (Luchar, Cambiar, Rendirse y **Rival**: en el PWT no hay objetos, así que el hueco de la Mochila abre el equipo del rival para consultar sus Datos, con PS en porcentaje y solo los PP máximos). Luchar abre los movimientos y Volver regresa al menú.
- **Cambiar** abre la pantalla de equipo (dos pantallas): 6 placas con icono, nombre, nivel, PS y estado. Al elegir un Pokémon salen Cambiar, Datos y Cancelar. **Datos** abre su pantalla de datos con tres páginas (Información, Habilidades y estadísticas, Movimientos): ← → cambian de página, ↑ ↓ de Pokémon y Escape vuelve; también hay botones « », pestañas, ▲ ▼, Volver y Cerrar. En el cambio forzado tras un KO no hay Cancelar ni Volver, pero Datos sigue disponible.
- Al cambiar de Pokémon (el tuyo o el del rival) el entrenador entra, el rayo rojo retira al Pokémon y la Poké Ball lanza el nuevo; respeta la velocidad y `prefers-reduced-motion`.
- Los mensajes salen uno a uno en la caja de texto y avanzan solos. Un toque en la caja, Enter o Espacio los adelanta; en la intro, la salta. **Velocidad** cicla x1, x2 y x4.
- **Registro** abre el historial completo del combate (aparte, a demanda). **Salir** descarta la partida si es una práctica; si es el oficial, queda guardada y se reanuda desde Hoy.
- **Oficial y práctica** (PRD §4.3): en Hoy, «Combate oficial» y «Práctica». Solo hay un oficial por día del reto: queda registrado al empezarlo, salir o recargar lo reanuda en el mismo turno (sin intro) y rendirse es derrota; terminado, el botón queda deshabilitado con el resultado. Un oficial que empieza el día N y acaba pasada la medianoche cuenta para N. La práctica es ilimitada, no cuenta para nada y no se guarda. La etiqueta OFICIAL o PRÁCTICA se ve arriba a la derecha del combate.
- **Ayuda y Ajustes** (DEC-49): iconos de la cabecera de Hoy y de Resultado. Ayuda: cómo se juega, reglas, mecánicas de 5.ª generación, consejos, créditos y aviso legal. Ajustes: velocidad del combate (x1, x2, x4; también con el botón Velocidad del combate), animaciones (Siempre, Según el sistema o Nunca; por defecto Siempre, aunque el sistema tenga «reducir movimiento»), sonido (Activado/Silenciado) y volumen (deslizador, 70 % por defecto) y «Borrar datos locales». El sonido y el volumen también se cambian en combate con el botón Sonido. Los ajustes se guardan en `localStorage`, clave `daily-pwt:settings`. Sin tema claro/oscuro.
- **Marco de consola** (DEC-49): en escritorio, si cabe sin bajar la escala del lienzo (p. ej. 1440×900 o 1920×1080), el combate va dentro de una DS sencilla; en móvil y a 1280×800, sin marco.
- **Sonido** (DEC-57): música del rival en combate (en bucle desde la intro), «Winning in the PWT!» en Resultado si se gana, y efectos de golpe, Poké Ball y debilitado. No suena nada hasta tocar la página o pulsar una tecla. Cada combate descarga solo su pista (2-3 MB) y los efectos. En los E2E no se oye: el Chromium de Playwright no trae AAC.
- **Animaciones de movimientos** (DEC-53): cada movimiento usado se anima a la vez que su mensaje, en píxel y con los colores de su tipo (genéricas por clase y 20 propias). Se desactivan en Ajustes o con «reducir movimiento» del sistema. Se regeneran con `npm run gen:move-fx` si cambian los equipos.
- **Clima** (DEC-48): en el hueco de arriba de la pantalla táctil, con dibujo del clima y, si lo provocó un movimiento, el reloj con los turnos que le quedan.
- **Estado** (DEC-78): la pastilla de arriba de la pantalla táctil (el clima o, sin él, «Estado») abre la pantalla «Estado»: subidas y bajadas de los dos Pokémon en combate (▲/▼ por nivel) con sus efectos, y lo que hay en el campo y en cada lado, con los turnos que quedan. Al pulsar una ficha o una franja, el detalle sale en la caja de mensajes. También en el visor de repeticiones.
- **Estadísticas y compartir** (DEC-47): el botón de barras de la cabecera de Hoy (y de Resultado) abre Estadísticas: jugados, % de victorias y rachas de victorias y de días (actual y máxima), solo con oficiales. Resultado del oficial muestra las cifras actualizadas y **Copiar** (copia el resultado al portapapeles, también en móvil) con un texto sin spoilers: número del reto, resultado, una casilla 🟩/🟥 por Pokémon en el orden del equipo y la racha de victorias.
- **Ver en directo** (DEC-80, RF-111c): en Estadísticas › Amigos, el que está jugando su oficial lleva un punto rojo; con su botón «▶» se le pide verlo, él lo acepta o lo rechaza durante su combate y, aceptado, el mismo botón (con el borde rojo) abre el visor de repeticiones con «EN DIRECTO», que sigue su combate turno a turno.
- **Datos locales** (DEC-43): el progreso vive en `localStorage`, clave `daily-pwt:v1` (un registro por día con rival, variante, resultado, turnos, supervivientes, qué Pokémon cayeron y horas, más las decisiones del combate en curso). Si el navegador no deja guardar, el sitio funciona igual y Hoy avisa de que no se recordará. Para empezar de cero: DevTools → Application → Local Storage → borrar `daily-pwt:v1` (y `daily-pwt:v1:corrupt` si existe), o `localStorage.removeItem('daily-pwt:v1')` en la consola. Borrarlos devuelve el oficial del día; lo mismo hace **Ajustes → Borrar datos locales** (con confirmación), que además borra los ajustes.
- Escala del lienzo: por debajo de x2 ocupa todo el ancho con escala fraccionaria (≈1,4 a 360 px, 1,5 a 400 px) y `image-rendering: pixelated`; desde x2 solo enteros (2 a 1280×800). Con `prefers-reduced-motion` la intro y los cambios no desplazan nada: solo fundidos.

## Configuración

### Lanzamiento (`LAUNCH_DATE`)

- Archivo: `src/core/launch.ts` (`src/config.ts` lo reexporta). Valor: `2026-10-24`, fecha de lanzamiento fijada por Jose el 23/10/2026.
- Efecto: fija el día `#1` del reto y, con él, el desplazamiento de la bolsa de entrenadores. Las fechas anteriores a `LAUNCH_DATE` muestran `#1`.
- Cambiarlo altera el entrenador, la variante y el equipo de cada fecha y los números `#N`. La secuencia de rivales solo depende del índice de día (los 53 se barajan juntos desde el día 0): con esta fecha los días 2026-10-24 a 27 son Misty, Fredo, Antón y Mirto y Máximo toca el día `#49` (2026-12-11, `D + 48`). Esos cuatro son la apertura del lanzamiento (`LAUNCH_OPENING` en `src/core/launch.ts`): en el primer ciclo, los de esa lista pasan a los primeros días intercambiados con quien estaba, y el reparto no los mueve. Después, cada ciclo se reparte (DEC-62): campeones cada 7-8 días, nunca dos de la misma región seguidos y Millo, Maíz y Zeo a una semana como poco (`SPREAD_RULES` en `src/core/bag.ts`). Vaciar la lista quita la apertura. Para cambiarla: poner la nueva fecha `D` en `src/core/launch.ts`, mover las fechas de referencia de `src/test-utils/dates.ts` (D-1 … D+5 y D+365), regenerar el snapshot y revisarlo (pasos siguientes). Efecto completo y opciones descartadas en [docs/F2-DATOS.md](docs/F2-DATOS.md), «Calendario».
- `POOL_RULES_FROM` (mismo fichero): desde ese día, el equipo del jugador no sale de los sets del PWT sin sinergia (DEC-79, etiqueta `quality:no-synergy` de `gen:player-sets`). Debe ser el día siguiente al despliegue.
- `HIDDEN_POWER_60_FROM` (mismo fichero): desde ese día, Poder Oculto pega siempre con 60 en los dos bandos (DEC-100); el tipo sigue saliendo de los IV. Como las anteriores, el día siguiente al despliegue; moverlo cambia el snapshot de referencia.
- `TEAM_RULES_2_FROM` (mismo fichero): desde ese día, el equipo del jugador no lleva dos formas de la misma especie (RF-12b, DEC-64) y su suma de estadísticas base va de la del rival − 180 a la del rival + 240 (RF-13d, DEC-66); los días anteriores conservan su equipo. Debe ser el día siguiente al despliegue de la regla.
- Cambiar el roster (añadir o quitar entrenadores) rebaraja la bolsa igual que cambiar la fecha: regenerar el snapshot y avisar de que cambia lo ya publicado.

Pasos al cambiarlo:

1. Salvo `REFERENCE_DATES` (`src/test-utils/dates.ts`, literales relativos a la fecha de lanzamiento), no hay que tocar fechas en los tests: `LAUNCH` (`src/test-utils/dates.ts`) y `LAUNCH_DATE` (`e2e/support.ts`) siguen a `src/core/launch.ts`, y los rivales se eligen por id (ver [Ganchos de prueba](#ganchos-de-prueba)). Solo el snapshot de referencia depende de la fecha.
2. Regenerar el snapshot de referencia y revisarlo a mano antes de versionarlo:
   ```sh
   npx vitest run src/core/challenge.snapshot.test.ts -u
   ```
   Con `CI=true` Vitest no escribe snapshots nuevos.
3. Ejecutar `npm test` y, si procede, `npm run test:e2e`.

### Ganchos de prueba

Solo existen en builds con `VITE_TEST_HOOKS=1`. En el build normal son ignorados y el código correspondiente se elimina del bundle.

| Parámetro | Valor | Efecto |
|---|---|---|
| `?date=` | `YYYY-MM-DD` (fecha local) | Fija el reto de esa fecha, y con él el día del oficial guardado. Un valor con otro formato se ignora. |
| `?seed=` | 1–64 caracteres `[A-Za-z0-9_.:-]` | Semilla del primer combate de la sesión. Los siguientes usan `<seed>-<n>`. Sin el parámetro, la semilla es aleatoria. |
| `?trainer=` | id de entrenador (`[a-z0-9-]`, p. ej. `brock`) | Fuerza ese rival sin pasar por la bolsa. La fecha (`?date=` o la del reloj) sigue aportando el número del reto y las semillas de variante y equipo del jugador. Un id que no existe da el error de datos de Hoy. |
| `?variant=` | id de variante (p. ej. `brock-world-leaders`) | Fuerza la variante de equipo; solo vale junto a `?trainer=`. Sin él, la variante sale del PRNG de la fecha. |
| `?ai=` | `trivial` | Sustituye la IA heurística del rival por una IA que elige el primer movimiento disponible. |

```sh
VITE_TEST_HOOKS=1 npm run build
```

Los tests eligen el escenario por id, no por fecha (DEC-35 en [ARQUITECTURA.md](docs/ARQUITECTURA.md)): en vitest, `challengeFor({ trainerId, variantId?, date }, data)` (`src/core/challenge.ts`); en Playwright, los escenarios de `e2e/support.ts` (`PLUBIO`, `MISTY`... con `scenarioQuery`), cuya fecha es un literal que solo siembra el equipo del jugador. Así añadir entrenadores o fijar `LAUNCH_DATE` no obliga a reajustar los tests; solo se regenera el snapshot del generador.

## Datos

### Entrenadores y equipos (`data/trainers.json`)

- Contiene `dataVersion`, `rosterSchedule` (orden de la bolsa por ciclos) y `trainers`.
- Cada entrenador tiene `variants`; cada variante tiene exactamente 6 sets (`team`) a Nv. 50 con `sourceTournament` y `sourceUrl`.
- Los IV son fijos por categoría del rival: líderes 20, campeones 25, Rojo 30. El jugador lleva los mismos IV que el rival del día, EV 0 y naturaleza Seria. Los EV ausentes del rival se toman como 0 y se marcan.
- `verified: true` indica que el set se ha cotejado con dos fuentes.
- Los 53 entrenadores se generan con `npm run gen:pwt -- --write` (ver [docs/F2-DATOS.md](docs/F2-DATOS.md)); un nuevo `--write` sobrescribe el fichero. Los invitados que no salen en el PWT del juego (Iris, DEC-136) están en `data/pwt-guests.json` y el mismo comando los añade. `rosterSchedule` empieza con los 53 en el día 0 y pasa a 54 con Iris en el 106. Los tests y `npm run validate:data` comprueban forma, legalidad en Gen 5 y prohibiciones del PWT, pero no la exactitud frente al juego.

### Catálogo de Hoenn Esmeralda

[`data/nuzlocke/hoenn-emerald.json`](data/nuzlocke/hoenn-emerald.json) reúne los 13 equipos rivales de la primera visita de Esmeralda en orden de campaña. Conserva el orden de los Pokémon, las especies repetidas, los niveles, los movimientos, los objetos equipados y los IV de origen.

`npm run gen:emerald` descarga las cabeceras de [pret/pokeemerald](https://github.com/pret/pokeemerald/tree/731ad5bfd6e6f265508d0efcca0ba42f9dcf5881) de la revisión fijada y sobrescribe el catálogo. Usa `npm run gen:emerald -- --source-dir /ruta/a/pokeemerald` para regenerarlo sin red a partir de una copia de esa revisión. El importador verifica el SHA-256 de ambas cabeceras antes de escribir el catálogo. `npm run validate:data` comprueba el JSON versionado sin red ni cabeceras locales.

`npm run gen:emerald-progression` genera el aprendizaje por nivel, evoluciones y compatibilidad de MT y MO de las 386 especies. Acepta también `--source-dir` con la revisión fijada y valida las cabeceras por SHA-256. El JSON incluye la suma de estadísticas base de tercera generación y los IDs de las 50 MT y 8 MO. `npm run validate:data` comprueba ambos catálogos sin conexión.

`npm run simulate:emerald-draft -- --seeds 100 --scenarios A --margins '' --relative 6,8 --out docs/nuzlocke/draft-results-relative-100.json` reproduce la ventana aprobada el 11/11/2026 (proporcional −6 %/+8 %; la actual, −10 %/+8 %, con `--relative 10,8`; tablas con `node scripts/report-nuzlocke-draft.mjs --section relative`); con `--absolute 30,40 --out docs/nuzlocke/draft-results-absolute-100.json`, la absoluta descartada. Sin `--absolute`, el simulador compara tres escenarios de disponibilidad con y sin la garantía de tipo supereficaz por tramo de gimnasio. No cambia las reglas aprobadas ni las partidas. El simulador no recluta: no aplica la exclusión de líneas que ya se tienen del núcleo (`openDraft`, PRD §0 del 12/11/2026). Consulta escenarios, métricas, límites y reproducción en [Simulación del draft](docs/nuzlocke/SIMULACION-DRAFT.md).

`npm run gen:emerald-items -- --source-dir /ruta/a/pokeemerald` extrae la evidencia de MT/MO y objetos, con SHA-256; `--check` exige igualdad byte a byte sin escribir. `npm run gen:emerald-calendar` compila sin red el calendario de campaña con las decisiones de Jose del 11/11/2026; `npm run gen:emerald-calendar -- --check` comprueba su reproducción. `validate:data` valida también estos dos catálogos y la correspondencia del calendario aplicado con la evidencia. Las fechas, exclusiones y operaciones de preparación están en [CALENDARIO-MT.md](docs/nuzlocke/CALENDARIO-MT.md).

`npm run gen:emerald-moves -- --source-dir /ruta/a/pokeemerald` genera `src/generated/emerald/moves.json`: los 347 movimientos que aprende algún Pokémon de la campaña, con tipo, potencia, precisión y PP de Gen 3 y la descripción inglesa del juego (`move_descriptions.h`); `--check` comprueba su reproducción. Las descripciones en español de la pantalla Movimientos están en `data/nuzlocke/emerald-move-descriptions-es.json`, redactadas a partir de las inglesas porque ninguna fuente recoge las de la edición española; UT-174 comprueba que hay una por movimiento y que caben en los huecos del juego.


### Guardado local del combate de campaña

Para el guardado con cuenta usa `account.campaign`: integración, conflictos, reintentos y pruebas en la [guía de guardado de campaña](docs/nuzlocke/GUARDADO.md). El aviso y el botón de recarga se conectan en D7; los textos y las operaciones están disponibles sin modificar las pantallas del diario.

Usa `LocalCampaignSession` (`src/battle/campaignSession.ts`) con `createCampaignWorkerClient()` y `new LocalCampaignStore(browserStorage())`. El registro de campaña usa la clave independiente `daily-pwt:nuzlocke:v1`; no modifica los oficiales ni las repeticiones del PWT. Consulta el contrato y la recuperación de fallos en [DEC-85 y DEC-86](docs/ARQUITECTURA.md).

- Inicia con `session.prepare({ definition, state, preparation, selected })`. `preparation.unlockedMoves` es una lista de IDs, no un `Set`. Suscríbete antes con `session.subscribe(...)` y espera `campaign-prepared` antes de decidir.
- Envía decisiones con `session.choose({ type: 'move' | 'switch', slot })` o `session.forfeit()`. Tras un update con `ended`, aplica el resultado con `session.finish(definition)` y espera `campaign-finished`.
- Al recargar, crea otra sesión, consulta `session.snapshot()` y, si tiene `battle`, llama a `session.resume(definition)`. Espera `campaign-resumed` o, si la preparación estaba sin confirmar, `campaign-prepared`. El worker comprueba y reconstruye el combate; no importes el simulador desde la pantalla.
- Lee el estado autoritativo con `session.snapshot()`. Consulta `session.persistent`: si es `false`, los cambios solo están garantizados en memoria. Un error de reconstrucción conserva el guardado para inspección; no lo sustituyas por un combate nuevo automáticamente. Cierra el cliente con `session.stop()` al abandonar la sesión.

### Pool del jugador (`data/player-sets.json`)

- Sets de los que se elige el equipo del jugador cada día: 1568 sets de 329 especies, de Smogon (Gen 5, individuales: Ubers, OU, UU, RU, NU, PU y ZU) y de los equipos de los rivales del PWT. De Smogon solo se toman objeto, habilidad y movimientos; EVs 0, naturaleza Seria, IV iguales a los del rival del día.
- Solo Pokémon totalmente evolucionados, sin legendarios, movimientos ni objetos prohibidos en el PWT (`src/core/pwt-rules.json`) y legales en Gen 5 según el validador de `@pkmn/sim`. Los descartados están en `data/smogon/discarded.json`. Tags: `source:smogon-<tier>` y `source:<idEntrenador>`.
- Sets del PWT sin sinergia (DEC-79, `scripts/lib/set-synergy.mjs`): `gen:player-sets` marca con `quality:no-synergy` los del PWT con menos de 2 ataques fuertes (1 los muros), sin uno de su tipo con 90 o más de precisión, con más de un ataque del lado flojo o con movimientos sin uso o de azar (Doble Equipo, Rayo Confuso, Comesueños…) o con todos sus ataques de 80 de precisión o menos (Rayo Solar no cuenta como fuerte; por esto, y solo por esto, también marca los de Smogon que dependen de él); la lista y los motivos van a `data/player-sets-no-synergy.json`. Se quedan en el pool, pero el reto no los usa desde `POOL_RULES_FROM`.
- Regla de alternativas de Smogon (varios movimientos u objetos por hueco): la primera opción de cada hueco; un set de Smogon da un único set (ver ARQUITECTURA DEC-31).
- `data/smogon/` contiene los JSON descargados con `npm run gen:smogon` y su `manifest.json` (URL, fecha, SHA-256): `npm run gen:player-sets` es offline y determinista. `gen:player-sets` **sobrescribe** `data/player-sets.json`.
- Origen y crédito: **Smogon University** (https://www.smogon.com/dex/bw/), a través del volcado de https://data.pkmn.cc/sets (proyecto `@pkmn`).

### Nombres en español (`data/names-es-overrides.json`)

Traducciones manuales que prevalecen sobre las de PokeAPI.

### Datos generados (`src/generated/`)

- `dex-gen5.json`: generado con `npm run gen:dex` a partir de `@pkmn/data` (Gen 5). No necesita red.
- `names-es.json`: generado con `npm run gen:names`. Usa los CSV de PokeAPI en `scripts/.cache/`, fijados al commit `6fd69dfe90465ba96534f6816fc817737d1f97f6` (constante `POKEAPI_COMMIT` en `scripts/build-names-es.mjs`). Si `scripts/.cache/` no existe, el script necesita red para descargarlos.
- Para actualizar los CSV: cambiar `POKEAPI_COMMIT` y borrar `scripts/.cache/`.
- Ejecutar `npm run gen` tras cambiar `data/trainers.json`, `data/names-es-overrides.json` o el commit de PokeAPI, y `npm run gen:sprites` si aparecen especies o entrenadores nuevos. Los tests comparan los ficheros versionados con su regeneración en memoria.

### Gráficos de interfaz (`public/ui/`)

- `data/ui-assets.json` es la fuente de verdad: cada fichero de `public/ui/` lleva su origen, URL, crédito y licencia, y, si sale de una hoja, el recorte `[x, y, ancho, alto]`, los colores clave que pasan a transparentes y los rectángulos borrados.
- Orígenes: Bulbagarden Archives (fondos de combate de N2/B2, iconos de tipo y de categoría, protagonistas de espaldas, capturas de Negro/Blanco para el fondo de la pantalla de datos), The Spriters Resource vía Internet Archive (databoxes y barras de PS, botones de la pantalla táctil, Poké Ball de transición y fotogramas de la Poké Ball lanzada, fondos y placas de la pantalla de equipo, protagonistas lanzando; el sitio está tras Cloudflare) y Pokémon Showdown (iconos de menú de los Pokémon, destello, protagonistas de frente para la pancarta VS: `trainers/nate-front.png` y `rosa-front.png`). Escenario del PWT de la pancarta VS (`pwt-stage.png`): captura del juego aportada por Jose, limpiada a mano (sin entrenadores, retratos ni nombres). Escudo del estadio (`vs-emblem.png`): calcado de los píxeles de un vídeo del juego. Sprites de mapa de lado (`trainers/<id>-side.png`, `gen:trainer-side`): The Spriters Resource (ripeados por Dazz, sin crédito obligatorio) vía Internet Archive.
- **Fondo de la pantalla de datos**: es de Negro/Blanco, no de N2/B2. Sale de capturas de Bulbagarden Archives limpiadas por script (`cleanups` en el manifest: `tile`, `clone`, `fill` con `clip`); los textos, el sprite y las barras se pintan en ejecución. Para sustituirlo por un rip limpio basta cambiar la URL y quitar la limpieza.
- Iconos de tipo en español: `types-blank/` (icono sin rótulo, `fill` con `from`) más el nombre pintado en ejecución. La Poké Ball es una tira de 7 fotogramas (`strip`, reducida a la mitad con `shrink`) de la hoja «Poké Balls» de Negro/Blanco.
- `npm run gen:ui` (`scripts/fetch-ui-assets.mjs`) solo escribe dentro de `public/ui/` (rutas `^[a-z0-9-]+(/[a-z0-9-]+)*\.png$`), valida la cabecera PNG y el tamaño esperado, recorta sin reescalar y salta lo que ya existe. Los PNG quedan en su resolución nativa de DS (256x192 por pantalla).
- Estructura: `battle/{bg,databox,hp,icons,status,digits,touch,transition,trainers,types,types-blank,categories,party,summary,fx}`.
- Fuente del juego: `public/fonts/pokemon-dp.ttf`, descrita en la sección `fonts` del manifest y descargada por el mismo script. Una sola `@font-face` y una sola variable CSS (`--font-game`) en `src/index.css`: para cambiar de fuente se sustituye el fichero.
- Los rótulos ingleses BAG/RUN de `touch/` se tapan en el asset con `clone` (copia de una caja del propio PNG repitiendo el patrón de puntos de periodo 5); la UI dibuja los rótulos en español.

### Recursos de Esmeralda (`public/ui/emerald/`, `public/sprites/emerald/`)

- Para la campaña de Hoenn (DEC-95). Salen del decompilado **pret/pokeemerald** en la revisión fijada `731ad5bfd6e6f265508d0efcca0ba42f9dcf5881` (la receta la comprueba con `git rev-parse` o por el nombre de la carpeta `pokeemerald-<SHA>`): `npm run gen:emerald-ui -- RUTA_POKEEMERALD`. Con `--comprobar` extrae a una carpeta temporal y compara byte a byte con lo versionado sin tocarlo; `scripts/decomp/esmeralda.test.ts` lo hace en `npx vitest run` si se define `EMERALD_SRC` con la ruta del decompilado.
- Salida: `public/ui/emerald/` (fondos, ventanas, marcos, placas, medallas, retratos, iconos de tipo y máscaras de la fuente, ya compuestos en RGBA), `public/sprites/emerald/{front,back,icon}/<id>.png` (las 386 especies: frente animado de 2 fotogramas, espalda e icono de 2 fotogramas, en PNG indexado con el índice 0 transparente; ~0,8 MB) y `src/generated/emerald/` (fuente: tabla de caracteres y anchos; colores del combate; número, posición y animación de cada sprite; rótulos de tipo reconstruidos). Los ids son los de `@pkmn` (`nidoranf`, `mrmime`, `hooh`).
- Rótulos ingleses: se borran de las plantillas y la interfaz los pinta en español. Los símbolos Nv y Nº de la fuente y los rótulos de tipo en español se reconstruyen sobre la rejilla de la edición inglesa (`scripts/decomp/rotulos_es.py`, datos en `scripts/decomp/datos/`): no son rips de la edición española. Las láminas para revisarlos van a `/tmp/decomp-revision-esmeralda/`.
- Para otro juego de pret (FireRed, Ruby…): utilidades comunes en `scripts/decomp/comun.py`, una receta como `esmeralda.py` y un tema en `src/ui/console/themes/`.

### Recursos del Árbol de Combate

Ejecuta `npm run gen:arbol-sprites` y después `npm run gen:arbol-cries` en local con red. Repite con `-- --offline` para
procesar solo `scripts/.cache/arbol/{sprites,cries}/`. Versiona las salidas y sus manifiestos, no la caché. Créditos:
**Pokémon Showdown** (animaciones Gen 7, retratos, hoja de iconos y gritos), **PokeAPI/sprites** (objetos) y
**Pokémon / Nintendo / Game Freak / Creatures** (recursos originales). Son recursos de un proyecto fan; la atribución no
concede derechos sobre Pokémon. Rutas, avisos de peso, retratos candidatos y uso del índice adicional de gritos:
[ARBOL-BATALLA.md §3.9](docs/ARBOL-BATALLA.md#39-generación-de-sprites-iconos-y-gritos-x4a).
La [propuesta musical por personaje](docs/ARBOL-BATALLA.md#38-propuesta-musical-por-personaje-x5a-pendiente-de-aprobación)
requiere aprobación de Jose y contraste de títulos/versiones antes de descargar pistas.

### Sonido (`public/audio/`)

- `data/audio.json` es la fuente de verdad: cada pista y efecto con su origen, crédito y licencia. Destino: `public/audio/music/<id>.m4a` y `public/audio/sfx/<id>.m4a`, en AAC a 48 kHz estéreo (música a 128 kbps, efectos a 96 kbps). `src/generated/audio-index.json` lista ruta y duración de cada uno; lo de Esmeralda (`emerald-*`) va aparte en `src/generated/emerald/audio-index.json`, que registra la campaña al cargarse (`register` del motor), para no pesar en la ruta crítica del reto diario (E2E-21). Teselia (`unova-*`) usa `src/generated/unova/audio-index.json`, importado únicamente desde su kit; `gym-unova` y `champion-unova` se reutilizan del diario.
- **Música**: pistas completas del *Super Music Collection* de N2/B2 en FLAC (Internet Archive, `pkmn-bw2-soundtrack`). El script las descarga a `scripts/.cache/audio/` (ignorado) y las codifica sin recortar: cada pista trae introducción, el bucle dos veces y el fundido final. Tema de cada rival: `gym-<región>` para líderes y `champion-<región>` para campeones (Mirto usa `champion-unova`, el tema de Iris); `last-pokemon` («Victory Lies Before You!») suena con el último Pokémon de cualquier rival; `victory-pwt` es el jingle de victoria.
- **Efectos**: salen del ZIP «Miscellaneous - Sound Effects» de [The Sounds Resource](https://sounds.spriters-resource.com/ds_dsi/pokemonblack2white2/). El sitio tiene reto de Cloudflare y no deja descargar por script: hay que bajar el ZIP con el navegador y dejarlo, sin descomprimir, en `scripts/.cache/sfx/` con el nombre que indica `sources.tsr-sfx-b2w2.zip`. El script extrae las entradas del manifiesto (nombres internos del juego: `SEQ_SE_KOUKA_H/M/L` golpe supereficaz/neutro/poco eficaz, `SEQ_SE_NAGERU` lanzar, `SEQ_SE_BOWA2` abrir la Poké Ball, `SEQ_SE_DEAD` debilitado, `SEQ_SE_DECIDE1`/`SEQ_SE_CANCEL1` elegir y cancelar en el menú; de `SEQ_SE_BE/`, elegidos a oído: `01` dormido, `02` envenenado, `03` quemado, `04` congelado, `05` paralizado, `06` confuso, `10` comerse una baya, `12` y `13` subir y bajar una característica) y les quita el silencio del principio y del final.
- **Música de la campaña de Hoenn** (`emerald-*`): pistas de Esmeralda sacadas de los vídeos de YouTube de `sources.yt-emerald-*` con `yt-dlp`, igual que la de vida baja (sin el silencio del principio). Bucles de las de combate con `find-loops.py`; el de `emerald-evolution` (frase de 8 s) se calculó a mano. Las victorias y el Salón de la Fama no tienen bucle: suenan una vez. Qué suena en cada pantalla: `src/ui/campaign/campaignMusic.ts`. Los nueve temas de ciudad de los menús (`emerald-town-*`) son pistas cortas: tres bucles con `find-loops.py` y el resto a mano (algunos, la pista entera antes del fundido); se pueden retocar en `data/audio.json`.
- **Música de la campaña de Teselia** (`unova-*`): usa los FLAC de N2/B2 (`ost-b2w2`) y [Pokémon Black & Pokémon White: Super Music Collection](https://archive.org/details/pkmn-black-white-soundtrack) (`ost-bw`, fuente ya compartida con los temas de Cheren y Mirto). Créditos y licencia en `data/audio.json`: música © Nintendo / Creatures Inc. / GAME FREAK inc., sin licencia abierta, utilizada en este proyecto de aficionados no oficial. El reparto está en PRD §0, «Locke de N2/B2: música»; `unovaMusic.ts` lo aporta al kit. Teselia usa efectos de N2/B2 y gritos del diario; no pide destellos ni sonidos de ataques de Esmeralda. Victoria, Salón de la Fama, fanfarria de evolución y créditos suenan una vez.
- **Generar el audio de Teselia**: descarga con `npm run gen:audio` los 15 FLAC `unova-*` enumerados en `data/audio.json` (4 de N2/B2 y 11 de B/N). El script acepta pistas sin puntos de bucle: esa primera ejecución codifica los `.m4a` y escribe el índice separado. Calcula con `python3 scripts/find-loops.py public/audio/music/<id>.m4a` los bucles de las nueve `unova-town-*`, `unova-elite` y `unova-evolution`; comprueba la costura de oído, guarda los valores reales en el manifiesto y vuelve a ejecutar `npm run gen:audio` (sin `--force`). No añadas bucles a `unova-gym-victory`, `unova-hall-of-fame`, `unova-evolved` ni `unova-credits`. Versiona los `.m4a` y el índice generado; un índice vacío permite compilar, pero esas pistas no sonarán hasta generarlo. Comprueba después la suite de audio, que exige correspondencia completa entre manifiesto, índices y archivos.
  Estado (14/11/2026): las 15 pistas están generadas y versionadas y los 11 bucles calculados (el de `unova-evolution`, de 7,74 s, con las funciones de `find-loops.py` buscando desde 4 s: el script solo busca bucles de 20 s o más). Las costuras no se han escuchado: si alguna salta, retocar sus valores en `data/audio.json` y volver a lanzar `npm run gen:audio`.
- **Gritos de la tercera generación** (campaña de Hoenn): `npm run gen:emerald-cries -- RUTA_POKEEMERALD` convierte las muestras originales del decompilado (`sound/direct_sound_samples/cries/`) de las 386 especies a `public/audio/cries-emerald/<id>.m4a` (versionado, 4,7 MB) con su índice en `src/generated/emerald/cries.json`; el motor los tiene como `emerald-<especie>`. Lo ya convertido no se repite.
- **Sonidos de los ataques** (campaña de Hoenn): `npm run gen:emerald-move-sounds -- RUTA_POKEEMERALD` lee los guiones de animación (`data/battle_anim_scripts.s`) y saca, para cada ataque de `moves.json`, los efectos `SE_*` que toca con el fotograma en que suenan (siguiendo `goto`, `call`, bucles y ramas; `waitforvisualfinish` cuenta 12 fotogramas). Escribe `src/generated/emerald/move-sounds.json` y añade a `data/audio.json` los efectos que falten como `emerald-se-<nombre>`; después, `npm run gen:audio` los extrae del ZIP de Esmeralda. En el combate suenan al decir «X usó Y» y solo se descargan los de los movimientos de los dos equipos.
- **Efectos de Esmeralda** (`emerald-*` de `sfx`): del ZIP «Game Boy Advance - Pokemon Emerald - Miscellaneous - Sound Effects» de [The Sounds Resource](https://sounds.spriters-resource.com/), que se baja a mano con el navegador (reto de Cloudflare) y se deja sin descomprimir en `scripts/.cache/sfx/` (en cada worktree: la caché no se comparte). Cada `emerald_XXXX.wav` es el sonido número XXXX (hexadecimal) de `include/constants/songs.h` de pokeemerald: `0010` es `SE_FAINT`, `003D` `SE_BALL_THROW`… Las fanfarrias (`MUS_*`) no vienen en el ZIP: la de «ha evolucionado» (`emerald-evolved`) sale de un vídeo, como la música. El pitido de vida baja (`emerald-low-health`) trae dos vueltas de 0,6 s y se repite cada 1,2 s.
- **Música del Daily Battle Tree** (`arbol-*`): un tema por rival (docs/ARBOL-BATALLA.md §3.8), con la asignación en `arbolTrainers` de `data/audio.json`. Sale del *Super Music Collection* de Sol y Luna con el disco de Ultrasol y Ultraluna ([`pkmn-sun-moon-ost`](https://archive.org/details/pkmn-sun-moon-ost), `ost-sm`), del de Rubí y Zafiro con el disco de Esmeralda ([`pkmn-rse-soundtrack`](https://archive.org/details/pkmn-rse-soundtrack), `ost-rse`) y de N2/B2; los temas de Cintia (DPPt) y Blasco (ROZA) no están en Internet Archive y salen de vídeos de YouTube con `yt-dlp`, sin su silencio inicial; el de Máximo se saca de la ROM de Rubí Omega (`rom-roza`, `scripts/.cache/arbol/rom-roza/`). Aza reutiliza `unova-elite`. `gen:audio` escribe su índice aparte en `src/generated/arbol/audio-index.json`, fuera de la ruta crítica del diario.
- **Música de vida baja** (`critical-health`): no está en ningún Super Music Collection; sale del vídeo de YouTube de `sources.yt-critical-health.video` con `yt-dlp` (tiene que estar instalado) a `scripts/.cache/audio/critical-health.yt` y se codifica igual que el resto. Se le quita el silencio del principio (`trimLeadingSilence`: sonaba 0,68 s tarde). Sus puntos de bucle (11,98-22,7689 s, ya sin ese silencio) se calcularon a mano, porque `find-loops.py` está pensado para pistas largas: el vídeo trae la entrada, el bucle dos veces y un fundido desde 33,8 s que no llega a sonar. Suena en vez de la del rival con el Pokémon del jugador en rojo y sustituye al pitido de vida baja.
- **Puntos de bucle** (`loopStartSec`/`loopEndSec` de cada pista de combate en `data/audio.json`, que `gen:audio` copia al índice): `python3 scripts/find-loops.py public/audio/music/<id>.m4a` (necesita `ffmpeg` y `numpy`) los calcula sobre el `.m4a` y los imprime para copiarlos; se pueden retocar a mano (en segundos) y volver a lanzar `npm run gen:audio`, que no recodifica nada. El reproductor hace un fundido de 40 ms en la costura (DEC-57).
- Efectos que el código ya pide y faltan en el manifiesto: `menu-select` y `menu-cancel` (botones del menú de batalla) y `status-brn`, `status-psn`, `status-par`, `status-slp`, `status-frz` y `status-confusion` (estados); la tabla está en PENDIENTE.md. Mientras no estén, no suenan.
- Para añadir un efecto: entrada nueva en `sfx` de `data/audio.json` (`entry` es la ruta dentro del ZIP; `unzip -l` las lista) y `npm run gen:audio`. Si suena más bajo que el resto, `gainDb` (de 0 a 20) lo sube al codificarlo; para rehacerlo, borrar su `.m4a` y volver a lanzar `gen:audio`.
- **Gritos** (31/10/2026, Jose): de Pokémon Showdown (`audio/cries/<id>.mp3`; se prueba el `spriteId`, sin guion y la especie base), con `npm run gen:cries` en local. Suenan al salir cada Pokémon (intro y cambios) y, más graves, al debilitarse; cada combate descarga solo los de sus 12 Pokémon. Sin descargar (índice vacío), no suenan y no pasa nada.

### Sprites (`public/sprites/`)

- Pokémon: sprites animados de Gen 5 de Pokémon Showdown (`gen5ani` para el frente, `gen5ani-back` para la espalda). Nombre de fichero: `<spriteId>.gif`.
- Entrenadores: sprites de Negro 2 / Blanco 2 de WikiDex (`<Nombre>_N2B2.gif` y `<Nombre>_N2B2_mini.png`). La URL del CDN sale de las páginas de WikiDex ya descargadas por `gen:pwt-raw` (`scripts/.cache/pwt/`) o, si falta, de su API (a veces responde 503). El fichero de Teniente Surge es `Lt._Surge_N2B2.gif`. Si el CDN no responde, se usa la copia de Internet Archive de la misma URL.
- Datos generados nuevos: `npm run gen:sprite-boxes` (caja visible de cada GIF, en `src/generated/sprite-boxes.json`), `npm run gen:icon-index` (posición de cada especie en la hoja de iconos) y `npm run gen:descriptions` (descripciones de movimientos, habilidades y objetos en español, texto de Pokémon X/Y de PokeAPI; los objetos, de Sol / Luna, porque los de X/Y están desplazados en PokeAPI; descarga y cachea los CSV en `scripts/.cache/`). Se regeneran en memoria en `src/data/generated.test.ts`.
- `npm run gen:sprites` (`scripts/fetch-sprites.mjs`) descarga solo los ficheros que faltan o no tienen cabecera GIF/PNG válida. Requiere red, espera entre peticiones (lento) y termina con código de error si falta algún sprite. Además de las especies usadas, baja las formas a las que cambian en combate (`withBattleForms`: Castform con el tiempo, Cherrim Soleado, Darmanitan Daruma, Meloetta Danza), porque el combate pinta la forma (15/12/2026: Castform salía sin sprite). Solo los Pokémon del diario y de la locke de N2/B2: `node scripts/fetch-sprites.mjs --pokemon`. Desde la nube, Node necesita `NODE_USE_ENV_PROXY=1` para que su `fetch` pase por el proxy.
- Sustituto: el muñeco de 5.ª gen. de Showdown (`substitutes/gen5` y `gen5-back`) en `public/sprites/substitute/{front,back}.png`, también con `npm run gen:sprites` (solo él: `node scripts/fetch-sprites.mjs --substitute`, que no espera a los iconos de WikiDex que faltan). El script lo recorta a su contenido (Showdown lo centra en 96×96) para que pise la plataforma como los GIF de los Pokémon; después, `npm run gen:sprite-boxes` guarda su caja. Si falta, en el campo se sigue viendo el Pokémon.
- Los sprites se versionan en el repositorio. La aplicación no los descarga en caliente.
- **Sin parpadeo (Lanturn):** el GIF de Showdown encendía y apagaba el halo de las antenas cada 50 ms (riesgo de epilepsia fotosensible). Se dejan solo los fotogramas con halo, a 100 ms: `convert <gif> -coalesce -delete "$(seq -s, 0 2 125)" -set delay 10 -loop 0 -layers OptimizeTransparency <gif>` (ImageMagick, en `front` y `back`). Si se borra y se vuelve a descargar, hay que repetirlo; UT-80 lo avisa.
- `npm run gen:sprite-boxes` (`scripts/build-sprite-boxes.mjs`, decodificador GIF propio en `scripts/lib/gif.mjs`) escribe `src/generated/sprite-boxes.json` con la caja visible (no transparente) de cada GIF; la UI ancla el sprite del jugador con ella (`src/ui/battle/playerSpriteAnchor.ts`). Hay que regenerarlo si cambian los sprites.

## Tests

### Unitarios y de componentes

```sh
npm test
```

Vitest con dos proyectos: `node` (`src/**/*.test.ts`, `scripts/**/*.test.ts`, `supabase/**/*.test.ts`) y `jsdom` (`src/**/*.test.tsx`, React Testing Library). Las comparaciones de `names-es.json` y `descriptions-es.json` con su regeneración (`src/data/generated.test.ts`) necesitan `scripts/.cache/` (CSV de PokeAPI): sin esa carpeta (CI, clon limpio) se omiten con un aviso en la salida; para activarlas, `npm run gen:names` con red. `npm run validate:data` comprueba sin caché que cada nombre y descripción usados existen.

Las migraciones de `supabase/migrations/` se prueban en `supabase/pwt.test.ts` sobre **PGlite** (Postgres en WASM, sin Docker ni red), con un `auth` mínimo simulado en `supabase/testDb.ts` (roles `anon` y `authenticated`, `auth.uid()` y `auth.jwt()`).

Comprobación de tipos y lint:

```sh
npx tsc -b
npm run lint
```

### Tests e2e


- **Cuenta simulada (E2E-78):** `npx playwright test --config e2e/nickname.config.ts`, aparte de `npm run test:e2e` porque necesita un build con una URL de Supabase ficticia (intercepta toda la API) y usa el mismo `dist-e2e` y puerto.
```sh
npm run test:e2e:install   # solo la primera vez: chromium y webkit
npm run test:e2e
```

- `npm run test:e2e` lanza primero la batería principal (`--grep-invert @timing`, con workers en paralelo) y después `npm run test:e2e:timing` (`--grep @timing --workers=1`). Los casos `@timing` miden tiempos reales (E2E-21 carga con 4G y CPU x4, E2E-03 cambio de día con reloj simulado, E2E-47 a E2E-51 animaciones y descargas, E2E-56 oficial que cruza medianoche) y se vuelven inestables con la carga de otros workers; en serie son estables y no se relajan sus umbrales. Para ejecutarlos por separado: `npm run test:e2e:timing`.

- Playwright compila y sirve dos builds con `vite preview` antes de los tests:
  - `dist-e2e/` con `VITE_TEST_HOOKS=1`, puerto 4391. La mayoría de los casos usa este build.
  - `dist-e2e-prod/` sin ganchos, puerto 4392. Lo usan los casos que verifican que los ganchos no existen en producción (E2E-17).
- Puertos: variables `E2E_PORT` y `E2E_PORT_PROD`. Si el puerto está ocupado, la ejecución falla (no reutiliza servidores).
- Proyectos: `chromium` y `webkit` (escritorio); `mobile-360` (Pixel 5 a 360×740, solo `mobile.spec.ts`). Firefox es opcional: `E2E_FIREFOX=1` tras `npx playwright install firefox`.
- Duración: unos 7 minutos con 4 workers (más el tramo `@timing` en serie) (medición de octubre de 2026). En CI (`CI=1`) se usan 2 workers.
- Informes: `test-results/` (trazas de los fallos) y `playwright-report/`. Ver el informe con `npx playwright show-report`.
- **Humo en CI** (DEC-50): `npm run test:e2e:smoke` lanza en Chromium los casos marcados `@smoke` (Hoy, una partida, el oficial con estadísticas y compartir, Ayuda y el build sin ganchos; ~30 s más la instalación del navegador). El job `e2e-smoke` de `ci.yml` lo corre en cada push que no sea a `main`, en los PR y antes de cada despliegue; si falla, sube el informe como artefacto. La batería completa sigue siendo local.
- **Service worker:** bloqueado en todos los specs (instalarlo descarga el paquete base en cada contexto) salvo `e2e/offline.spec.ts`, que lo activa con `test.use({ serviceWorkers: 'allow' })`. Ese spec se omite en webkit: Playwright no simula sin conexión con service worker allí.
- **Escenarios**: `e2e/scenarios.json` (rival por `?trainer=` y fecha literal) es la única lista de escenarios; la usan los E2E (`e2e/support.ts`) y las capturas visuales.

Los directorios `dist-e2e/`, `dist-e2e-prod/`, `test-results/` y `playwright-report/` están en `.gitignore`.

## Capturas visuales

Las capturas de verificación (VIS-01 a VIS-14) se generan a 360×740 y 1280×800 con rival por `?trainer=` y las fechas de `e2e/scenarios.json` (como los E2E; no dependen de `LAUNCH_DATE`) y semillas fijas:

```sh
VITE_TEST_HOOKS=1 npx vite build --outDir dist-e2e --emptyOutDir
npm run vis
```

- `npm run vis` no compila: requiere `dist-e2e/` ya construido con ganchos.
- Sirve `dist-e2e/` en el puerto `VIS_PORT` (4393 por defecto).
- Escribe las PNG en `e2e-artifacts/vis/` (o en la ruta pasada como argumento). Requiere chromium instalado (`npm run test:e2e:install`).
- `e2e-artifacts/` está en `.gitignore`.

## Créditos

- **pret/pokeemerald** (decompilado de Pokémon Esmeralda, revisión `731ad5b`): gráficos, fuente y datos de sprites de la campaña de Hoenn (`public/ui/emerald/`, `public/sprites/emerald/`, `src/generated/emerald/`; `npm run gen:emerald-ui`).
- **Smogon University**: sets de Gen 5 en individuales del pool del jugador (`data/smogon/`).
- **Pokémon Showdown**: sprites Gen 5 animados (`gen5ani`, `gen5ani-back`). Las dependencias `@pkmn/sim`, `@pkmn/dex` y `@pkmn/data` (paquetes de Pokémon Showdown) implementan el motor de combate y los datos.
- **Smogon**: `@smogon/calc`, cálculo de daño.
- **PokeAPI**: nombres en español (CSV de `pokemon_species_names`, `move_names`, `ability_names`, `item_names`, `type_names`) e iconos de los objetos (repositorio `PokeAPI/sprites`, `sprites/items`).
- **Bulbapedia**: fuente de los equipos de cada torneo (`sourceUrl` de cada variante).
- **Serebii**: contraste de equipos del PWT.
- **WikiDex**: sprites de entrenadores de Negro 2 / Blanco 2 y nombres de referencia.
- **Internet Archive**: copia de los sprites de WikiDex cuando su CDN no responde.
- **hexparrot/pokemon-assets**: `Pokemon-DP.ttf` (MIT), réplica fan de la fuente de Pokémon Diamante/Perla, en `public/fonts/` (`npm run gen:ui`). Provisional hasta sustituirla por una réplica de la de Negro 2 / Blanco 2.
- **Bulbagarden Archives**, **The Spriters Resource** (vía Internet Archive) y **Pokémon Showdown**: gráficos de interfaz de combate de Negro 2 / Blanco 2 (`public/ui/`, ver `data/ui-assets.json`).
- **Internet Archive** (*Pokémon Black 2 & Pokémon White 2: Super Music Collection* y *Pokémon Black & Pokémon White: Super Music Collection*): música de combate y de la campaña de Teselia de Negro 2 / Blanco 2 y Negro / Blanco, incluidos los temas de Mirto y Cheren (`public/audio/music/`).
- **Internet Archive** (*Pokémon Sun & Pokémon Moon: Super Music Collection* y *Pokémon Ruby & Pokémon Sapphire: Super Music Collection*) y **YouTube** (temas de Cintia de DPPt y de Blasco de ROZA); el de Máximo, de la ROM de Rubí Omega: música del Daily Battle Tree (`public/audio/music/arbol-*`).
- **The Sounds Resource**: efectos de sonido de Negro 2 / Blanco 2 (`public/audio/sfx/`, ver `data/audio.json`).

## Aviso legal

Daily PWT es un proyecto de fans, no oficial y sin ánimo de lucro. Pokémon y sus nombres son marcas de Nintendo, Creatures Inc., GAME FREAK inc. y The Pokémon Company. Este sitio no está afiliado a ninguna de ellas.

Sin monetización.

## Documentación

- [docs/PRD.md](docs/PRD.md): requisitos de producto, fases y criterios de aceptación.
- [docs/REQUISITOS-F1.md](docs/REQUISITOS-F1.md): requisitos de la fase F1.
- [docs/REQUISITOS-F2.md](docs/REQUISITOS-F2.md): requisitos de la fase F2.
- [docs/F2-DATOS.md](docs/F2-DATOS.md): importación de los 53 entrenadores, calendario y anexo de nombres.
- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): decisiones técnicas y contratos.
- [docs/PLAN-PRUEBAS-F1.md](docs/PLAN-PRUEBAS-F1.md): casos de prueba de F1.
- [docs/PENDIENTE.md](docs/PENDIENTE.md): trabajo para F2/F3, pendientes menores y cómo sustituir la fuente.

### Sprites 3D del combate del Árbol

`npm run gen:arbol-sprites3d` publica los PNG renderizados de la caché como WebP
animado q90 (method 6, alfa 100, bucle infinito, 30 Hz) en `public/sprites/arbol3d/`.
Requiere Python con Pillow/libwebp animado y numpy. No abre un navegador ni necesita
red; conserva glTF, PNG y renders sin pérdida en `scripts/.cache/arbol/`.

```sh
npm run gen:arbol-sprites3d -- --origen /ruta/a/arbol/sprites3d
npm run gen:arbol-sprites3d -- --origen /ruta/a/arbol/sprites3d --comprobar
# Solo los ids re-renderizados; el resto del lote se conserva sin recodificar (también con --fijos):
npm run gen:arbol-sprites3d -- --solo azumarill,volbeat
```

Después, `npm run gen:arbol-heights` regenera `src/generated/arbol/heights.json` (altura de la Pokédex y alto mediano por
fotograma de cada frontal, que fijan el tamaño del rival; también con Python y Pillow). Un test falla si falta algún frontal.

La ruta de origen contiene las carpetas de PNG y sus `.sprite.json`; el manifiesto
de modelos está en `../models/manifest.json` (o pásalo con `--modelos`). El manifiesto
público registra origen, parámetros, versiones y SHA-256. `--comprobar` valida también
el índice de escala/anclaje sin recodificar. Solo se publican el pool, sus formas
de combate y los catorce rivales. Los modelos dudosos/fallidos y los defectos
visuales conocidos conservan X4a; detalle y lista en [ARBOL-MODELOS](docs/ARBOL-MODELOS.md#publicación-web-q90-dec-117-jose-30112026).
El campo Gen 7 usa estos WebP; Hoy y Resultado mantienen los GIF. La precarga en
reposo solo pide las vistas de los doce Pokémon del reto y el rival.

La publicación se puede reanudar: los puntos de control quedan en la caché ignorada
del worktree. `--procesos 1..8` ajusta la concurrencia (4 por defecto); ejecuta un
solo generador a la vez.


### Rotación del daily

Desde el 16/12/2026, Hoy alterna siete días de Árbol y siete de PWT (16–22/12 Árbol, 23–29/12 PWT). El número, historial, rachas y rankings son comunes. Cada bolsa avanza solo sus días. Antes de esa fecha el Árbol sigue siendo beta local con acceso por cuenta; después `?modo=arbol` muestra el daily del calendario y no fuerza el Árbol. No se trasladan los resultados de beta al daily público.

Aplica `supabase/migrations/20261202000000_pwt_daily_rotation.sql` después de las migraciones anteriores y antes de publicar el cliente con rotación. Requiere confirmación de Jose para producción. La migración es idempotente y no modifica permisos.
