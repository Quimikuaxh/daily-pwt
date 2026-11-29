# Rivales del Árbol (X1)

Ejecuta `npm run gen:arbol -- --offline` para escribir `data/arbol/trainers.json`
y `data/arbol/raw/report.json`. Añade `--check` para comparar ambos ficheros byte
a byte sin escribir. El generador verifica los hashes del HTML/JSON original y
del gzip. No usa red ni necesita `scripts/.cache` para regenerar los datos.

Para incorporar nuevas capturas, deposítalas en `scripts/.cache/arbol/`, registra
sus URL y fechas en `snapshots.json` y ejecuta
`npm run gen:arbol-raw -- --offline`. Ese comando conserva las fuentes completas
en gzip sin fecha y escribe `manifest.json` con URL, fecha de captura, crédito y
SHA-256. Añade `--check` para contrastar el archivo con la caché sin escribir.
Los comandos no descargan fuentes implícitamente. Conserva los ocho tiers
capturados de Smogon para acreditar también la búsqueda de especies ausentes.

Usa Bulbapedia como fuente de naturaleza y EV. Contrasta especie, objeto y los
cuatro movimientos con WikiDex; solo marca `verified: true` cuando coincidan.
Esta marca no acredita una segunda fuente de naturaleza y EV. Conserva las
habilidades que WikiDex publica para esa forma, incluidas las ocultas; cuando no
publique esa forma, usa las habilidades de Gen 7 salvo la oculta y registra el
fallback. Para Smogon, conserva la habilidad explícita del set.

Distingue las formas de Bulbapedia por su icono (la columna de texto omite la
forma): `AMS6` indica Alola y `745MnMS6` Lycanroc nocturno. En WikiDex contrasta
los tipos y las habilidades. No agrupes las formas en un solo set. Los recuentos
de especies de §3.1 del diseño agrupan las formas; `speciesByTrainer` las separa
por id canónico. Conserva las filas comunes y las filas USUM; excluye las
marcadas SM. Usa Single 20 y Super Single 50 para Rojo. La captura no publica
Single para Azul: sus pools proceden de Double 20 y Super Double 50.

Para completar las especies aprobadas, busca primero otro especial, después
el pool genérico y por último Smogon Gen 7. En Smogon consulta los tiers en orden
OU, UU, RU, NU, PU, ZU, LC y Ubers; conserva hasta dos sets del primer tier con
sets completos. Usa la primera alternativa publicada de cada casilla. Registra
el tier y nombre del set en `origin`. Turtonator procede de Dexio y Golisopod de
Guzmán; copia también la verificación y cambia el id al rival receptor.
Roserade procede de UU y Azumarill de OU en las capturas fijadas.

Los alias de WikiDex exclusivos de esta extracción viven en `aliases.json`.
«Más psique», «Movimiento espejo» y «Cinta focus» corresponden a Psych Up,
Mirror Move y Focus Band; no los traslades a las tablas del PWT.

Consulta `comparisons`, `discrepancies`, `abilityFallbacks`, `excludedSmRows`,
`completions`, `evTotals` y `under508` en el informe. Conserva los EV originales:
los sets de 504 EV no deben rellenarse con cuatro EV inventados. Los ids son
`<rival>-<forma>-<ordinal>` según el orden de las filas de las capturas fijadas.
Cambiar el contenido u orden de las fuentes exige revisar los ids resultantes.

Si falta una especie añadida, registra `missingCompletions` y termina el comando
con código 1; no inventes un set para lograr seis especies. Las capturas fijadas
no contienen ningún set de Pikachu, ni en el Árbol ni en los ocho tiers de
Smogon. Hace falta aportar una fuente adicional o autorizar expresamente otro
origen antes de cerrar X1. El fichero parcial conserva los catorce rivales para
permitir revisar el resto de los datos.

Consulta también `validatorConflicts`: `@pkmn/data` devuelve `hiddenpower` como
id de las variantes de Poder Oculto. El validador exige igualdad de ids y rechaza
`hiddenpowerfire` de Roserade. Conserva la variante publicada y remite el
conflicto al coordinador; sustituirla por Poder Oculto sin tipo perdería datos.
No modifiques el validador para ocultar el conflicto.

Los fixtures de `scripts/fixtures/arbol/` son fragmentos de las mismas capturas
reales, recortados por sección y fila, sin cambiar los valores publicados.
