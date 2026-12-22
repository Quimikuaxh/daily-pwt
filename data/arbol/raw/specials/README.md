# Especiales aprobados el 02/12/2026

Regenera los ocho especiales con `node scripts/import-arbol.mjs --offline`. El importador lee estos ficheros versionados, sin ROM ni caché.

- `tree-sets-raw.json`: registros de USUM de `a/2/8/2` (206 Lylia, 207 Chris, 208 Giovanni) y `a/2/8/1` (sets referenciados). Es la fuente de las banderas EV y la forma.
- `tree-sets.json`: traducción inglesa de los registros usando los textos de la ROM. **No uses `evStats`**: el auxiliar que produjo este fichero interpreta las posiciones 3–5 incorrectamente. Resuelve los bits con `treeEvs` en `scripts/lib/arbol-specials.mjs`: PS, Ataque, Defensa, Velocidad, Ataque Especial, Defensa Especial; reparte 252 por estadística si hay dos o 170 si hay tres. Este orden concuerda con los sets ya publicados del importador de Bulbapedia (Marowak, Kangaskhan, Gyarados, Exeggutor y Comfey).
- `sets-v2.txt` y `lylia.txt`: propuestas propias en formato Showdown, validadas en Gen 7 y aprobadas por Jose el 02/12/2026. Marca `source: propuesta`, `verified: false` y conserva `origin` en todos sus sets. No las conviertas en datos oficiales de la ROM. Incluye la ampliación aprobada el 03/12/2026: cuatro sets de Lilligant/Altaria en `lylia.txt` y dos de Raichu de Alola con Vidasfera/Banda Focus en `sets-v2.txt`, sustituyendo su propuesta con Electrostal Z. Conserva esa fecha adicional en el origen de los seis sets actualizados; las copias versionadas permiten regenerar sin la caché original.

La exportación local omite las repeticiones de las especies compartidas descritas en la aprobación. Aplica el mapa `shared` del importador: Mightyena y Crobat de Magno para Aquiles; Crobat de Magno para Helio; Gyarados, Honchkrow y Houndoom de Helio para Lysson. Copia el set completo, asignando un id propio por entrenador. No mantengas copias manuales adicionales en las fuentes.

Las habilidades de los sets oficiales son las habilidades normales de la especie, excluida la oculta, como el fallback existente del importador. Los registros del Árbol no codifican una habilidad por set. `verified: true` acredita los campos extraídos de la ROM; la selección de habilidades se documenta como convención en `origin`.

Máximo (22/12/2026, DEC-137) no tiene texto aquí: su equipo se lee de `data/trainers.json` y sus dos objetos cambiados están en `PWT_TEAMS` (`scripts/lib/arbol-specials.mjs`).
