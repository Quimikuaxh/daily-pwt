# Modelos de combate de USUM: extracción local

## Catálogo de espera: selección explícita (30/11/2026)

**Para la selección de animación, este apartado sustituye las instrucciones
anteriores que indican «primer bucle esquelético», slots variables o slot 3.**
Usa `+4 / slot 0` para Pokémon y el **slot físico 4** de la parte 1 del CM para
los paquetes de `TRAINERS`. No compactes los huecos ni busques el bucle más corto,
el que menos se mueve o el más próximo al reposo. Son comprobaciones auxiliares,
no identificadores de animación.

### Fuentes y alcance de la evidencia

- [Pokemon3DStoUnity, `AnimationNaming.cs`](https://github.com/opeious/Pokemon3DStoUnity/blob/main/Editor/AnimationNaming.cs):
  catálogo comunitario de los bloques `Fight`, `Pet` y `Movement`. `Fight/Idle`
  ocupa el índice 0. No contiene un catálogo de entrenadores ni nombres oficiales
  extraídos del ejecutable.
- [SPICA, `MotionLexicon.cs` de Wambosa](https://github.com/Wambosa/SPICA/blob/master/SPICA.CLI/MotionLexicon.cs):
  identifica `Motion_0` como idle. Sus otros números de exportación no deben
  trasladarse a slots físicos sin contrastar el lector y los huecos.
- [SPICA, `GFMotionPack.cs`](https://github.com/gdkchan/SPICA/blob/master/SPICA/Formats/GFL2/GFMotionPack.cs)
  conserva `Index` al saltar offsets cero y resuelve las direcciones respecto a +4.
  [GFMotion.cs](https://github.com/gdkchan/SPICA/blob/master/SPICA/Formats/GFL2/Motion/GFMotion.cs)
  documenta el contador de fotogramas, el bit de bucle y las secciones.
- [pk3DS, GARC](https://github.com/kwsch/pk3DS/blob/master/pk3DS.Core/CTR/GARC.cs)
  sirve para desempaquetar; no acredita el significado de cada movimiento.
  [pkNX](https://github.com/kwsch/pkNX) cubre juegos de Switch: no traslades sus
  índices a USUM.
- El [tutorial de sustitución de animaciones de SuMo](https://gbatemp.net/threads/mini-tutorial-replacing-textures-in-sumo.457806/page-10)
  corrobora que la primera animación del primer bloque es el idle de Pokémon.
  Es evidencia de ripeo, no un catálogo nominal de entrenadores.

**No se ha localizado un catálogo público completo que nombre los 19 slots de
entrenadores de USUM.** No atribuyas a SPICA ni a pk3DS la identificación del 4:
su elección se apoya en el inventario de la ROM y en el contraste local de las
poses, especialmente Guzmán. El resto de acciones de entrenador queda sin nombre
cuando no hay evidencia suficiente; no inventes una etiqueta de entrada, orden,
resultado o lanzamiento solo a partir de su duración.

### Pokémon: catálogo del bloque de combate +4

Los nombres siguientes son los del catálogo comunitario, traducidos. Los slots
conservan su posición incluso vacíos; la disponibilidad depende de especie/forma.

| Slot físico | Función |
| --- | --- |
| 0 | Idle: espera de combate |
| 1 | Aparecer |
| 2 | Transformarse |
| 3 | Liberación |
| 4 | Caída |
| 5 | Aterrizaje |
| 6 | Liberación sin aterrizaje |
| 7 | Megaevolución |
| 8–11 | Ataques, variantes 1–4 |
| 12–15 | Ataques sin contacto, variantes 1–4 |
| 16 | Recibir ataque |
| 17 | Debilitamiento |
| 18 | Vacío/control; no interpretar como GFMotion esquelético |
| 19–21 | Expresiones de ojos |
| 22–24 | Expresiones de boca |
| 25–28 | Estados/efectos auxiliares, específicos del modelo |

Registra también el slot 29 si aparece: la ROM de control contiene datos que no
son GFMotion en esa posición; no asignes un nombre ausente en la fuente. En +5
(`Pet`) y +6 (`Movement`) hay otros slots 0 de reposo; no son intercambiables con
la espera de combate. En +6, 2 es caminar y 3 correr.

La premisa de que slot 0 era necesariamente incorrecto **no queda confirmada**:
las fuentes coinciden con la selección existente. El contraste de los GIF de
WikiDex de Garchomp, Incineroar, Weezing y Pheromosa con la caché permite conservar
ese catálogo; no acredita fidelidad de todos sus detalles. Pheromosa conserva un
defecto visual pendiente que no se resuelve escogiendo otra animación sin prueba.

| Control | Bloque/slot | Fotogramas ROM | Bucle | RMS al reposo | RMS temporal |
| --- | --- | ---: | --- | ---: | ---: |
| Incineroar | +4/0 | 40 | Sí | 0,19915 | 0,03079 |
| Garchomp | +4/0 | 60 | Sí | 0,12962 | 0,02364 |
| Pheromosa | +4/0 | 45 | Sí | 0,23731 | 0,00333 |
| Darmanitan-Zen | +4/0 | 1 | Sí | 0 | 0 |
| Weezing, cuerpo | +4/0 | 80 | Sí | 0,23951 | 0,03789 |

Conserva el idle estático de Darmanitan-Zen: no exijas pistas ni movimiento a un
clip explícito de pose estática. Conserva los cuatro fallbacks GIF de Gourgeist y
Wormadam; este catálogo no resuelve sus recursos compartidos.

**Weezing:** mantén el slot 25 adicional, bucle de 100 fotogramas para gas/UV,
y la composición existente de 400 fotogramas. No sustituyas el cuerpo por ese
clip. Las cifras de la tabla miden el cuerpo original, antes de componer efectos.

### Entrenadores: catálogo observado en los 14 paquetes

| Slot físico | Fotogramas | Bucle | Identificación |
| --- | ---: | --- | --- |
| 0 | 26 | No | Acción sin nombre verificado |
| 1 | 48 | No | Acción sin nombre verificado |
| 2 | 70 | No | Acción sin nombre verificado |
| 3 | 40 | Sí | Otro bucle/pose; no usar como standing |
| 4 | 40 | Sí | Standing seleccionado explícitamente |
| 5 | 75 o 90 | No | Acción sin nombre verificado |
| 6–8 | 90, 80, 47 | No | Presentes en Kukui; sin nombre verificado |
| 9 | — | — | Ausente |
| 10 | 35 | No | Acción sin nombre verificado |
| 11–14 | 90, 80, 47, 120 | No | Presentes en Kukui; sin nombre verificado |
| 15 | 44 | No | Acción sin nombre verificado |
| 16–18 | — | — | Ausentes |

El selector anterior devuelve **3 en los catorce paquetes del pool**. Los casos
0/1/4 descritos antes corresponden a otras entradas exploradas, no a estos rivales.
El hecho de que 3 sea el primer bucle no acredita que sea la espera deseada.

| Id del paquete | RMS temporal slot 3 | RMS temporal standing 4 |
| --- | ---: | ---: |
| rojo | 0 | 0,00468 |
| azul | 0 | 0,00499 |
| destra | 0 | 0,00430 |
| acromo | 0,00314 | 0,00470 |
| cintia | 0,00087 | 0,00418 |
| dexio | 0,00167 | 0,00921 |
| aza | 0,00133 | 0,00364 |
| guzman | 0,00126 | 0,00548 |
| kiawe | 0,00203 | 0,00839 |
| kukui | 0,00062 | 0,00324 |
| lulu | 0,00498 | 0,00525 |
| francine | 0,00113 | 0,00741 |
| sina (identidad rechazada) | 0 | 0,01499 |
| blasco | 0,00096 | 0,00401 |

Contrasta `scripts/.cache/arbol/trainer-slot-poses.png`: muestra esqueleto 3/4 y
las referencias estáticas locales de Rojo, Cintia, Guzmán y Kukui. Guzmán está
erguido en 3 y agachado en 4; Rojo cambia también la postura de las piernas.
Las referencias locales proceden de Showdown, según
`src/generated/arbol/sprites-manifest.json`; no las presentes como GIF de WikiDex.
Las páginas de [Cintia](https://www.wikidex.net/wiki/Cintia) y
[Guzmán](https://www.wikidex.net/wiki/Guzm%C3%A1n) aportan contexto visual de SL,
pero no documentan índices de animación.

La caché WikiDex disponible contiene GIF de Pokémon, no clips de entrenadores.
`wikidex_compare.py` solo recorre Pokémon. Falta comparar el standing renderizado
con clips reales de combate de los entrenadores; un gráfico VS aislado no prueba
una espera animada. **La entrada 73 sigue sin acreditar la identidad de Sina**:
seleccionar el standing de ese modelo no corrige su identidad. No aceptes su
re-render como asset de Sina.

### Inventario reproducible, pruebas y re-render

Consulta [`model-motion-audit.csv`](../data/arbol/model-motion-audit.csv): contiene
cada slot de los cinco Pokémon de control (+4/+5/+6) y los catorce entrenadores,
con duración, bucle, pistas, dos distancias y SHA-256 del clip sin publicar assets.
El informe de los **555 registros Pokémon del catálogo** y los 14 paquetes de
entrenadores queda en `scripts/.cache/arbol/motion-audit.json`: 17.578 slots
inventariados. Hay 14 registros sin esqueleto accesible (incluidas formas fuera
del pool); entre los 541 con modelo, 539 slots 0 son bucles de 1–160 fotogramas
y dos están vacíos (Wormadam Sandy/Trash). No confundas esos recuentos con los
501 requisitos Pokémon del manifiesto del pool.
Las distancias son RMS de los orígenes globales de todos los huesos, divididas
por la diagonal del esqueleto de enlace. Usa nueve fases uniformes, incluidos
ambos extremos: `restRms` compara con enlace y `travelRms` con la fase cero.
No son máximos, no miden el giro de un hueso terminal sin desplazar su origen
y no deben comparar especies como si compartiesen proporciones o huesos de efecto.

```sh
ROM='/home/quimi/Escritorio/github/daily-pwt/scripts/.cache/arbol/rom/Pokemon Ultra Moon (Europe) (En,Ja,Fr,De,Es,It,Zh,Ko).3ds'
python3 scripts/rom/audit_usum_motions.py "$ROM"
python3 scripts/rom/audit_usum_motions.py "$ROM" --only incineroar,garchomp,weezing,darmanitanzen,pheromosa,rojo,azul,destra,acromo,cintia,dexio,aza,guzman,kiawe,kukui,lulu,francine,sina,blasco --blocks 4,5,6 --out scripts/.cache/arbol/motion-audit-controls.json --csv data/arbol/model-motion-audit.csv
IDS=$(node -p 'require("./data/arbol/model-motion-rerender.json").ids.join(",")')
python3 scripts/rom/usum_models.py "$ROM" --pool --force --only "$IDS"
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --force --only "$IDS"
```

La lista separada [`model-motion-rerender.json`](../data/arbol/model-motion-rerender.json)
incluye los 14 paquetes afectados y cinco Pokémon de control; no reemplaza los
pendientes de `model-rerender.json`. Reextrae antes de renderizar. La política
`standing-slot-4-v2` invalida la caché anterior de entrenadores, y la reanudación
comprueba también el slot real del glTF. Los Pokémon no cambian de clip ni
requieren un re-render por esta selección.

Las pruebas sustituyen el requisito anterior «primer bucle» por «slot físico 4»:
cubren bucles anteriores, huecos, ausencia/clip inválido, caché antigua, inventario
numérico, los 14 paquetes con ROM opcional, el idle estático y el efecto de Weezing.
El coordinador ejecuta las suites y revisa el render, según el reparto del encargo:

```sh
USUM_ROM="$ROM" python3 -m unittest discover -s scripts/rom -p 'test_*.py'
```

La inspección directa del selector devuelve 4/40/bucle en los 14 paquetes y
rechaza los 14 glTF antiguos para reanudación. Los cinco controles Pokémon
conservan +4/0; Weezing devuelve el compuesto de 400 fotogramas y efecto 25.
La sintaxis de los cuatro ficheros Python editados se ha comprobado con `ast.parse`.
No se han ejecutado suites, abierto Chromium, regenerado glTF ni renderizado
sprites en esta edición. La inspección de ROM y hojas de caché no sustituye las
pruebas del coordinador ni la revisión visual final del lote.


## Entrega 15: cara abierta y controles celulares (30/11/2026)

Renderiza con `--force` los cinco ids de `data/arbol/model-rerender.json` v9.
No reextraigas: los glTF conservan los datos necesarios. La entrega 14 está
aceptada por el coordinador; no vuelvas a cambiar las entradas comunes de
iluminación para compensar diferencias de brillo de las hojas.

- **Spiritomb:** conserva la cola compartida de envoltura, discos y cara de la
  sección «Spiritomb: orden de capas y fuegos fatuos». Excluye también el casco
  del pase de cara `PDC_pm_rotom_BodyALW` únicamente cuando conviva con
  `PDC_pm_mikaruge_IncALW`. Sus ojos y boca son superficies abiertas: el casco
  invertido puede escribir profundidad sobre ellas, igual que sobre los discos.
  Conserva el TEV, ONE/ZERO, la profundidad original de la cara y los contornos
  de Rotom fuera de esa familia. Esta prevención no acredita que el casco sea
  la causa del aviso del usuario: la caché entregada ya muestra cara en
  `0000.png`, en muestras cada seis fotogramas hasta `0120.png` y en la hoja
  10. Las tres pistas faciales tienen 126 muestras y exactamente una variante
  visible por muestra. No atribuyas el aviso a transparencia ni lo cierres sin
  contrastar el artefacto que está viendo el usuario y su sello de render.
- **Reuniclus:** limita la compatibilidad a `Poke` +
  `PDC_pm_uniran_CellGRE`. El TEV suma azul y alfa de vértice en el alfa de
  etapa 2; la geometría exporta RGB blanco y alfa fijo 0.5 (Front) o 1 (Back).
  Usar esos atributos directamente satura la cobertura. El verde de
  `gfSecondary` añade además color en etapa 2 y alfa en etapa 4. Las entradas
  de iluminación comunes no reproducen esos controles de escena.
  Como **aproximación de reposo**, entrega azul de vértice cero, multiplica
  su alfa almacenado por `1 - abs(N·V)` y neutraliza solo el verde secundario
  aditivo. El término angular es una aproximación del borde, no una fórmula
  descodificada del programa Poke. Conserva normales y vista en el mismo espacio.
  Mantén las seis etapas TEV, constantes diferentes Front/Back, alfa de ambas
  texturas, GREATER que cero, SRC_ALPHA/ONE_MINUS_SRC_ALPHA y ausencia de
  escritura de profundidad. No copies el verde de Front sobre Back ni ocultes
  la envoltura: conserva la cobertura del atlas en el centro y permite el
  brillo de borde original mediante las constantes del propio TEV. La fuerza
  del borde, composición entre capas y fidelidad final requieren render.
  La familia también aparece en dos materiales de Flygon y en uno de cada
  Greninja/Greninja-Ash: incluye estos usuarios en la regeneración y el contraste
  de transparencia. No limites el arreglo por nombre de especie.

### Repaso local de las 25 hojas

Se han inspeccionado `hoja-00.png` a `hoja-24.png`, con el sprite propio a la
izquierda. Ignora brillo, pose, fase del movimiento y tamaño de la comparación.
Las hojas conservan diferencias de iluminación que la entrega 14 acepta;
no uses la puntuación impresa como diagnóstico de material incorrecto.

- **00–02:** Reuniclus-back es una silueta blanca; aplica la compatibilidad
  celular y valida transparencia y cuerpo interior. Los demás contrastes de
  este grupo no justifican recolorear especies ni deshacer las LUT aceptadas.
- **03–09:** Vivillon-back (03) presenta alas blancas frente al patrón rosa
  de referencia. El atlas local `pm0708_11_BodyB1.tga` ya es blanco/gris:
  no se puede resolver cambiando únicamente brillo o mezcla. Queda pendiente
  contrastar la variante/patrón y sus texturas en ROM antes de sustituirlos.
  No se ha identificado otro defecto de causa común demostrable en estas hojas.
- **10–14:** Spiritomb-front tiene cara en 10; conserva la comprobación del
  artefacto denunciado. Comfey (10/13), Chimecho (13) y Buzzwole (15) no aportan
  evidencia suficiente de un defecto adicional al separar pose/brillo/fase.
  Torkoal (12) sigue sin la nube de referencia: su familia FireSten_cotoise
  permanece excluida como auxiliar y falta reproducir su programa de geometría.
  No actives su casco como sustituto de la nube.
- **15–21:** Pheromosa-back (19) conserva el cuerpo y las capas muy
  transparentes frente a la superficie clara de referencia; queda pendiente
  estudiar las máscaras/capas, sin forzar opacidad global. Los fuegos de
  Moltres, Marowak-Alola y Rapidash quedan como controles aceptados; no se
  deduce una corrección nueva de las diferencias de una sola fase.
- **22–24:** las parejas con referencia no justifican otra corrección de causa
  común. Las filas «sin referencia» no permiten acreditar fidelidad; conserva
  los cuatro fallbacks y no las cuentes como errores ni coincidencias.

`unresolved` v9 mantiene Spiritomb/Reuniclus hasta validar el nuevo render y
enumera Vivillon, Pheromosa y Torkoal como pendientes sin solución acreditada.
No representa fallos nuevos de extracción ni obliga a regenerar todo el lote.

### Verificación e integración

Las regresiones nuevas cubren exclusión del casco facial sin alterar Rotom,
alcance exclusivo de CellGRE, conservación del TEV/descarte/mezcla y de los
metadatos. Los contratos opcionales con ROM comprueban los canales celulares,
los atributos originales de ambas capas y la visibilidad facial en todo el bucle.
La edición solo comprueba sintaxis, generación de GLSL del manifiesto y espacios;
el coordinador ejecuta las suites y renderiza, según el reparto del encargo:

```sh
(cd scripts/rom && python3 -m unittest -q)
npx vitest run scripts/lib
IDS=$(node -p 'require("./data/arbol/model-rerender.json").ids.join(",")')
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --force --only "$IDS"
```

Renderiza ambos lados de los cinco ids y los controles disponibles de
`validationIds`. Comprueba varias fases sobre fondo oscuro y claro,
especialmente cara completa y roca de Spiritomb y transparencia de la célula.
La ausencia de Chromium en este sandbox impide acreditar el resultado visual.
Las capturas móvil/escritorio y las revisiones `web-design-guidelines` y
`armonia-visual` corresponden al coordinador; no se han usado herramientas
externas, cambiado permisos, ejecutado suites, hecho commits ni pushes.

## Entrega 13: nubes beige/oliva de Weezing (30/11/2026)

**Reextrae Weezing y renderiza ambos lados con `--force`**. Usa
`data/arbol/model-rerender.json` (versión 7) y renderiza también todos sus
`validationIds`. Esta entrega sustituye la cobertura y el tinte de entrega 12.
No requiere reextraer los controles si conservan los glTF de entrega 11.

- **Color:** conserva el TEV y las constantes `[189,182,133,255]` y
  `[117,107,46,127]`. Usa `vertex.a = 0` como entrada de paleta. El alfa de
  etapa 1 interpola esos colores: no es cobertura de nube. Conserva el alfa
  final sólido y ONE/ZERO; no uses luminancia, tinte gris ni opacidad 0.65.
  La referencia del juego muestra nubes beige/oliva casi opacas.
- **Silueta:** trata los índices FireGeom B1/B2 como anclas independientes
  (4 y 5 puntos en la ROM), no como triángulos entre cráteres. Expándelos a
  quads orientados hacia la cámara, conservando pesos, huesos y tamaño de
  vértice. Muestrea las ocho celdas horizontales de `FireGeomA`, que contienen
  las siluetas redondeadas reales, con UV y alpha test originales (`0x3361`,
  GREATER que 51/255). No dibujes el color auxiliar. FireSten sigue pintando
  su TEV sobre el stencil resultante. Excluye FireCore solo de esta familia:
  su fallback convencional añade conos a la misma referencia y destruye la
  silueta de las nubes. Conserva las dependencias de stencil y su cola común.
- **Animación comprobada en ROM:** la espera slot 0 dura 80 fotogramas y
  deja fijas las UV de efectos. El slot 25 del mismo bloque es un bucle de
  100 fotogramas con UV FireGeom/FireCore variables, visibilidad intermitente
  de B1/B2 y escala de FeelerX/Y (aproximadamente 0.05–1.25 en las muestras
  inspeccionadas). Superpone solo huesos ausentes del reposo y sus canales
  UV/visibilidad; conserva el movimiento corporal original. Usa el mínimo
  común múltiplo (400 fotogramas, 13⅓ segundos) para cerrar ambos periodos sin
  reiniciar el efecto cada 80 fotogramas. `effect_motion_slot` registra la
  procedencia; `gfUvAnimation` almacena matrices a 30 Hz por unidad. Anima
  esas matrices tanto al encuadrar como al renderizar. No apliques la selección
  de slot ni el billboard a otras familias de fuego.
- **Límite de fidelidad:** la expansión es una compatibilidad con el programa
  de geometría, no su emulación binaria. El diámetro usa el canal rojo del
  tamaño de vértice normalizado por 100 unidades y la escala de skinning.
  El multiplicador 100 y la orientación hacia cámara son aproximaciones
  explícitas; deben contrastarse con el GIF del juego. No afirmes que son
  constantes descodificadas del shader. El encuadre incluye las esquinas de
  los billboards, no solo sus centros. El resto de fuegos conserva su ruta.

Las regresiones cubren expansión de los cuatro puntos (incluido el cuarto,
que quedaba fuera de un triángulo completo), alcance exclusivo dogars,
paleta/mezcla sólida, composición de periodos sin sustituir el cuerpo y
exportación opcional desde ROM del slot secundario y las matrices variables.
El test de entrega 12 cambia porque la cobertura suave y el gris contradicen
la referencia del juego; no cambies las expectativas de los controles.

**Verificación del encargo de edición:** inspección local de ROM en solo
lectura, referencia visual, sintaxis Python/JavaScript y diff. El coordinador
debe ejecutar `cd scripts/rom && python3 -m unittest -q` y
`npx vitest run scripts/lib`; las suites no se ejecutan aquí por el reparto
explícito del encargo. Chromium no arranca en este sandbox. Quedan pendientes
render, capturas de móvil/escritorio, ambos lados y fases con/sin gas, y
contraste del tamaño y la posición de cada nube con el GIF. Las revisiones
`web-design-guidelines` (requiere obtener sus reglas externas) y
`armonia-visual` quedan a cargo del coordinador: este encargo prohíbe
herramientas externas y asigna el render al coordinador. No acredites el
resultado visual solo con regresiones numéricas.

## Entrega 11: muestreo de máscaras y auxiliares de fuego (30/11/2026)

**Reextrae y renderiza con `--force`** los ids de
`data/arbol/model-rerender.json`, con los comandos de la entrega 9. El glTF
necesita `magFilter`, `minFilter` y `minLod` en cada unidad y filtros explícitos
en sus samplers. El visor rechaza fuegos de cachés antiguas sin esos campos.
Conserva los controles de la entrega 10; incluye Salazzle, Torkoal y Weezing
por sus familias Fire. Esta entrega sustituye las instrucciones anteriores de
no reextraer y la consideración de FireWing como superficie de color visible.

- **Causa comprobada en datos:** `GFTextureCoord` almacena, después de wrap,
  los filtros de magnificación/minificación y el LOD mínimo. El exportador los
  omitía: glTF/Three seleccionaba filtros lineales y generaba mipmaps para un
  PNG que solo exporta el primer nivel. En Moltres y Marowak-Alola las unidades
  Fire usan magnificación 0 y minificación 2 (texel nearest). Sus máscaras
  FireCore tienen blanco en el primer texel y negro en el último, con wrap
  REPEAT. El filtro lineal mezcla ambos extremos cerca de la costura: obtiene
  alfa positivo donde nearest devuelve cero. La prueba de alfa real de
  FireCore, `0x61` (GREATER que cero), acepta ese fragmento artificial. El
  stencil permite entonces al consumidor dibujar el color sobre el borde de
  la geometría. Esto explica un mecanismo capaz de producir la línea; la
  desaparición del defecto sigue pendiente de comprobar mediante render.
- **Muestreo:** exporta los filtros GF y distingue samplers también por sus
  filtros, aunque compartan imagen y wrap. Usa el filtro dentro del nivel
  original; no generes niveles nuevos a partir del PNG de nivel cero. Esta
  limitación también afecta a materiales que tengan varios mipmaps originales:
  el exportador no los reproduce. No confundas esta solución con su emulación.
- **Alfa y paleta:** conserva las seis etapas TEV y el descarte originales.
  FireCore obtiene cero exacto en los texels negros. FireSten usa el alfa
  intermedio para interpolar colores y después carga alfa constante 255; ese
  alfa final no es una máscara de cobertura. No añadas un fade por UV, ni uses
  el alfa de FireSten como recorte, ni eleves el umbral para ocultar la costura.
- **Auxiliares:** fuerza `colorWrite=false` en FireCore/FireGeom, incluso si no
  se encuentra un consumidor. Si producen stencil consumido, ejecútalos sin
  escritura de profundidad y conserva su descarte/pruebas/stencil. No ocultes
  un helper consumido antes de que prepare la máscara. Impide crear un casco
  para cualquier pasada sin color. Las superficies ordinarias conservan sus
  permisos de profundidad y color; la exclusión de contornos de familias de
  fuego de la entrega 10 sigue aplicando.

Las regresiones cubren lectura de filtros, conversión a samplers de nivel cero,
auxiliares visibles solo para stencil y máscaras de escritura. El contraste
opcional con ROM de solo lectura comprueba filtros exportados y el alfa cero
frente al alfa lineal positivo en las costuras reales de ambas especies.

El coordinador debe ejecutar `cd scripts/rom && python3 -m unittest -q` y
`npx vitest run scripts/lib`, reextraer y revisar ambos lados de Moltres y
Marowak-Alola, además de los controles de `validationIds`. Las suites y el
render no se ejecutan en el encargo de edición. Chromium no arranca en este
sandbox; la validación visual y las revisiones `web-design-guidelines` y
`armonia-visual` quedan a cargo del coordinador. No des por resuelto el aspecto
visual solo por superar las regresiones numéricas.

## Entrega 10: bordes, glow de espera y cuerpo compartido (30/11/2026)

Renderiza con `--force` los ids de `data/arbol/model-rerender.json`. Conserva
los controles aceptados de la entrega 9; añade Charizard, Charizard-Mega-X y
Blaziken-Mega porque comparten la familia FireSten. No requiere reextraer si
los glTF ya incluyen los colores fijos y el TEV de la entrega 9.

- **Fuegos de Moltres y Marowak-Alola:** no atribuyas todos los bordes al
  casco: sus materiales FireSten (EdgeType 2) y FireCore (4) ya lo excluyen.
  Moltres sí tiene un casco en Body00, cuya geometría llega hasta las alas.
  Excluye los cascos en familias con FireSten de paleta para evitar siluetas
  rígidas bajo las llamas. Los productores FireWing, aunque no escriben color,
  conservaban escritura de profundidad; sus superficies pueden quedar delante
  del consumidor y recortar su color. Cuando preparan un stencil consumido,
  conserva su descarte, prueba de profundidad y stencil, pero desactiva la
  escritura de profundidad. No ocultes los productores: perderías la máscara.
  Esta adaptación al sprite transparente necesita contraste WebGL de ambos
  lados; no acredita por sí sola la desaparición visual del borde.
- **Xurkitree:** GlowInc00/01 usa `pm_chonchie_Glow`, coordenadas proyectadas
  (fuente 4, mapping 2) y SRC_ALPHA/ONE para RGB y alfa. La mezcla aditiva ya
  se respeta; cambiarla a normal no reproduce el control original. Oculta esa
  familia aditiva en los sprites de espera mientras falte su programa de
  proyección/control de escena: usar normales como UV deja un halo persistente.
  Conserva los materiales opacos incandescentes y Env. No presentes esta
  omisión como una reproducción del glow original ni la apliques a los iris.
- **Guzzlord:** la recuperación de albedo de la entrega 9 solo afectaba a
  BodyInc/Orange_Eye. Body00 y BodyVco00 usan `PDC_Body_ShadowALW` y el mismo
  atlas Body1, por lo que dientes y garras seguían pasando por las entradas de
  iluminación aproximadas. Recupera el RGB del albedo también en ese pase
  cuando otra superficie incandescente comparte exactamente el atlas y existe
  Orange_Eye en la familia. Excluye el casco de esas capas. Conserva las seis
  etapas TEV, alpha test y cobertura; no aclares globalmente el sprite ni
  sustituyas la paleta. Buzzwole comparte familia y queda entre los controles.
- **Regresión del test:** conserva íntegro el programa TEV y exige que la única
  sentencia añadida por la recuperación incandescente escriba RGB. Comprueba
  BLEND, MASK y OPAQUE con alfa de control no unitario. No busques la primera
  aparición de `gfOutput.rgb = clamp(gfTex0.rgb`: las etapas previas pueden
  generar el mismo prefijo y confundirlo con la recuperación final.

Ejecuta las suites Python y Vitest del apartado siguiente y compara el render
frontal/trasero de los cuatro casos y de los controles antes de lanzar el lote.
La sintaxis local y los datos de los glTF no sustituyen esa validación visual.
El coordinador ejecuta las suites y el render; las revisiones de
`web-design-guidelines` y `armonia-visual` quedan a su cargo, sin acceso externo
ni Chromium en el sandbox de edición.


## Entrega 9: fuegos y entradas especiales (30/11/2026)

Reextrae con `--force` los ids de `data/arbol/model-rerender.json` antes del
render. Conserva los seis controles de `validationIds` en la revisión visual.
La extracción cambia: los glTF anteriores omiten atributos de color fijos.
Las reglas de esta entrega sustituyen las de la entrega 8 donde difieran.

```sh
IDS=$(node -p 'require("./data/arbol/model-rerender.json").ids.join(",")')
python3 scripts/rom/usum_models.py '/ruta/a/Ultraluna-descifrada.3ds' --pool --force --only "$IDS"
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --force --only "$IDS"
(cd scripts/rom && python3 -m unittest -q)
npx vitest run scripts/lib
```

### Causas comprobables y correcciones

- **Moltres / Charizard-Mega-Y:** FireSten usa dos etapas multiply-add con
  `vertex.a * constant.a + constant.rgb`. Con el atributo blanco por defecto,
  la constante naranja `[255,50,26,127]` se transforma aproximadamente en
  `[255,177,153]` antes de interpolar: el sesgo blanco explica el rosa. No
  interviene una LUT de paleta ni una conversión BGRA. Para la familia
  `FireSten_lizardon` con stencil EQUAL, usa alfa de entrada cero como
  **aproximación estática del control del programa de vértice**: conserva
  íntegros los extremos RGB almacenados y todas las operaciones/máscaras TEV.
  No presentes esta sustitución como una emulación del shader de vértice.
  No la apliques al FireBelt de Incineroar ni a materiales sin ese stencil.
- **Rapidash / Moltres:** el orden topológico de la entrega 8 permite dibujar
  CoreB, CoreC y después sus consumidores. Si se solapan, CoreC reemplaza la
  referencia que necesita StenB. Dibuja cada componente de dependencias de
  stencil de forma contigua, incluidos todos sus productores y consumidores
  repetidos. Un mero «productor antes que consumidor» no basta.
- **Rapidash:** conserva también el color fijo por submalla de los registros
  PICA 0x232–0x235. La ROM tiene una submalla CoreC con color fijo cero; el
  exportador la sustituía por blanco al no encontrar COLOR en el buffer.
  Reutiliza el decodificador float24 de skinning, con su permutación al registro
  de shader, y exporta COLOR_0 float normalizado por 255 para no redondear
  valores como 12,75 o 127,5. No cambies colores que ya vienen en el buffer.
- **Marowak-Alola:** la misma suma blanca lleva los extremos verde/verde claro
  a cian/blanco. Además, el productor FireCore escribe un color auxiliar
  `[129,129,0]` junto a su máscara. Deshabilita su escritura de color cuando
  un consumidor EQUAL lo utiliza; conserva profundidad, descarte y stencil.
  Así los fragmentos del productor no cubiertos por el consumidor dejan de
  exportar un halo de color auxiliar. Esta es una adaptación al framebuffer
  transparente, pendiente de comprobar en bordes con antialiasing.
- **Guzzlord:** las familias `reshiram_BodyInc_BodyShadow` y `0876_Orange_Eye`
  reciben controles de iluminación/incandescencia que el renderer aproxima;
  reproducir las seis operaciones TEV no reproduce esas entradas de escena.
  El albedo de unidad 0 contiene los detalles amarillos. Usa ese albedo más
  un brillo LUT limitado (0,15, modulado por el rojo de la máscara: unidad 1
  en BodyInc y unidad 2 en Orange_Eye), conservando
  el alpha test y cobertura calculados por TEV. Esta **aproximación por familia**
  sustituye el RGB final; no es una corrección del formato de constantes ni
  demuestra que se hayan emulado sus controles originales. Incluye en el lote
  las otras seis especies extraídas que usan esas familias.
- **Cofagrigus:** los brazos usan BodyC, atlas gris neutro y el pase
  `PDC_BodyALW`, EdgeType 3, stencil ALWAYS/REPLACE; no son los materiales Env
  dorados. La ROM conserva color fijo con alfa 178,5/255, que no representa
  transparencia de sprite en su mezcla ONE/ZERO. Para esa combinación de
  shader/EdgeType/stencil, representa el RGB como silueta oscura opaca (0,06
  en RGB codificado), **aproximación del tratamiento de silueta del motor**.
  El valor oscuro reproduce el requisito negro/gris oscuro comunicado por el
  usuario; no se ha obtenido de un shader emulado ni de una captura del juego.
  No generalices EdgeType 3 a un significado universal: esta combinación solo
  aparece en Cofagrigus dentro de la caché inspeccionada. La excepción se
  justifica por ese pase especial y no modifica carcasa, Env ni otras especies.

Mantén el generador TEV numérico sin cambios: las aproximaciones de entradas y
salidas viven en `generateMaterialTevGLSL`, separadas de `generateTevGLSL`.
No uses estas aproximaciones como prueba de fidelidad al hardware. Conserva las
paletas RGBA, las asignaciones y las LUT originales para poder sustituirlas al
emular los programas de vértice y la iluminación de escena.

### Verificaciones y límites de la entrega

La inspección local usa registros, atributos y texturas de la ROM de solo lectura,
los glTF de caché y la hoja `tev2.png` facilitada por el coordinador. El contraste
visual de referencia es el diagnóstico del usuario: naranja/amarillo macizo,
verde azulado, detalles amarillos y brazos oscuros opacos. **No se han consultado
imágenes nuevas del juego en internet**, por la prohibición de herramientas
externas de este encargo; ese contraste sigue pendiente.

Las regresiones nuevas cubren componentes contiguos de stencil, detección de
productores, alcance de aproximaciones, conservación del TEV de los controles y
exportación de colores fijos con ROM opcional. La expectativa de orden de la
entrega 8 cambia porque intercalar componentes ya no satisface la cobertura.
Comprueba sintaxis Python/JavaScript y espacios localmente; el coordinador ejecuta
las suites completas y renderiza. No acredites ausencia de regresiones, llamas
macizas, eliminación total del borde ni aceptación de las dos aproximaciones de
superficie sin revisar ambos lados y varios fotogramas. Comprueba especialmente
el cinturón de Incineroar al recuperar sus atributos fijos. Las capturas móvil y
escritorio, `web-design-guidelines` y `armonia-visual` corresponden al entorno de
navegador del coordinador: este sandbox no inicia Chromium ni herramientas externas.


## Entrega 8: cobertura del sprite y pases de stencil (30/11/2026)

Regenera PNG y WebP de los ids de `data/arbol/model-rerender.json`. Conserva
los glTF TEV v1: esta corrección no cambia la extracción, las constantes, las
LUT ni las operaciones RGB. Reextrae únicamente los modelos anteriores a TEV
según la migración de la entrega 7.

```sh
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --force
(cd scripts/rom && python3 -m unittest -q)
npx vitest run scripts/lib
```

### Causas y reglas del render

- **Cobertura:** conserva el alfa TEV durante las seis etapas y el alpha test.
  Después del descarte, escribe alfa 1 para los fragmentos `OPAQUE` y `MASK`.
  Con ONE/ZERO el juego escribe RGB sobre una escena opaca; su alfa de cálculo
  no representa cobertura del sprite. `NoBlending` desactiva el define
  `OPAQUE` de three.js, por lo que el render debe fijarla explícitamente.
  La lectura de un canvas con alfa premultiplicado divide RGB por ese alfa:
  no exportes directamente los canales auxiliares de los combinadores.
  Conserva el alfa y los factores originales en materiales `BLEND`.
- **Stencil:** dibuja cada productor ALWAYS/REPLACE antes de los consumidores
  EQUAL que comparten referencia y máscara. Conserva el orden de los pases
  independientes y fija `renderOrder` en las mallas para que three.js no los
  reordene por material o profundidad. No recolorees los productores: su color
  auxiliar deja de quedar por encima del consumidor cuando el orden es correcto.
  La dependencia se obtiene exclusivamente de los registros, sin nombres de
  material ni de especie. Comprueba también la habilitación de escritura y sus
  máscaras; un pase sin escritura de stencil no es un productor.

| Caso de la tanda recibida | Causa identificada |
| --- | --- |
| Charizard-Mega-Y | FireSten aparece antes de FireCore. Su EQUAL no encuentra el stencil preparado y termina visible el color auxiliar `[129,129,0]` del productor. |
| Moltres | Varias parejas de stencil están intercaladas; no todas las capas Core preceden a su consumidor. También conserva alfa de cálculo en superficies sin mezcla. |
| Rapidash | Varias parejas tienen al consumidor antes del productor; quedan huecos y regiones del color auxiliar oliva. |
| Volcarona | El alfa final de las alas es un control 82/255. El PNG recibido contiene 9.607 píxeles blancos con alfa 82 en el fotograma trasero 0: el readback satura los colores al desmultiplicar ese alfa. |
| Guzzlord | BodyInc termina con alfa cero de su constante 4; exportarlo como cobertura pierde las superficies y sus detalles amarillos. |
| Cofagrigus | Los pases Env conservan alfa de albedo/cálculo aunque no tienen mezcla. Fija la cobertura de los supervivientes del alpha test; el tono de la reflexión sigue dependiendo de la aproximación de iluminación/UV especial y debe contrastarse visualmente. |

No cambies RGBA/BGRA, índices de constantes ni el buffer TEV para compensar
estos defectos: la paleta de la llama exterior contiene naranja/amarillo y los
comandos del shader confirman el color oliva del productor. Corregir su paleta
ocultaría el fallo de orden y modificaría el efecto sin respetar sus registros.

El test de reanudación del lote debe simular una salida con materiales TEV v1.
Una fixture sin `materials` no representa una extracción válida desde la
entrega 7 y debe volver a extraerse; no relajes `reusable_model` para aceptarla.

### Verificación de la entrega

Las regresiones añadidas comprueban cobertura posterior al descarte, conservación
de alfa `BLEND`, orden entre parejas de stencil, referencias y máscaras de
lectura/escritura. La sintaxis Python/JavaScript y `git diff --check` se comprueban
localmente. El coordinador ejecuta las suites, compila los shaders, regenera las
salidas y compara ambos lados de los doce `validationIds` del plan, incluidos los
seis controles que ya se veían bien. No acredites ausencia de regresiones ni el
tono final de los brazos de Cofagrigus antes de esa comparación. Las revisiones
con `web-design-guidelines` y `armonia-visual` quedan para el entorno de navegador
del coordinador; este encargo excluye herramientas externas y Chromium no
arranca en el sandbox del colaborador.

## Entrega 7: TEV de la ROM (29/11/2026)

**Reextrae el lote completo.** La selección parcial de entregas 5–6 queda como
historial de diagnóstico; no la uses para migrar a TEV. El plan
`data/arbol/model-rerender.json` enumera todos los ids renderizables y conserva
los cinco sustitutos GIF. La lista no acredita sus asociaciones dudosas.

```sh
ROM='/home/quimi/Escritorio/github/daily-pwt/scripts/.cache/arbol/rom/Pokemon Ultra Moon (Europe) (En,Ja,Fr,De,Es,It,Zh,Ko).3ds'
python3 scripts/rom/usum_models.py "$ROM" --pool --force
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --force
(cd scripts/rom && python3 -m unittest -q)
npx vitest run scripts/lib
```

No pases `--only` para esta migración. El extractor invalida glTF sin
`extras.gfMaterial.tev.version == 1`; el render los rechaza **antes de abrir
Chromium**. La huella de render incluye `model-tev.mjs`. Las salidas y hojas
siguen en `scripts/.cache/arbol/`, ya ignorado. La reextracción no se ha ejecutado
para el lote completo en esta entrega.

### Formato leído

Consulta las estructuras de [GFShader](https://github.com/gdkchan/SPICA/blob/master/SPICA/Formats/GFL2/Shader/GFShader.cs),
[GFMaterial](https://github.com/gdkchan/SPICA/blob/master/SPICA/Formats/GFL2/Model/Material/GFMaterial.cs)
y [PICATexEnvStage](https://github.com/gdkchan/SPICA/blob/master/SPICA/PICA/Commands/PICATexEnvStage.cs)
en SPICA. `gftev.py` conserva los enums numéricos de PICA; no deduce operaciones
por el nombre del shader.

- **Paquetes:** lee las entradas `fsh` por su nombre interno GFShader. En Pokémon,
  conserva también los shaders del bloque `PS` de la parte 2 del contenedor `PC`
  del modelo principal: el envoltorio anterior solo copiaba modelo y texturas.
  Ese bloque incluye programas de vértice; solo se interpreta como TEV el programa
  cuyo nombre coincide con `GFMaterial.FragShaderName`.
- **GFShader:** sección `shader` en +0x10, longitud de sección en +0x18, nombre
  de 0x40 bytes en +0x20, longitud de comandos en +0x70 y comandos en +0xc0.
  Rechaza tamaños fuera de sección. Las cabeceras PICA codifican registro en
  bits 0–15, máscara de bytes en 16–19, parámetros adicionales en 20–30 y
  escrituras consecutivas en 31; cada comando se alinea a ocho bytes.
- **Etapas:** bases 0xc0, 0xc8, 0xd0, 0xd8, 0xf0 y 0xf8; desplazamientos 0/1/2/3/4
  para fuentes, operandos, operación, constante y escala. Fuentes RGB en nibbles
  0/4/8 y alfa en 16/20/24; operandos RGB en 0/4/8 y alfa en 12/16/20.
  Operaciones RGB/alfa en 0/16; escala = 1 << campo de dos bits.
  Registro 0xe0: actualizaciones RGB en bits 8–11 y alfa en 12–15 de etapas
  1–4. Color inicial del buffer en 0xfd (RGBA de menor a mayor byte).
- **Material:** tras sus cuatro nombres hash+cadena, sea `p` el cursor:
  hashes LUT en p+0/4/8; asignación de constante de cada etapa en p+17…22;
  seis colores RGBA en p+24…47; specular0/specular1/blend/emission/ambient/diffuse
  en p+48…71; EdgeType en p+72. La constante efectiva de cada etapa se toma de
  la paleta del material mediante su asignación, conservada como `constantIndex`.
  Uniforme de material `v_c[0]` en 0x2c0–0x2c8 selecciona las coordenadas UV:
  se decodifica su carga float32 WZYX y se exporta como `textureSources`
  (0–2 seleccionan UV; 3–5 conservan las fuentes especiales del programa de vértice).
- **LUT:** salta las cuatro tablas hash+nombre, caja/matriz, bloque de parámetros
  y huesos de `gfmodel`; alinea a 16 bytes, lee contador y longitud común de
  comandos. Cada registro LUT contiene hash+12 bytes reservados y su lista PICA.
  0x1c5 selecciona índice; 0x1c8…0x1cf cargan 256 muestras, valor de 12 bits /4095.
  Exporta las tablas asociadas por hash en `gfMaterial.luts` y los hashes originales.
- **Estado:** `gfState` conserva alpha test 0x104, mezcla 0x100/101 y color
  0x103, stencil 0x105/106, máscara/prueba de profundidad 0x107, culling 0x40,
  selectores de entrada LUT 0x1d0…0x1d2 y acceso a buffers 0x112…0x115. RGB y alfa de mezcla son independientes.

### Generador y sustitución de aproximaciones

`model-tev.mjs` genera GLSL para seis etapas RGB/alfa, con replace, modulate,
add, add-signed, interpolate, subtract, DOT3, multiply-add y add-multiply,
operandos por canal e inversión, escalas 1/2/4 y saturación. Las escrituras del
buffer copian **la entrada de la etapa**, después de sus lecturas; no copies
su salida, porque Garchomp y el cinturón de Incineroar la consumen después.
El alpha test conserva las ocho comparaciones, independiente de la transparencia.

`model-render.html` inserta el código en `MeshToonMaterial.onBeforeCompile`,
conservando skinning y normales de three.js. Cada unidad carga su textura sin
conversión sRGB y usa su matriz Maya completa y el UV seleccionado por el
material. Conserva RGB y alfa de vértice. Calcula colores de luz primario y
secundario aproximados con constantes de iluminación, escalones toon y las LUT;
el resultado TEV se convierte a RGB lineal antes de la salida sRGB de three.js.
Aplica factores/ecuaciones RGB y alfa reales, constante de mezcla, stencil,
prueba/escritura de profundidad y descarte de caras.

Los materiales TEV ya no pasan por las reglas manuales de color de FireSten,
FireCore/FireWing, FireBelt, Moltres, Env de Cofagrigus, BodyInc/ojos de Guzzlord,
alas de Buzzwole, paleta de Muk, multiplicación Beto o brillo de Tepig. Tampoco
se fuerza mezcla normal al cinturón: **BodyC es ONE/ZERO con alpha test** en la
ROM consultada. Su paleta efectiva es [3,4,0,2,2,5] y sus operaciones RGB son
[multiply-add,multiply-add,interpolate,add,modulate,replace]. Las reglas antiguas
siguen como compatibilidad de `materialPolicy` para metadatos sin TEV, pero el
render no acepta esos glTF. La mejora visual frente al render anterior requiere
comparación de capturas; no se acredita únicamente por leer las etapas.

Excepciones restantes: oculta `FireSten_cotoise` y su FireCore asociado (volumen
de humo), `FireGeom_*` y `megagangar_Mask`, porque requieren los programas de
vértice/geometría originales para interpretar su geometría auxiliar. No deduzcas
su cobertura del combinador de fragmento. El contorno por extrusión usa
`EdgeType == 0` en superficies opacas y excluye ojos/boca; no reproduce el
postprocesado de bordes de 3DS.

### Límites y validación pendiente

La cadena TEV se reproduce, pero no se emula el programa PICA de vértice/geometría:
las fuentes primarias proceden del color interpolado exportado. La iluminación
aproxima los argumentos de LUT con normal·luz y no reproduce tangentes, bump,
fresnel, posición de luces de la escena ni todos los selectores LUT conservados.
Las fuentes especiales de coordenadas (3–5), incluidas las usadas por
Cofagrigus y entrenadores, se aproximan con la normal; una unidad ausente,
UV ausente o textura procedural 3 usa un valor neutro. La matriz UV de cada
unidad es estática en el primer fotograma neutro de la espera, como en la
extracción anterior. El framebuffer RGBA transparente del sprite puede diferir
de la composición del juego sobre un escenario opaco (especialmente alfa
aditivo); no se corrigen factores por familia para esconder esa diferencia.
El cálculo usa flotantes y no reproduce el redondeo fijo de ocho bits por etapa.
WebGL/three.js aplica conjuntamente la escritura RGB y alfa; las máscaras de
canal PICA individuales no están emuladas. La lógica de color PICA se conserva
en registros, pero las operaciones lógicas distintas de copia no se emulan.

Las pruebas nuevas cubren registros sintéticos (máscaras de bytes, ráfagas,
operandos, escalas, asignación de constantes, límites), operaciones del generador,
lectura/escritura de buffer y alpha test. `test_gftev.py` consulta Incineroar
(BodyC/cinturón) y Garchomp si existe la ROM; configura otra ruta con `USUM_ROM`.
La ausencia de ROM omite solo esos casos. Los tests de caché exigen TEV; el
antiguo rechazo de comparaciones alfa ahora se sustituye por conservación del
registro porque las ocho comparaciones están implementadas.

Verificación de esta entrega: sintaxis Python/JavaScript y `git diff --check`;
lectura de shaders, LUT, fuentes UV y etapas de los 510 modelos del plan
(3.332 materiales, sin errores), generación GLSL de esos materiales y conversión
glTF en memoria de Incineroar y Garchomp con la ROM en solo lectura. Las suites Python/Vitest, compilación WebGL, render
completo, capturas móvil/escritorio y revisión `web-design-guidelines` y
`armonia-visual` quedan a cargo del coordinador por el reparto del encargo.
No se ha iniciado Chromium ni se han regenerado las salidas del lote.

## Uso y alcance

Ejecuta desde la raíz del repositorio, con Python 3, Pillow y NumPy disponibles:

```sh
python3 scripts/rom/usum_models.py '/ruta/a/Ultraluna-descifrada.3ds'
cd scripts/rom && python3 -m unittest -q
```

El extractor escribe `727.gltf`, `445.gltf` y `cintia.gltf` en
`scripts/.cache/arbol/models/`, y muestra un resumen JSON por modelo. Permite
`--out DIRECTORIO`; mantén ese destino fuera de los archivos versionados. Desde
Python, usa `extract(rom_path, out=OUT, pokemon=(727, 445), trainers=('cintia',))`;
las listas vacías omiten el grupo correspondiente.

Lee directamente la ROM NoCrypto; no la copia ni modifica. `Archive` lee la FATB
GARC y únicamente los rangos seleccionados, para evitar cargar los 1,3 GB del
archivo de Pokémon. Las salidas contienen geometría y texturas del juego: mantenlas
en la caché ignorada, junto con cualquier captura o informe generado.

`gfmodel.py` conserva la conversión de geometría/materiales del escenario y expone
la paleta de huesos de cada submalla. `gfanim.py` añade esqueleto, curvas, skin y
animación. `usum_models.py` selecciona recursos y escribe los resultados.

No hay cambio en la web ni sustitución de sus GIF en esta entrega. Un mismo
modelo sirve de frente y de espaldas cambiando la cámara. Conserva las coordenadas
y unidades originales al integrar; la altura de estos modelos ronda 175–192
unidades. glTF usa metros como convención: aplica la escala de presentación de
forma coherente en el consumidor si convierte las unidades.

## GARC de Pokémon: `a/0/9/4`

En Ultraluna europea hay 10.549 entradas: una tabla y 1.172 bloques de nueve.
La entrada 0 contiene 1.394 registros `<u16 base, u8 cantidad, u8 máscara>`;
los registros posteriores al 808 están vacíos. Para una especie de número `n`,
lee el registro `(n - 1) * 4`. El primer modelo es `1 + base * 9`; una variante
interna `v` está en `1 + (base + v) * 9`, con `0 <= v < cantidad`.

**No equipares variante interna con número de forma de Showdown ni de la dex.**
Incluye diferencias de sexo. Garchomp tiene tres bloques: 5716 y 5725 conservan
texturas `pm0445_00`, y 5734 usa `pm0445_51` (mega). El catálogo semántico descrito en «Lote del pool» selecciona la variante
por forma; el extractor de demostración mantiene la variante cero.
La máscara se conserva como dato observado; no se interpreta para seleccionar.

| Desplazamiento desde el modelo | Contenido comprobado |
| --- | --- |
| +0 | PC: GFModel principal en parte 0, otro GFModel en parte 1 y recursos auxiliares |
| +1 | PC de texturas normales, cabeceras GFTexture `13 12 04 15` |
| +2 | PC de texturas alternativas; corresponde al conjunto variocolor por la organización del archivo, pendiente contraste visual |
| +3 | PC con tabla de nombres/materiales y texturas auxiliares; no se usa para el PBR básico |
| +4 | PC de combate: `Fight/Idle`, slot físico 0 (catálogo de espera del apartado inicial) |
| +5 | PC de interacción (`Pet`); su slot 0 no sustituye al de combate |
| +6 | PC de locomoción (`Movement`); 0 reposo, 2 caminar, 3 correr |
| +7 | PC de movimientos adicionales, con numerosos slots vacíos |
| +8 | PC de dos partes de parámetros; no se interpreta |

| Modelo | Registro de tabla (base, cantidad, máscara) | Modelo | Texturas | Animación | Nombre interno |
| --- | --- | --- | --- | --- | --- |
| Incineroar 727 | (1039, 1, 1) | 9352 | 9353 | 9356, slot 0 | `pm0846_00` |
| Garchomp 445 | (635, 3, 7) | 5716 | 5717 | 5720, slot 0 | `pm0445_00_gaburias` |

El nombre interno de Incineroar no coincide con su número de dex; no busques
`pm0727`. El recurso contiene nombres `pm0846` y la referencia de shader `tora3`.
La espera de combate corresponde a `Fight/Idle`, slot físico 0 del bloque +4.
Consulta las fuentes y las limitaciones visuales en «Catálogo de espera»; no
selecciones por duración, recorrido ni por la posición en una lista compactada.

## Entrenadores: `a/1/7/4`

Hay 316 entradas. La entrada **41** es el contenedor CM cuyo GFModelPack contiene
`tr0052_00`: Cintia, identificada por los atlas de pelo rubio largo, rostro y ropa
negra. Contrasta cada identidad con el modelo renderizado; los atlas aislados no bastan
para asociar los 14 rivales. Sina permanece sin identidad verificable.
No confundas los números de entrada GARC con los nombres internos de entrenador.

El CM contiene seis partes. La parte 0 es el GFModelPack con modelo y texturas;
la parte 1 es GFMotionPack: contador u32 y ese número de offsets u32 **relativos
a +4**, con cero como slot ausente. Conserva los índices físicos y selecciona
el **slot 4** de standing. El slot 3 también es un bucle y no equivale al 4:
Guzmán queda erguido en el 3 y agachado en el 4. Falla si falta el slot catalogado,
sin buscar otro bucle. Esta regla cubre los paquetes de `TRAINERS`; no acredita
la semántica de otros entrenadores ni corrige la identidad rechazada de Sina.
Las partes auxiliares restantes no se exportan.
No uses aquí el parser PC: sus offsets tienen otra base.

## Offsets y estructuras

Todos los enteros y floats son little endian. Los offsets indicados son locales
al recurso, salvo mención explícita.

### Contenedores PC y CM

- `+0x00`: magic ASCII de dos bytes.
- `+0x02`: cantidad u16.
- `+0x04`: tabla de `cantidad + 1` offsets absolutos respecto al contenedor.
- Los slots pueden estar vacíos: dos offsets consecutivos iguales.
- Aplica `maybe_lz` al recurso y a sus partes antes de interpretarlos.

### Esqueleto GFModel

En el GFModel `17 21 12 15`, recorre las secciones desde `+0x10` mediante sus
cabeceras de 16 bytes y longitud u32 en `sección +8`. En el payload de `gfmodel`:

1. Cuatro tablas de nombres: contador u32 y registros de 68 bytes (hash y nombre).
2. Desde el final de la cuarta tabla: caja de 32 bytes, matriz de 64 bytes y
   parámetros de 32 bytes. El extractor exige matriz identidad; una matriz global
   distinta necesita una conversión explícita.
3. En `finTablas +0x80`: contador de huesos u32; después, 12 bytes reservados.
4. En `finTablas +0x90`: registros de hueso de longitud variable: nombre con
   longitud u8, nombre de padre con longitud u8, flags u8, escala float3,
   rotación Euler XYZ float3, traslación float3. No alinees cada hueso.

En Incineroar la cuarta tabla termina en `GFModel +0x938`, el contador está en
`+0x9B8` y el primer hueso empieza en `+0x9C8`; contiene 116 huesos. Resuelve los
padres por nombre y detecta nombres duplicados, padres inexistentes y ciclos.

El bit 0 de flags activa compensación de escala del padre: usa
`T · inversa(escalaLocalPadre) · R · S`. glTF necesita nodos auxiliares de
traslación y compensación antes del joint para conservar ese orden sin cizalla;
exporta también la inversa animada si la escala del padre cambia. Esta condición
aparece en Cintia. No elimines la compensación al simplificar el árbol.

### Paletas y atributos PICA

En los metadatos de submalla, después del nombre de material (longitud u32), hay
un contador de huesos u8 y 31 bytes de paleta. Después están los cuatro u32 de
cantidades y longitudes de buffers. El registro de shader 7 contiene índices
**locales a esa paleta**, y el 8 contiene pesos. `255` (o `-1` en atributos
constantes) es relleno sin peso; no es un índice de esqueleto.

Respeta formato, componentes y permutación de atributos de los comandos PICA.
Los atributos constantes no aparecen en el buffer: se cargan mediante `0x232`
(índice) y `0x233..0x235` (cuatro float24), y se remapean con `0x2BB..0x2BC`.
Con palabras `a,b,c`, los componentes float24 son:
`c & 0xffffff`, `(c >>24) | ((b &0xffff)<<8)`,
`(b >>16) | ((a &0xff)<<16)`, `a >>8`.
El float24 tiene signo, exponente de siete bits con sesgo 63 y mantisa de 16.
Esto importa en ojos y boca de Cintia, que usan influencias constantes.

Normaliza los pesos por su suma tras descartar rellenos. Rechaza pesos negativos,
suma cero, índices fuera de paleta o fuera del esqueleto. Exporta cuatro
influencias por vértice: `JOINTS_0` unsigned short y `WEIGHTS_0` float.
Conserva las UV sin invertir V, como exige el conversor de escenario existente.

### GFMotion v6

- `+0x00`: u32 `0x00060000`.
- `+0x04`: cantidad de secciones.
- `+0x08`: registros `<u32 tipo, u32 longitud, u32 offsetAbsoluto>`.
- Sección 0: fotograma final u32 y flags u32 (bit 0: bucle), seguidos por caja y
  datos auxiliares no exportados.
- Sección 1: cantidad de huesos u32, longitud del bloque de nombres u32,
  nombres con longitud u8 y relleno incluido en esa longitud.
- Después de nombres: por hueso, flags u32, longitud del payload u32 y nueve
  curvas en orden escala XYZ, rotación XYZ, traslación XYZ.
- Cada curva ocupa tres bits en flags. Tipos: 0 conserva reposo, 1 constante 0,
  2 constante 1, 3 un float, 4 Hermite cuantizada, 5 Hermite float. Rechaza 6/7.
- Hermite: cantidad de claves u32, tiempos u8 (u16 si fotograma final >255),
  alineación a cuatro bytes. En tipo 4 siguen cuatro floats (escala y offset
  de valor, escala y offset de tangente), luego pares u16 valor/tangente;
  descomprime como `q /65535 * escala + offset`. Tipo 5 usa pares float.
- Con bit 31 de flags **apagado**, la rotación es vector logarítmico de
  cuaternión: `q.xyz = v * sin(|v|)/|v|`, `q.w = cos(|v|)`. Con bit encendido,
  interpreta Euler XYZ. Tratar el vector logarítmico como Euler cambia la pose.
  Convierte también el reposo a logaritmo al suplir componentes ausentes.

Evalúa Hermite con tangentes por fotograma y exporta muestras inclusivas
`0..fotogramaFinal` a 30 Hz, con interpolación glTF LINEAR y cuaterniones de
signo continuo. Este muestreo reproduce las claves enteras; no conserva la curva
Hermite exacta entre muestras. glTF no define repetición en su núcleo: conserva
`animations[0].extras.loop = true` y configura el bucle en el reproductor.

## Validación de extracción

Ejecución local del extractor: **29/11/2026**, Ultraluna europea NoCrypto.
No se ha renderizado ningún modelo ni usado un validador externo de glTF.

| Modelo | Huesos | Vértices de buffers | Claves fuente | Claves glTF | Duración | Poses verificadas | Error máximo suma pesos float32 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Incineroar | 116 | 8148 | 1418 | 10578 | 1,333333 s | 41 | 4,85e-8 |
| Garchomp | 41 | 4449 | 454 | 4941 | 2 s | 61 | 4,85e-8 |
| Cintia | 77 | 4072 | 811 | 8569 | 1,333333 s | 41 | 4,66e-8 |

Las claves glTF cuentan muestras por canal; las claves fuente cuentan curvas
escalares, incluidas sus constantes. Los vértices cuentan buffers de submalla,
sin deduplicar. Los nodos auxiliares de compensación no cuentan como huesos.

Cajas `[mínimo XYZ] → [máximo XYZ]`, en unidades originales:

```text
727 reposo: [-127.890, 1.214, -114.391] → [127.890, 186.777, 32.794]
727 pose 0: [-96.227, 0.073, -60.345] → [113.601, 170.728, 136.068]
445 reposo: [-106.119, -27.402, -137.084] → [106.119, 191.988, 71.929]
445 pose 0: [-103.101, -0.474, -109.646] → [80.708, 190.990, 87.871]
cintia reposo: [-76.055, 0.000, -57.883] → [76.055, 175.392, 30.110]
cintia pose 0: [-54.265, -0.242, -73.072] → [44.023, 171.872, 40.780]
```

El extractor comprueba el rango de índices y pesos, calcula matrices inversas de
reposo y aplica skinning numérico a **todos** los fotogramas enteros. Rechaza cajas
no finitas, tamaños superiores a cinco veces la mayor dimensión de reposo o
inferiores al 5 %. Es una alarma de explosión, no una prueba de fidelidad visual.
Los JSON incluyen el resumen en `extras.validation` y los índices de origen.

`test_gfanim.py` añade pruebas sintéticas de esqueleto, jerarquía, inversas,
compensación, rotaciones, curvas Hermite, atributos constantes, pesos, contenedores
y mapeo. La prueba opcional de ROM comprueba los tres modelos, accessors,
cuaterniones, tiempos y recorrido glTF de la pose cero. Configura `USUM_ROM` para
otra ubicación; si no existe la ROM, esa prueba se omite.

Se ha ejecutado el extractor completo y compilación sintáctica con `py_compile`.
La suite `python3 -m unittest -q`, las comprobaciones generales del repositorio y
la integración corresponden al coordinador según el encargo; no se acreditan
aquí como ejecutadas.

## Sprites animados (entrega 2)

Regenera los glTF con el extractor antes de renderizar: los anteriores carecen del
estado PICA necesario para decidir el alfa. Desde la raíz, con las dependencias
Node del proyecto, Chromium de Playwright y Pillow con soporte WebP animado:

```sh
python3 scripts/rom/usum_models.py '/ruta/a/Ultraluna-descifrada.3ds'
node scripts/render-arbol-models.mjs
node scripts/render-arbol-models.mjs --size 384 --fps 30 --brightness 0.72 --saturation 0.9 --tint '#ffffff' 727 445 cintia
```

El segundo render sustituye las salidas de los mismos identificadores. Los
argumentos posicionales seleccionan glTF de `scripts/.cache/arbol/models/`;
los identificadores numéricos reciben cámara de Pokémon, y los demás de
entrenador. No se abre ningún puerto: Playwright sirve los recursos locales
mediante interceptación de rutas. Solo three.js se carga de jsDelivr, fijado a
**0.160.0**. Chromium usa `--use-gl=angle --use-angle=swiftshader`.

Cada modelo produce `<id>-front.webp` y `<id>-back.webp` bajo
`scripts/.cache/arbol/sprites3d/`. También se conserva cada PNG en el directorio
`<id>-<vista>/`, con `frames.json`: tiempos absolutos, nombres de fotogramas,
FPS efectivo, duración, tamaño, luz, materiales y cámara. Los seis sprites tienen
**384 × 384 px** por defecto; a 30 FPS, Incineroar y Cintia tienen 40 fotogramas
por vista y Garchomp 60. `--size` permite 64–2048 px; `--fps`, 1–120.

`pack_model_sprites.py` codifica WebP sin pérdida, alfa y repetición infinita;
reparte los milisegundos de cada fotograma para conservar la duración redondeada
del bucle. No duplica la muestra final. Si Pillow no tiene soporte de WebP
animado, conserva PNG + JSON como entrega alternativa. El renderer guarda `<id>-<vista>.hoja.png` con cuatro
fotogramas equidistantes sobre un ajedrezado y `<id>-<vista>.sprite.json` con
el resumen y los bytes del WebP. El empaquetador invocado directamente sin
`--individual`, y el renderer sin `--manifest`, conservan también las salidas
conjuntas `hoja.png` y `sprites.json`. La invocación directa del
empaquetador con los seis sprites de demostración produce una hoja de
1536 × 2472 px.

### Ojos, boca y alfa

La sección **3** de GFMotion contiene animación de material UV: contador de
materiales y longitud del bloque de nombres, cantidades de unidades por material,
nombres con longitud u8 y pistas por unidad. Cada pista tiene `<u32 unidad,
u32 flagsCurvas, u32 longitudPayload>` y cinco curvas: escala UV, rotación y
traslación UV. Usa los mismos tipos de curva que el esqueleto. `gfanim.py` aplica
el estado del **fotograma 0 de la espera** a las unidades y al
`KHR_texture_transform` de la textura base. Mantén ese estado fijo para la
expresión inicial; no se exporta el parpadeo ni se promete un catálogo semántico
de expresiones neutras para otras especies.

Incineroar tiene materiales `REye`/`LEye` y capas `RIris`/`LIris`; Garchomp tiene
`Eye`, sin iris separado. La boca de los Pokémon pertenece a geometría y atlas
del cuerpo; no hay material `Mouth` independiente en estos dos modelos. Cintia
usa `Eye` y `Mouth`, que comparten atlas y tienen transformaciones distintas.
Las transformaciones UV y el alfa son dos problemas independientes: conservar
la expresión inicial no corrige las piezas borradas por tratar máscaras como
transparencia.

**No deduzcas transparencia del alfa del PNG ni del alfa de vértice.** El alfa
de cuerpo y de normales es información del shader. Los registros de GFMaterial
mandan: `0x100` selecciona mezcla, `0x101` contiene ecuaciones y factores, y
`0x104` habilita comparación alfa, función y referencia. ONE/ZERO para color y
alfa equivale a material opaco; SRC_ALPHA/ONE_MINUS_SRC_ALPHA requiere mezcla.
Para GREATER, exporta `(referencia + 1)/255` como corte; para GEQUAL,
`referencia/255`. Las comparaciones no implementadas y los bloques sin estado
completo fallan explícitamente. No generalices por nombres como pelo o alas.

El bloque PICA se localiza después de la última unidad GFTextureCoord: 30 bytes
de coordenadas, 12 de filtros, alineación a 16 y cabecera de comandos de 32 bytes.
Su primer u32 indica longitud de comandos. `extras.gfState` conserva los
registros y factores; el visor exige esos metadatos para rechazar glTF antiguos
que inferían mezcla del PNG.

Comprobado en los tres modelos extraídos:

- Los cuerpos y ojos de ambos Pokémon son opacos.
- Los iris de Incineroar tienen mezcla `[6,7,6,7]` y comparación GREATER 0.
- `BodyC` de Incineroar tiene GREATER 0, sin mezcla de color.
- Pelo, cuerpo, ojos y boca de Cintia son opacos: el pelo no necesita recorte en
  este recurso.

El renderer conserva los factores de mezcla RGB del material; sobre el lienzo
transparente calcula el alfa como cobertura source-over, porque el framebuffer
del juego tiene fondo opaco. Elimina únicamente el cuarto componente del color
de vértice al renderizar; conserva los tres componentes RGB. Esto evita que la
máscara Vco borre geometría.

### Aspecto y cámara

`MeshToonMaterial` usa una rampa discreta de tres muestras `[60,160,255]`, luz
ambiental y luz direccional; un casco invertido negro extruido 0,6 unidades con
normales animadas añade el contorno. No se aplica casco a ojos, iris, boca ni
fuego para evitar manchas sobre las capas faciales. El tono nocturno se aplica
antes de convertir a sRGB; brillo y saturación son multiplicadores y `--tint`
modula el color. Es una aproximación: no reproduce los combinadores PICA, LUT,
rim lighting ni normales auxiliares. Las texturas `Chara_Rim_*` se conservan en
los glTF, pero no se interpretan como una rampa de iluminación. Tampoco se ha
identificado y convertido una LUT o textura de sombra del shader original.
El cinturón de Incineroar aproxima el fuego mediante naranja emisivo modulado
por FireSten; no convierte su ruido RGB en transparencia.

La cámara de Pokémon usa azimut 30° de frente y 210° de espaldas, con elevación
12° y 8°; el entrenador usa 20°/200°. Así el rival y su entrenador (arriba a la
derecha) miran a la izquierda y el Pokémon del jugador (abajo a la izquierda) a la
derecha, y se miran entre sí como en el combate del juego. *Descartado:* −22°/158°
y 0°/180° (se daban la espalda; lo vio el usuario el 29/11/2026). Conserva unidades originales, objetivo
`[0,92,0]`, distancia 1000 y campo vertical de 300 unidades en el plano del
objetivo. No ajusta cada especie a la misma caja ni recentra cada fotograma, para
mantener escala relativa y movimiento sin saltos. Estos ángulos son
**provisionales**: falta contrastarlos con capturas reales del combate USUM y
verificar encuadre durante el bucle completo. Los modelos nuevos que excedan el
campo fijo pueden requerir un ajuste común de cámara, no normalización por
especie.

### Verificación y limitación de esta entrega

El 29/11/2026 se regeneraron los tres glTF desde la ROM de solo lectura y se
inspeccionaron sus estados alfa y transformaciones UV. Pasaron comprobaciones
de sintaxis de Python y Node, y `git diff --check`. No se han ejecutado las suites,
reservadas al coordinador:

```sh
cd scripts/rom && python3 -m unittest -q
# Desde la raíz:
npx vitest run scripts/
```

`test_model_render.py` cubre alfa opaco/mezcla/recorte, ubicación del bloque PICA,
lectura de curvas UV, reparto de milisegundos, alfa y repetición del WebP y hoja
de contacto. `model-render.test.ts` cubre hemisferios de cámara, campo visual
común al cambiar resolución, muestras sin repetir el extremo y errores de entrada.

**Render bloqueado en este entorno:** Chromium termina al arrancar con
`FATAL:content/browser/sandbox_host_linux.cc:41` y `Operation not permitted`.
No se modifican permisos para sortearlo. No se han generado WebP ni `hoja.png`,
por lo que no hay tamaños en KB acreditados ni revisión visual. Ejecuta el
comando de render en el entorno del coordinador para producirlos y comprobar
especialmente rostro, dientes, contornos, pelo, transparencia y cierre del bucle.
No dar por cumplidos los criterios visuales hasta revisar esas capturas.

## Trabajo pendiente

1. Generar sprites y hoja, revisar frente/espalda y todo el bucle; contrastar
   cámara, iluminación y contorno con capturas reales de USUM. Registrar los
   tamaños desde los ficheros `*.sprite.json`. Confirmar la asociación nominal de Cintia con
   la tabla del juego y la clasificación semántica de los slots.
2. Interpretar LUT, combinadores, fuego, normales auxiliares, animación completa
   de material y visibilidad. Añadir selección semántica de expresiones y
   parpadeos; el fotograma UV inicial no sustituye esa implementación.
3. Resolver las filas `dudoso` del catálogo y los fallos del manifiesto; contrastar
   atlas y poses antes de integrar. Catalogar conjuntos variocolor. No equiparar
   variante interna con número de forma de Showdown.
4. Catalogar los demás paquetes y movimientos, y comprobar modelos con matrices
   globales distintas de identidad y otras variantes de formato. Los casos
   desconocidos deben fallar explícitamente, sin producir animaciones ficticias.
5. Integrar reproducción y carga en la pantalla de combate, sin publicar assets
   derivados de la ROM. El catálogo no se precarga al abrir la web.


## Lote del pool (entrega 3)

Desde la raíz del worktree:

```sh
python3 scripts/rom/usum_models.py '/home/quimi/Escritorio/github/daily-pwt/scripts/.cache/arbol/rom/Pokemon Ultra Moon (Europe) (En,Ja,Fr,De,Es,It,Zh,Ko).3ds' --pool
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --size 384 --fps 30
```

El primer comando lee el pool de los 14 rivales (`front`) y el del jugador
(`back`), une ambos lados por id y añade las megas permitidas por el objeto y
las formas de combate de Gen 7. Los ids de Showdown se conservan sin guiones
(`charizardmegax`, `raichualola`); `name` conserva el nombre con sufijos.
El pool contiene **447 ids originales y 501 ids con transformaciones**. El
catálogo incluye **555 formas** de las familias del pool, más Kyurem y Necrozma;
no es un catálogo de todas las especies de USUM. Los 14 entrenadores elevan
el manifiesto a **515 entradas**. Si cambian los datos, el recuento lo proporciona
el resumen final; regenera el catálogo si aparecen familias nuevas.

Cada glTF se llama `<id>.gltf`. `manifest.json` contiene `version: 1` y `models`:
id, `kind` (`pokemon`/`trainer`), `sides`, `file`, `source`, `status`, `reason` y
validación numérica cuando está disponible. En Pokémon, `source` conserva GARC, entrada,
especie, variante interna, cantidad de variantes y nombres de texturas.
Los estados son `ok`, `dudoso` y `fallo`. Un fallo deja `file: null` y la excepción
concreta; el lote sigue con los demás y termina con código 1 si queda algún fallo.
Un dudoso puede tener glTF exportado, sin afirmar que su identificación sea segura.

El manifiesto completo se escribe antes de extraer y después de cada modelo.
Repite el comando para reanudar: solo salta un glTF JSON válido, con skin,
animación y la misma ficha de catálogo incrustada. `--force` regenera todos.
No se reutilizan los glTF numéricos de la demostración para los ids semánticos.
`--out DIRECTORIO` cambia la carpeta de modelos y de su manifiesto.

El render usa `kind` para decidir la cámara, incluso con ids alfabéticos de
Pokémon; respeta exclusivamente los lados de cada entrada. Omite fallos y, salvo
`--include-doubtful`, también dudosos. Empaqueta cada lado antes de continuar,
guarda una huella del modelo y parámetros en `<id>-<vista>.render.json`, y salta
el WebP si coinciden. `--force` también existe en el render. Si falla un lado,
continúa con los demás y registra el motivo en `sprites3d/render-report.json`;
termina con código 1 si hubo fallos. Las hojas y metadatos son individuales para
no mantener una hoja del pool entero en memoria. El formato permanece en
**384 px, 30 fps, WebP sin pérdida**, salvo opciones explícitas del operador.

### Catálogo y evidencia de formas

Consulta la tabla única en [`data/arbol/model-catalog.json`](../data/arbol/model-catalog.json).
Cada fila contiene la entrada concreta y su variante. La lista aparte
`unresolved` reúne los ids cuya asociación sigue siendo dudosa; los motivos
viven en su fila para evitar duplicarlos. `model_catalog.py` resuelve
los nombres semánticos con el motor local `@pkmn/sim` Gen 7 fijado en el lockfile;
la ROM aporta el recuento, el índice y las etiquetas de textura. No descarga tablas
ni necesita red. Regenera la tabla con:

```sh
python3 scripts/rom/usum_models.py '/ruta/a/Ultraluna-descifrada.3ds' --catalog
```

Aplica estos criterios:

- Usa variante 0 como forma base y macho por defecto cuando el archivo contiene
  ambos sexos. Meowstic-F usa explícitamente la variante 1 (`pm0734_01`).
- Selecciona megas por etiquetas `_51` (Mega/Mega-X), `_52` (Mega-Y) y regionales
  por `_61`; toma la primera coincidencia para elegir macho. No uses el número de
  forma de la dex como variante: Raichu-Alola es variante 2, no 1; Garchomp-Mega,
  variante 2. Los bloques de hembra intercalados explican esa diferencia.
- Para formas con nombre, contrasta `formeOrder` con la cantidad de variantes y
  las etiquetas observadas: Rotom `_11..16`, Lycanroc `_11..13`, Oricorio
  `_11..14`, Silvally `_11..28`, Therian `_12`. Los números `pm` de Kalos y Alola
  son internos y no números nacionales. No deduzcas la especie de ese prefijo.
- Minior sin sufijo significa núcleo rojo (variante 7); Meteor empieza en 0.
  Los siete meteoritos comparten nombre semántico en Showdown. Conserva el primero.
- No afirmes una asociación por orden cuando haya reutilización sin texturas
  propias o una familia de orden excepcional. Déjala `dudoso` y conserva el motivo.
  No sustituyas un bloque vacío por la forma base: puede alterar tamaño o aspecto.

Las formas con asociación pendiente de contraste se enumeran en la propia tabla
con `status: "dudoso"`: Castform, tamaños de Gourgeist, Minior, fusiones de Kyurem
y Necrozma; además, variantes Totem y Greninja-Bond con recursos vacíos y
Pikachu-Alola (gorra, no forma regional `_61`). Solo las que requiera el pool se
extraen. Los casos sin recursos propios pueden terminar en fallo de extracción;
ese fallo no se oculta ni se sustituye por un modelo de otra forma.

### Entrenadores

La tabla operativa única es `TRAINERS` en `scripts/rom/usum_models.py`.
Usa las identidades verificadas mediante render por el coordinador:
Rojo 33 (`tr0037`), Azul 34 (`tr0038`), Destra 38 (`tr0049`), Acromo 40
(`tr0051`), Cintia 41 (`tr0052`), Dexio 43 (`tr0056`), Aza 37 (`tr0048`),
Guzmán 13 (`tr0013`), Kiawe 20 (`tr0020`), Kukui 5 (`tr0004`), Lulú 22
(`tr0022`), Francine 15 (`tr0015`), Blasco 39 (`tr0050`). Todos usan sufijo
`_00`. El extractor verifica el nombre interno y selecciona la espera mediante
`trainer_idle`, sin imponer slot ni duración. La lectura local de los trece
paquetes verifica slot 3, 40 fotogramas, bucle y pistas esqueléticas.

No asocies Sina con la entrada 42 (`tr0055_00`): es Máscara Real. Mantén
`TRAINERS['sina'] = (None, None)` y estado `fallo` hasta verificar su identidad.
No exportes un sustituto ni reutilices su glTF anterior. El render con manifiesto
retira del índice acumulado los lados no renderizables (incluido Sina), aunque
no estén en `--only`; los ficheros antiguos en caché no acreditan un modelo válido.
El manifiesto conserva
los 14 requisitos y explica por qué Sina no es renderizable.

Búsqueda local de Sina (29/11/2026, Ultraluna europea):

- Inspección estructural de todas las partes/subentradas CM en `a/1/7/0..9`,
  `a/1/8/0..9`, `a/1/9/0..9` y `a/2/0/0..9`. Los GARC adyacentes contienen
  componentes de avatar, no otra candidata identificable como Sina.
- `a/1/7/4` contiene 126 apariciones de modelos `tr*` (incluidas repeticiones);
  `a/2/0/0`, 186. Los 42 atlas Body de recursos de campo sin equivalente de
  combate, incluidas sus variantes, no proporcionan una identidad verificable.
- Barrido de cabeceras de 267 GARC legibles fuera del GARC de Pokémon:
  solo `a/1/7/4` y `a/2/0/0` exponen modelos `tr*` en CM/GFModelPack directos.
  Este barrido no agota estructuras anidadas, recursos comprimidos ni los GARC
  rechazados por el lector; no demuestra que Sina esté ausente de toda la ROM.
- Conserva evidencia local en `scripts/.cache/arbol/trainer-search.json`,
  `trainer-search-all.json` y `field-trainers-search.png`. No versiones los atlas.

La identidad de Sina queda **sin resolver**. No inventes una asociación a partir
de números consecutivos ni de colores de atlas: ese criterio produjo cinco
identidades equivocadas y la sustitución por Máscara Real.

El origen de los entrenadores incluye `motion_selection=first-skeletal-loop-v1`
para invalidar la caché del selector fijo anterior. Reextrae los trece válidos;
`extras.source.motion_slot` conserva el slot realmente elegido. La reanudación
compara el origen y no acepta identidades o políticas anteriores.

### Comprobaciones para el coordinador

```sh
(cd scripts/rom && python3 -m unittest -q)
npx vitest run scripts/lib/model-pool.test.ts scripts/lib/model-render.test.ts
USUM_ROM='/ruta/a/Ultraluna-descifrada.3ds' sh -c 'cd scripts/rom && python3 -m unittest -q'
```

Las pruebas de catálogo, unión de lados, megas, discriminación Pokémon/entrenador,
reanudación, fallo parcial y rutas del manifiesto funcionan sin ROM. La integración
opcional comprueba entradas regionales, mega y sexo; se omite si `USUM_ROM` no existe.
La extracción aplica además las comprobaciones de skinning numérico existentes a
cada modelo. La compilación sintáctica se puede comprobar sin navegador; el
render y la suite completa corresponden al coordinador. Chromium no arranca en
el sandbox (`Operation not permitted`); no se acredita aquí ninguna revisión
visual del lote. No cambia la interfaz web en esta entrega.

Mantén ROM, glTF, texturas, capturas, atlas de diagnóstico y manifiestos de ejecución
en `scripts/.cache/`, ya ignorado. Versiona únicamente código, pruebas y catálogo
numérico/semántico; no añadas recursos gráficos de la ROM.

### Resultado de extracción local (29/11/2026)

Manifiesto completo: **501 Pokémon/formas y 14 entrenadores**, 515 entradas y
618 lados previstos. Resultado: **503 ok, 6 dudosos y 6 fallos; 509 glTF**.
La reanudación salta los **509** modelos existentes y vuelve a informar los seis
fallos; su código de salida es 1. Con `--include-doubtful`, el manifiesto prepara
**611 lados renderizables**, incluidos los 14 entrenadores; sin esa opción, 605.

Dudosos exportados: `castformrainy`, `castformsnowy`, `castformsunny`,
`gourgeistsuper`, `minior` y `miniormeteor`. Sus variantes están seleccionadas,
pero falta contrastar la asociación semántica mediante atlas/render.

| Id fallido | Motivo |
| --- | --- |
| `darmanitanzen` | La espera seleccionada no contiene sección de esqueleto. |
| `gengarmega` | Material sin las unidades de textura que admite el lector de comandos PICA. |
| `gourgeistlarge` | Modelo principal y texturas vacíos; falta resolver reutilización y escala. |
| `gourgeistsmall` | Modelo principal y texturas vacíos; falta resolver reutilización y escala. |
| `wormadamsandy` | Slot 0 de espera vacío; falta resolver reutilización de animaciones. |
| `wormadamtrash` | Slot 0 de espera vacío; falta resolver reutilización de animaciones. |

Los 509 glTF pasan la comprobación local de tamaño de buffer incrustado, límites
de bufferViews/accessors, skin, marca de bucle y error de pesos inferior a 1e-6.
El manifiesto concuerda con el catálogo y no tiene entradas pendientes. Sintaxis
Python/JavaScript, lint de los scripts cambiados y `git diff --check` correctos.
Las suites Python/Vitest y el render no se han ejecutado en esta entrega: los
realiza el coordinador. Los seis fallos de formato y las asociaciones dudosas
siguen pendientes; no se sustituyen por assets aproximados.

## Correcciones de la revisión del lote (entrega 4, 29/11/2026)

### Encuadre de la animación completa

Aplica el encuadre por modelo y vista descrito en «Encuadre por silueta animada».
Conserva el lienzo de 384 px, las unidades del modelo y la perspectiva de la cámara
de referencia. Recorre los vértices con skinning de todos los fotogramas originales
de 30 Hz y de las muestras de salida; incluye visibilidad, billboards de gas y
una unidad de seguridad para el contorno. El empaquetador rechaza cualquier
fotograma cuyo alfa alcance el borde; un error deja el lado sin sello válido y
sin entrada en el índice. La caja de reposo o un fotograma no cubren el bucle.

Consulta `spriteScale`, `anchor` y `framing` en `frames.json`,
`<id>-<lado>.sprite.json` y `sprites.json`. Para recuperar las proporciones al
pintar, divide el tamaño del lienzo por `spriteScale` y coloca su `anchor` sobre
el punto de apoyo del combate. Reserva ese espacio para evitar recortes. En el campo de combate aplica además los límites de
[la colocación web](#colocación-del-campo-01122026).
El render parcial conserva las entradas del índice de los ids no seleccionados.

La inspección de alfa de **todos los PNG del lote anterior**, detenida por lado
al primer contacto con el borde de un píxel, detectó **90 ids** con riesgo de
recorte, más que los visibles en las siete hojas. La selección de regeneración
incluye esos ids, los casos de materiales y formas solicitados y los dos fallos
recuperados: **108 ids de Pokémon**. Al añadir los trece entrenadores válidos
para revalidar identidad y selector de espera, el lote contiene **121 ids**.
La entrega 5 resuelve Sina y los cuatro Pokémon pendientes mediante `fallback: gif` (véase «Últimos materiales y casos sin modelo»). La lista operativa única está en
[`data/arbol/model-rerender.json`](../data/arbol/model-rerender.json), campo `ids`.

### Materiales: causa y tratamiento

Lee `extras.gfMaterial` junto a `gfState`. La cabecera contiene cuatro pares
hash/cadena (material, shader, vertex shader, fragment shader); tras los dieciséis
bytes de hashes/parámetros y ocho bytes de selectores se conservan seis colores
RGBA en `constantColors`. Conserva también `unit` y `mappingType` de cada textura;
una unidad de textura GF no equivale a un atributo UV glTF.
No elijas la apariencia por id de Pokémon: `materialPolicy` comparte el tratamiento
por familia de shader. Reextrae con `--force`: el visor rechaza glTF sin identidad
de shader, aunque ya tengan el estado de mezcla de entregas anteriores.

| Casos | Causa encontrada | Cambio y alcance |
| --- | --- | --- |
| Moltres, Marowak-Alola, Rapidash, Salazzle, Charizard-Mega-Y, Blaziken-Mega | `FireCore`/`FireGeom` son superficies auxiliares; `FireSten` usa ruido, máscara y paleta, no una textura de color convencional. El contorno opaco dibujaba sus caras negras. | Omite la pintura directa de auxiliares. Aproxima `FireSten` como emisión sin iluminación, con los dos colores de la ROM y cobertura del ruido y la tercera unidad. No añade contorno a efectos. |
| Torkoal, Weezing | Comparten el mecanismo anterior para humo; sus shaders son `FireSten_cotoiseGRE` y `FireSten_dogarsGRE`, con paletas distintas de las llamas. | Usa los colores beige/oliva de cada GFMaterial y cobertura semitransparente. No les asigna naranja por nombre de especie. |
| Muk | `Beto` usa mezcla multiplicativa DST_COLOR/ZERO; su primera unidad es una máscara. Pintarla y extruirla como cuerpo ennegrecía la silueta. | Combina cobertura de unidad 0 y detalle de unidad 1; fuera de cobertura conserva el neutro blanco de la multiplicación. Conserva los factores RGB originales y elimina el contorno del efecto. |
| Muk-Alola | `PDC_pm_AbetbetonALW` usa unidad 0 para brillo/máscara y unidad 1 para las bandas rosa/amarillo/verde. | Usa las bandas como color base, con la transformación de esa unidad. Se omite la reconstrucción del brillo procedural. |
| Maractus | Vértices RGB negros/blancos de `PTS_*` son controles del shader: multiplicarlos por el atlas anula grandes partes del cuerpo. | No multiplica el color de vértice en la familia PTS y evita contornos en esas capas. Conserva atlas y skinning. |
| Buzzwole | Las alas `BodyC` usan `PDC_pm0877_yellow_HaneALW`: el RGB de `BodyCMask` contiene selectores de paleta, visibles como rojo/verde/azul al pintarlos literalmente. El atlas rojo del cuerpo estaba bien asignado. | Conserva los atlas del cuerpo y usa el color claro de GFMaterial en las alas; no pinta sus selectores como RGB. La iridiscencia queda aproximada. |
| Volbeat | `PDC_pm_pokabu_TailGRE` contiene el halo de luz: el negro de fondo no es una superficie opaca. | Emisión sin iluminación, cobertura desde la intensidad RGB y sin contorno. Los materiales `Neon*` usan la segunda unidad como emisión. |
| Chimecho, Dedenne, Regigigas, Cherrim | Los atlas base inspeccionados son coherentes; no se ha demostrado intercambio con normales. Chimecho usa `pururill`, Dedenne/Regigigas tienen capas `Neon` y Cherrim usa PTS. | Conserva sus atlas. Evita contorno en `pururill`/`Neon` y aplica la emisión/los controles PTS indicados arriba. Confirma el resultado visual al regenerar; no se declara resuelto un cambio de color que no se ha probado. |

Conserva las ecuaciones y factores aditivos/semitransparentes leídos de PICA para
los materiales convencionales. La aproximación FireSten usa composición
source-over para producir RGBA utilizable sobre fondos distintos; no reproduce
el stencil multipaso, el desplazamiento temporal del ruido, todas las matrices
UV secundarias ni el combinador/shader completo de la 3DS. Estos casos quedan
marcados como `policy.approximation` en los metadatos de materiales. Comprueba
especialmente la densidad y forma de las llamas/humo en el nuevo render antes de
aceptarlos como fieles al juego. Las variantes GLSL tienen claves de programa
distintas para no reutilizar accidentalmente el shader de otro material.

### Visibilidad, formas y fallos

Lee la sección 6 de GFMotion: contador, longitud de nombres, nombres y un bit por
fotograma (incluido el extremo), empaquetados por malla y alineados al final de
la sección a cuatro bytes. Exporta `extras.gfVisibility` y aplícalo tanto al
encuadre como a cada captura y sus contornos.

- **Minior:** la variante 7 sigue siendo el núcleo rojo y la 0 el meteorito.
  La causa del núcleo tapado era ignorar la visibilidad: en la espera del núcleo
  todas las piezas `Shell*` están desactivadas, mientras que en Meteor están
  activadas. Asocia los nodos optimizados `Body11_OptMesh` y `Body00_OptMesh` al
  control `pm0824_11_CoreSkin`; conserva las pistas de ojos y bocas.
- **Castform Rainy/Snowy/Sunny:** las hojas muestran gota, nube de nieve y sol;
  los tres recursos tienen pistas de visibilidad. Se exportan sin cambiar su
  asociación del catálogo; mantén `dudoso` hasta revisar el render nuevo.
- **Gourgeist-Super:** tiene malla y esqueleto propios y tres pistas de visibilidad.
  Conserva variante 3 y su estado `dudoso` hasta contrastar su tamaño animado.
- **Darmanitan-Zen:** el slot 0 es una espera estática de un fotograma, con flags
  `0x10001` y sección de visibilidad, sin sección esquelética. Admite esa combinación
  explícita y conserva reposo, duración y bucle mediante un canal constante.
  Rechaza otras animaciones sin esqueleto que carezcan de esa marca.
- **Gengar-Mega:** su material `megagangar_Mask` no tiene texturas. Localiza el
  bloque PICA por cabeceras alineadas y exige una única candidata con tamaño y
  registros alfa válidos; ya no exige un nombre `.tga`. No pinta el paso de máscara.
- **Pendientes:** Gourgeist-Small/Large tienen modelo y texturas vacíos; no se ha
  encontrado una fuente verificable para su reutilización/escala. Wormadam-Sandy/
  Trash tienen slot 0 vacío. Aunque su reposo coincide con Plant, sus flags de
  compensación de escala por hueso difieren; no se presta su animación sin resolver
  esa dependencia. La política de sustitución de la entrega 5 conserva sus GIF específicos; véase el último apartado.

### Regeneración selectiva y verificación

Ejecuta extracción antes del render. `--only` acepta ids semánticos separados por
comas, rechaza ids desconocidos y conserva las filas no seleccionadas del manifiesto.
El código de salida de una extracción selectiva refleja los fallos seleccionados;
las filas con `fallback: gif` del resto del pool no impiden regenerar el lote.
La entrega 4 regeneró 121 ids (108 Pokémon y trece entrenadores). El campo `ids`
del listado operativo contiene solo los cinco materiales pendientes de la entrega 5.

```sh
IDS=$(node -p 'require("./data/arbol/model-rerender.json").ids.join(",")')
python3 scripts/rom/usum_models.py '/ruta/a/Ultraluna-descifrada.3ds' --pool --force --only "$IDS"
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --force --only "$IDS"
(cd scripts/rom && python3 -m unittest -q)
npx vitest run scripts/lib
```

Las pruebas nuevas sin ROM cubren encuadre extremo y conservación de escala,
selección estricta, conservación del manifiesto parcial, identidad/paleta de
shader, materiales sin texturas, mezcla aditiva, visibilidad por bits, espera
estática explícita, rechazo de fotogramas recortados y propagación de escala al
índice empaquetado.

Verificación realizada en esta entrega: lectura de las siete hojas y atlas,
inspección de todos los PNG del lote para detectar contacto con bordes, sintaxis
Python/JavaScript y lectura estructural de materiales/esperas de los **495 Pokémon
previamente exportados**, sin errores nuevos. Conversión glTF de Darmanitan-Zen y
Gengar-Mega comprobada con la ROM de solo lectura, sin publicar assets. Las suites,
el render final y la comparación visual corresponden al coordinador por encargo
explícito; no se han ejecutado ni se acredita su aceptación en esta entrega.


### Continuación: verificaciones y límites

La revisión de código conserva las correcciones de encuadre, materiales,
visibilidad y las recuperaciones de Darmanitan-Zen/Gengar-Mega descritas arriba.
La comprobación estructural local verifica nombre de modelo, slot, duración,
bucle y pistas en los trece entrenadores válidos; Sina falla antes de leer una
entrada. Los cinco modelos corregidos convierten a glTF y pasan la validación
numérica de 41 poses, con error máximo de pesos inferior a 4,85e-8; conserva el
informe en `scripts/.cache/arbol/trainer-corrections-validation.json`.
Comprueba también los slots excepcionales 3→4, 6→4, 7→4, 32→4,
29→1 y 8→0. Las pruebas añadidas cubren esos casos con ROM opcional, huecos,
bucles secundarios, rechazo de paquetes truncados, el requisito Sina sin resolver
y la retirada de sus sprites antiguos del índice acumulado.

Ejecuta con el coordinador las suites Python y Vitest del comando anterior.
Para incluir la integración de los catorce requisitos, configura `USUM_ROM` con
la ruta de la ROM antes de ejecutar unittest. No se han ejecutado suites ni
render en esta continuación. Chromium está bloqueado en el sandbox; las capturas,
la comparación visual y la aceptación de las aproximaciones de efectos quedan
pendientes del render del coordinador. No cambia la interfaz de la aplicación.


### Últimos materiales y casos sin modelo (entrega 5)

Aplica las aproximaciones por familia de shader, sin cambiar exposición, tinte ni
escala global del lote. Comprueba ambos lados sobre fondo oscuro después del render;
la inspección estática no acredita el resultado visual.

- **Moltres y Rapidash:** `FireCore_FireWingGRE` aporta geometría visible de las
  llamas. No lo ocultes junto a `FireGeom`, que conserva su función auxiliar.
  Usa los colores 3/4 del `FireSten_lizardonGRE` del mismo modelo para su paleta
  naranja/amarilla (u otros colores de fuego presentes en la ROM). Lee ruido y
  máscaras como datos lineales, sin decodificación sRGB. Cada unidad usa su matriz
  UV propia: aplicar las UV de la unidad 0 a la máscara 2 cambia su cobertura.
  En FireSten, el alfa de la máscara delimita la silueta; el RGB no sustituye ese
  canal. Aproxima el núcleo con sus dos texturas de ruido y compón RGB con
  SRC_ALPHA/ONE, conservando alfa source-over para la salida RGBA. No restaures
  las constantes alfa del juego como opacidad del material: pertenecen al shader.
- **Cofagrigus:** las unidades 0 de `PDC_pm_desukarn_Env` contienen el oro y el
  azul; la unidad 1 es reflexión gris y la 2 contiene normales. Conserva el color
  base de la unidad 0 sin multiplicarlo por la reflexión ni por colores constantes
  de sombra. La aproximación Env pasa a color sin iluminación toon y sin contorno
  extruido en todas las capas del modelo que contiene esa familia: la sombra
  adicional oscurece el albedo y el contorno añade cobertura negra a superficies
  vecinas. No cambies las texturas del cuerpo ni la visibilidad
  de sus caras en la espera.
- **Guzzlord:** la unidad 0 ya contiene cuerpo azul oscuro y detalles amarillos.
  `PDC_pm_reshiram_BodyInc_BodyShadow` y `PDC_0876_Orange_Eye` son combinadores
  especiales, no materiales toon ordinarios. Conserva el albedo de todas las
  capas del modelo que contiene `0876_Orange_Eye` sin contorno. Mantén los ojos
  sin iluminación adicional; ilumina las superficies con atlas `_Body1.tga`
  mediante Phong y usa su máscara de unidad 1 para el brillo cuando exista.
  No multipliques RGB por sus máscaras de unidad 1/2 ni por constantes cian de
  control. El brillo es una aproximación; no reproduce exactamente la
  incandescencia ni las LUT del juego.
- **Torkoal:** oculta `FireSten_cotoiseGRE` y sus `FireCore` asociados. Su humo usa
  el sistema de fuego multipaso, pero la aproximación de ruido produce un disco
  sin volumen. Se elige la alternativa autorizada de ocultarlo hasta disponer de
  una reproducción verificable del humo semitransparente. Mantén el cuerpo.

Conserva los sustitutos en `plan_manifest()` (`GIF_FALLBACKS`), con
`fallback: gif`, `file: null`, `pending: false`, estado `fallo` y motivo explícito.
La extracción no intenta leer ni reutilizar glTF de esas filas. El renderer las
excluye incluso si conservan un fichero antiguo y retira sus entradas de ambos
lados del índice acumulado. El consumidor del manifiesto debe usar el GIF ya
existente para el id y lado solicitados; esta entrega no cambia la interfaz web
ni publica assets.

- **Gourgeist Small/Large:** las entradas 9136/9145 tienen vacíos modelo,
  texturas y espera. Usa sus GIF específicos. No escales el normal por la altura
  de Pokédex: no hay escala de render contrastada para esas formas y eso podría
  producir proporciones incorrectas. Gourgeist normal y Super conservan sus modelos.
- **Wormadam Sandy/Trash:** las entradas 5320/5329 sí tienen modelos y texturas
  propios, pero su espera de combate slot 0 está vacía. Conserva los GIF Sandy y
  Trash; no los describas como modelos vacíos ni uses el modelo Plant. La espera
  de Plant tampoco se presta: sus flags de compensación de escala difieren,
  aunque comparten poses de reposo. Resolver esa reutilización requiere verificar
  el esqueleto animado antes de retirar el sustituto.
- **Sina:** conserva su GIF; `tr0055_00` corresponde a Máscara Real y no sustituye
  una identidad sin verificar.

La lista operativa `data/arbol/model-rerender.json` contiene solo tres ids
renderizables en `ids`: `cofagrigus`, `guzzlord`, `moltres`.
`fallback` enumera los cinco sustitutos resueltos por GIF; `unresolved` queda vacío
para este encargo. No significa que el catálogo completo tenga todas sus
asociaciones semánticas contrastadas.

```sh
IDS=$(node -p 'require("./data/arbol/model-rerender.json").ids.join(",")')
# La fusión del plan también actualiza las filas fallback del manifiesto anterior.
python3 scripts/rom/usum_models.py '/ruta/a/Ultraluna-descifrada.3ds' --pool --force --only "$IDS"
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --force --only "$IDS"
(cd scripts/rom && python3 -m unittest -q)
npx vitest run scripts/lib
```

Las pruebas añadidas cubren FireWing visible, paleta tomada del mismo modelo,
exclusión del humo completo sin ocultar llamas, familias Env/BodyInc sin sombra
adicional, selección de GIF frente a glTF antiguo, limpieza de índices y rechazo
de fallback desconocido. La política de sustitución se comprueba sin ROM y se
verifica que no intenta cargar un modelo ni reutilizar el anterior.

Verificación de esta entrega: lectura de las dos hojas de revisión, materiales,
texturas, colores de vértice, canales alfa, registros de mezcla y paquetes PC
consultados en la ROM de solo lectura; sintaxis Python/JavaScript y espacios del
diff comprobados. Las suites Python/Vitest y las capturas finales quedan a cargo
del coordinador por el reparto explícito del encargo. No se ha iniciado Chromium
ni consultado servicios externos. El repaso visual de armonía y la revisión con
las guías web actuales requieren las capturas y acceso del coordinador; no se
acreditan desde este sandbox.

## Entrega 6: cuerpo de Moltres y superficies de Cofagrigus/Guzzlord

Conserva la selección de tres ids de `model-rerender.json`. No regeneres Rapidash
ni Torkoal para esta corrección. No cambies sus políticas de color o humo.

- **Moltres:** conserva `Body00` y `Eye`, opacos, con alfa del atlas igual a 255
  y sin pistas que los oculten. El cuerpo sí existe en la proyección sin fuego;
  su sombra toon y el contorno lo dejan oscuro junto al fuego aditivo. Usa el
  albedo sin iluminación y sin contorno solo para `pm0146_00_Body1.tga` y
  `pm0146_00_Eye1.tga`; conserva sus texturas, piel, profundidad y geometría.
  Respeta también el culling del fuego: `FireSten` descarta reversos (2),
  `FireCore` mantiene ambas caras (0). No vuelvas transparente el cuerpo ni lo
  dibujes por encima de todo el fuego: debe seguir ocluyendo mediante profundidad.
- **Cofagrigus:** la carcasa `ShellSkin` usa el atlas gris uniforme `BodyC1`;
  las superficies `BodyA1`/`BodyB1` contienen oro, cara y adornos. Forzar
  `DoubleSide` pinta el reverso de la carcasa sobre esas superficies. La
  proyección por software con descarte de reversos recupera el sarcófago dorado
  sin cambiar ni un píxel del albedo. Conserva el registro PICA `0x40` en
  `gfState.cullMode` y úsalo en el render: 0 = ambas caras, 1 = reversos,
  2 = caras delanteras. Los nombres describen las caras que se dibujan;
  el registro indica las que se descartan. No sustituyas el atlas ni inventes una
  paleta a partir de la reflexión gris de unidad 1.
- **Guzzlord:** `Body1` ya contiene negro azulado y detalles dorados. La
  eliminación de iluminación en toda la familia `0876_Orange_Eye` deja una
  silueta plana, especialmente por detrás, donde domina el color oscuro del
  atlas. Conserva los ojos sin iluminación, pero usa Phong en el cuerpo, sin
  contorno ni multiplicación por colores Vco. Usa `BodyMask` como mapa de brillo
  lineal en las superficies BodyInc, conservando su transformación UV. No lo
  uses como albedo ni recolorees el cuerpo con constantes cian del shader.

Reextrae **los tres glTF con `--force`** para conservar el culling; los glTF
anteriores sin ese dato mantienen el comportamiento de doble cara por
compatibilidad. Después re-renderiza ambos lados con el comando del apartado
anterior. La caché local ya contiene los tres glTF reextraídos; los fotogramas
existentes aún corresponden al render anterior. El cambio de culling solo llega
a los demás modelos si se reextraen expresamente.

Comprobación local: decodifica los atlas desde la ROM y contrasta sus píxeles con
los PNG incrustados del glTF. Los atlas y las proyecciones de diagnóstico se
guardan en `scripts/.cache/arbol/delivery6/`, fuera del control de versiones.
Las pruebas añadidas cubren extracción del registro de culling, conversión de
caras, selección separada de cuerpo/ojos de Guzzlord y albedo visible de Moltres
sin alterar las políticas de Rapidash/Torkoal.

La comprobación sintáctica y el contraste de texturas no acreditan el render
WebGL final. Ejecuta las suites Python/Vitest indicadas y revisa las capturas
finales con el coordinador. Chromium no está disponible en este sandbox; las
revisiones `web-design-guidelines` (consulta externa) y `armonia-visual`
(navegador) quedan a su cargo por las restricciones del encargo.

### Cinturón de fuego de Incineroar (29/11/2026)

`PDC_pm0846_tora3_FireBelt…` es la familia FireSten con otro nombre (ruido en las unidades 0–1, colores constantes 3 y 4) y no entraba
en la regla de efectos: salía negro. Además su máscara (unidad 2, `BodyCMask1`) no es una cobertura en alfa como en FireSten: el RGB es la
silueta de las llamas (oscuro = llama, con lenguas dentadas) y el alfa el núcleo brillante. Se pinta como banda maciza con mezcla normal,
color de naranja (borde) a amarillo (núcleo) y el ruido solo para el borde, comparado con el sprite oficial que pasó el usuario.
*Descartado:* tratarlo como FireSten aditivo (quedaba un hilo de llamas casi invisible).

### Puntos sueltos en el borde del fuego (30/11/2026)

Tras corregir el filtrado de las máscaras FireCore, Moltres y Marowak de Alola aún dejaban una nube de puntos semitransparentes siguiendo
la silueta de la malla del fuego (alfa 64–128, a varios píxeles de la llama). `pack_model_sprites.despeckle` los quita al empaquetar:
borra los píxeles con alfa ≤ 160 que no tengan ningún píxel macizo (alfa > 160) a 2 px; los bordes suavizados reales, pegados a píxeles
macizos, se conservan. *Descartado:* descartar en el shader los fragmentos con alfa < 0,12 en las capas con mezcla (no cambiaba nada:
los puntos no salen de esa pasada).

### Sina (30/11/2026)

No asignes `tr0105_00`, entrada **73** de `a/1/7/4`, a Sina. El render muestra una niña con vestido azul y gorra;
no coincide con `public/sprites/trainers/arbol/sina.png`. Su exportación correcta no acredita la identidad del personaje.
Conserva la identidad 3D de Sina como pendiente hasta contrastar el modelo completo con una referencia del personaje.
No uses tampoco `tr0055_00` (entrada 42): corresponde a Máscara Real. La extracción incluida en el lote debe corregirse
antes de integrar los modelos; véase `data/arbol/model-validation.json`.

## Entrega 14: entradas de iluminación y revisión de las 25 hojas

Regenera **todos los modelos renderizables** después de cambiar las entradas
comunes del TEV. Usa los 511 ids explícitos de `model-rerender.json` v8; no requiere
reextraer los glTF, que ya conservan LUT, selectores y alfa de vértice. Sina figura
entre los ids renderizables y sale de `fallback`. Conserva los cuatro sustitutos
Gourgeist Small/Large y Wormadam Sandy/Trash.

### Causas y alcance del cambio

- **Dorsos blancos y aportes aditivos:** en Luvdisc, Goodra, Octillery y Toxicroak,
  los programas `PokeNormal` alimentan un multiply-add RGB con el alfa de vértice.
  El atributo almacenado llega a 1 en muchas superficies; pasarlo directamente al
  fragmento añade la constante clara a todo el albedo. En reposo, usa cero para
  ese aporte de escena mientras no se ejecute el programa de vértices original.
  Detecta la operación y sus operandos, sin ids de especie ni sustitución del
  atlas. Conserva alfa de cobertura, descartes y las seis etapas originales. Esta
  es una **aproximación del controlador de escena**, no una emulación del vertex
  shader. No neutralices indiscriminadamente todos los colores de vértice.
- **LUT de cuerpos y colores oscuros:** consulta por separado RR/RG/RB, slots
  4/5/6 de `0x1d0`–`0x1d2`. Respeta selector, dominio absoluto/signado y escala.
  El dominio signado almacena positivos en 0–127 y negativos en 128–255:
  recorrer 0–255 con N·L atraviesa la discontinuidad y puede invertir la rampa.
  El lote contiene selectores NH, NV y LN; no todos usan N·L. Mantén normal,
  vista y luz en el mismo espacio al calcularlos. Rechaza SP/CP hasta disponer
  de sus entradas de escena y tangente, en lugar de simularlos como N·L.
- **Canales del fragmento:** para los cuerpos, entrega las tres LUT seleccionadas
  como controles independientes de `gfSecondary`. Multiplicarlas por los colores
  casi nulos de la aproximación anterior eliminaba el rojo necesario para recuperar
  el albedo de la familia `MegaGangar` y mantenía cuerpos ordinarios en su rama de
  sombra. Usa cero si falta una tabla; no inventes una curva especular. La luz
  primaria, normales geométricas y ausencia del programa de vértices siguen siendo
  aproximaciones; no se acredita equivalencia con la iluminación PICA completa.
- **Incandescencia:** limita la recuperación RGB de albedo a los modelos que
  contienen la familia `0876_Orange_Eye`, para la que se introdujo. Aplicarla a
  cualquier `reshiram_BodyInc_BodyShadow` también anulaba el TEV de Zebstrika.
  Fuera de ese conjunto, conserva su TEV y sus máscaras. No inviertas colores ni
  intercambies unidades para conseguir una apariencia concreta.
- **Controles de efectos:** conserva la iluminación anterior de `Fire*` y
  `*_FireBelt*`. En esos programas las entradas sirven también como controles de
  máscaras y paletas; cambiar sus canales junto con los cuerpos puede romper las
  llamas y el gas aceptados. No cambia stencil, culling, UV, mezcla ni recuperación
  del cuerpo compartido de la familia incandescente.

### Clasificación de las hojas anteriores al cambio

Las parejas de `scripts/.cache/arbol/wikidex/hoja-00.png` a `hoja-24.png`
permiten separar estas categorías; la distancia de histogramas no diagnostica
por sí sola una inversión de color ni una textura incorrecta.

| Hojas | Grupo observado y comprobación necesaria |
| --- | --- |
| 00–03 | Lavado/adición: Luvdisc, Goodra, Poliwrath, Gyarados, Octillery, Quagsire, Amoonguss, Lapras y Toxicroak. Revisar el aporte de vértice y ambos lados. Mega-Gengar depende además del canal rojo LUT; Zebstrika, del TEV incandescente. |
| 00–07 | Tono y contraste: Watchog, Drampa, Golisopod, Abomasnow, Ninetales, Gengar, Snorlax, Metagross, Tyranitar y Guzzlord. Comparar tras corregir las entradas LUT; no corregir exposición por especie. |
| 01, 04–10 | Programas especiales o máscaras: Spiritomb, Comfey, Vivillon, Buzzwole, Chimecho y fuegos. El cambio de LUT no sustituye sus programas de vértices/escena; conservar controles aceptados y revisar antes de declarar resueltos. |
| 02–22 | Diferencias menores de tono, sombras, detalle y pose distribuidas por el lote. El contorno y el albedo plano explican parte de la diferencia, pero no se atribuye cada pareja a una causa sin un nuevo render. Incluye controles Garchomp, Incineroar y Weezing. |
| 22–24 | Filas «sin referencia»: no permiten validar color. No contarlas como coincidencias ni como errores demostrados. |

**Reuniclus sigue pendiente.** Sus dos capas celulares comparten texturas y shader,
pero la capa posterior usa una constante blanca donde la anterior usa verde; el
shader combina además azul/alfa de vértice para su cobertura. Corregir solo las
LUT o neutralizar el aporte aditivo de `PokeNormal` no demuestra que esa capa esté
resuelta. Conserva su id en `unresolved` y contrasta transparencia y ambas caras
antes de aceptarlo. No copies el verde de otro material ni ocultes la capa para
cerrar la revisión.

### Validación del coordinador

Las pruebas añadidas cubren índices y discontinuidad LUT, selectores y escalas
independientes, espacio de la luz, preservación de efectos, desactivación del
aporte aditivo de escena y alcance de la recuperación incandescente. El contrato
opcional con ROM comprueba cuatro familias aditivas y la rampa signada exportada.
En esta entrega solo se comprueban sintaxis Python/JavaScript, estructura de los
registros del lote y espacios del diff. La generación de GLSL de los 511 modelos
del manifiesto (3337 materiales, 196 con aporte aditivo) termina sin errores;
los glTF de diagnóstico ajenos al manifiesto no forman parte de esa comprobación.
No se ejecutan suites ni Chromium por el
reparto explícito del encargo.

```sh
(cd scripts/rom && python3 -m unittest -q)
npx vitest run scripts/lib
IDS=$(node -p 'require("./data/arbol/model-rerender.json").ids.join(",")')
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --force --only "$IDS"
```

Renderiza primero `validationIds` para comparar contra las capturas aceptadas y
luego todo el lote. Comprueba frente/espalda, varios fotogramas y fondo oscuro.
Repite las hojas con los GIF ya descargados. No se acredita aceptación visual de
esta entrega ni ausencia de regresiones hasta ese contraste, incluidos Garchomp,
Cintia y las pasadas aceptadas de fuego/gas. Las revisiones `web-design-guidelines`
y `armonia-visual` quedan a cargo del coordinador: requieren respectivamente
consulta externa y navegador, excluidos de este encargo. No cambia la interfaz web.


## Spiritomb: orden de capas y fuegos fatuos

Conserva la envoltura, la cara y los fuegos de la familia
`PDC_pm_mikaruge_IncALW` en una misma cola de render, con su orden y sus
factores de mezcla originales. Mueve solo los pases incandescente y de cara
(`PDC_pm_rotom_BodyALW`) a la cola de la envoltura. Mantén los pases de la
roca (`PDC_BugEyeALW` y `PDC_Body_ShadowGRE`) en su cola opaca original;
moverlos también dibuja la roca sobre la masa violeta en la vista frontal. Three separa
opacos y transparentes antes de considerar `renderOrder`; esa separación coloca
la envoltura violeta encima de la cara y de las luces. Usar la cola transparente
para la familia no convierte sus superficies opacas en semitransparentes:
conserva ONE/ZERO, el alfa sólido posterior al descarte y la profundidad original.
No cambies los colores ni las texturas para compensar esa oclusión.

Excluye el casco de contorno del pase incandescente de los discos. Es geometría
abierta superpuesta: el casco opaco escribe profundidad sobre el centro y deja
solo los bordes circulares. Conserva el test de profundidad y las superficies
originales; desactivar globalmente la profundidad ocultaría la causa y rompe
los solapamientos. Los cuerpos ordinarios conservan sus contornos, y las
familias de Rotom y Duskull sin ese pase incandescente conservan su cola.

Revisa ambos lados y varios fotogramas contra `Spiritomb_SL.gif` y
`Spiritomb_espalda_G6.gif` de la caché WikiDex. Re-renderiza Spiritomb con
`--force` después del lote activo para que su sello incluya el cambio del
pipeline. El render aislado confirma cara y luces a 0, 1 y 3 segundos; no
acredita por sí solo la fidelidad completa de iluminación de todo el lote.


## Validación del lote del 30/11/2026

Consulta [`data/arbol/model-validation.json`](../data/arbol/model-validation.json) para la cobertura,
los hashes del lote inspeccionado, los rechazos, las limitaciones y el orden de corrección. El lote
no está aceptado para integración: superar la generación o los tests de la aplicación no acredita
la fidelidad visual de los sprites 3D de la caché.

Decodifica todos los fotogramas de cada WebP y comprueba dimensiones, ausencia de fotogramas vacíos
y contacto con los bordes. Compara las vistas de Pokémon con los GIF de WikiDex disponibles y
revisa también los entrenadores. Usa las distancias de histogramas solo para priorizar la revisión,
sin convertirlas en umbrales de aceptación. Las vistas sin referencia conservan esa limitación.

Al comprobar movimiento, contrasta los fotogramas PNG y las salidas de los canales esqueléticos;
contar claves o fotogramas no demuestra variación. Un WebP de un fotograma puede ser una pose
estática válida: Darmanitan-Zen tiene una espera estática explícita en la ROM. Distingue ese caso
de un supuesto bucle de entrenador cuyo render no cambia.

Repite las pruebas de tiempos sin el render del lote ni otras suites concurrentes. Conserva los
umbrales originales. Registra las repeticiones de fallos por separado de una pasada completa:
una repetición focalizada satisfactoria no sustituye la evidencia de una nueva suite completa.

## Kukui: contraste de gafas y diagnóstico pendiente (30/11/2026)

**Incidencia abierta; esta entrega no corrige ni acredita el render final.**
Conserva la espera slot 4 y los materiales originales hasta localizar la
discrepancia en WebGL. No sustituyas colores, elimines los ojos ni fuerces
opacidad para aproximar una captura.

Evidencia obtenida mediante lectura de `a/1/7/4`, entrada 5 (`tr0004_00`):

- `BodyD` y `BodyE` contienen los cristales, con las mismas posiciones y
  triángulos de orientación opuesta. Usan `CDC_ba_Body_TraGRE`, mezcla
  `[6,7,6,7]`, test alfa 97, lectura de profundidad y ninguna escritura de
  profundidad (`0x115=0`). `logicOperation=6` está exportado, pero la mezcla
  está habilitada (`colorOperation=256`); ese registro no demuestra que deba
  aplicarse una operación lógica adicional.
- Ambas unidades 0 apuntan a `tr0004_00_BodyA.tga`, con UV0 y matriz identidad.
  Sus UV de vértice muestrean RGB `(84,59,39)` y `(102,75,51)`, alfa 127–130:
  marrón/ámbar semitransparente. El mismo atlas contiene verde de la montura.
  Los cinco PNG incrustados coinciden con la decodificación de la ROM. No falta
  una textura de cristales o montura.
- El TEV toma el RGB del atlas, interpola con la constante `(178,162,160)`,
  multiplica por `1 + secondary.g` y suma `Chara_Rim_2`. La tabla seleccionada
  para verde no supera `0,046887`; el mapa de rim no supera 16/255. Esos datos
  no justifican reemplazar el marrón por gris claro. Los materiales no reciben
  escrituras TEV adicionales de la lista PICA de GFMaterial.
- Una proyección local del albedo con skinning de fotograma 0 recupera los
  cristales marrones y la montura verde. Es un diagnóstico por software, no
  una validación de Three/WebGL ni una reproducción completa del TEV.
- Guzmán, Acromo y Dexio no contienen materiales BLEND ni
  `CDC_ba_Body_TraGRE` en sus paquetes. Conserva sus estados OPAQUE/MASK;
  compartir gafas como accesorio no implica compartir el material de Kukui.

La causa de la discrepancia entre esa evidencia y el render WebGL queda sin
demostrar. Para localizarla, usa `--diagnostic albedo|secondary|tev`:
`albedo` sustituye solo el RGB final por el atlas de unidad 0; `secondary`
visualiza la entrada de iluminación secundaria; `tev` conserva el TEV.
Los tres omiten el casco de contorno y conservan geometría, UV, descartes,
profundidad y mezcla. `albedo` conserva el alfa calculado por TEV;
`secondary` usa el alfa de la entrada secundaria. Por tanto, no son modos
de aceptación visual ni una emulación alternativa del juego.

Las salidas diagnósticas se guardan en
`scripts/.cache/arbol/sprites3d-diagnostics/<modo>/`, con índices y sellos
propios; no sobrescriben los sprites de producción. No requieren reextraer
los glTF ni modificar el catálogo de espera.

Ids para contraste: **`kukui,guzman,acromo,dexio`**. Ejecuta primero Kukui y
compara los tres diagnósticos; después, los otros tres como controles. Si el
albedo WebGL ya difiere del atlas, inspecciona el muestreo/unidades/UV; si solo
difiere TEV, inspecciona las entradas de iluminación y los valores del fragmento.
Comprueba también el efecto del contorno frente al render normal.

```sh
IDS=kukui,guzman,acromo,dexio
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --only "$IDS" --diagnostic albedo --size 768 --fps 1 --force
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --only "$IDS" --diagnostic secondary --size 768 --fps 1 --force
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --only "$IDS" --diagnostic tev --size 768 --fps 1 --force
# Render normal para comparación; no se presenta como un arreglo.
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --only "$IDS" --force
python3 -m unittest discover -s scripts/rom -p 'test_trainer_glasses.py'
npx vitest run scripts/lib/model-render.test.ts
```

Las pruebas nuevas fijan el contrato de diagnóstico y el contraste de la ROM
(opcional si no está disponible). Se ha comprobado la sintaxis de los módulos
JavaScript, del script del visor y del test Python; las suites y Chromium
quedan a cargo del coordinador según el alcance de edición. No se acredita
el cierre de esta incidencia. No hay cambios en la interfaz de la web.

## Expresiones de los 14 entrenadores: UV y contorno (30/11/2026)

Conserva el estado UV del fotograma 0 del standing slot 4; no selecciones otra
celda por el grosor aparente de los labios. La lectura de los 14 paquetes de la
ROM identifica dos superficies de expresión por entrenador: `Eye` y `Mouth`,
excepto Kukui, que usa **`Eye` y `BodyB`**. Blasco no tiene sección de material
en su standing: usa el estado inicial de GFMaterial. En los otros 13 las pistas
de unidad 0 conservan las escalas del material y fijan las traslaciones en cero.
En las 28 superficies el resultado es escala `(1,1)`, matriz identidad, fuente
UV0, wrap REPEAT y filtros NEAREST (mag 0, min 2, sin mipmaps exportados).

Las celdas están delimitadas por las UV de la malla, no por una escala global
omitida. Por ejemplo, Kukui tiene ojos en `tr0004_00_Eye.tga` (256×256), con UV
aproximadas U `0,082…0,418`, V `2,765…2,987`; al repetir V corresponden a
`0,765…0,987`. Su cara/boca usa `tr0004_00_BodyB.tga` (128×128), U
`0,008…0,959`, V `1,008…1,991`. Conserva la repetición: fijar clamp recortaría
esas coordenadas fuera de `[0,1]`. BodyB incluye la cara completa, la barba y el
atlas de boca; no comparte el atlas de ojos. No se ha encontrado un cambio de
celda ni una escala pendiente de aplicar en el fotograma inicial de estos modelos.

Excluye del casco negro extruido las superficies marcadas
`extras.gfExpressionSurface`. El exportador obtiene esta marca de las pistas
GFMotion de unidad 0 de los entrenadores y del atlas `tr…_Eye.tga` (también cubre
el standing sin pistas de Blasco); excluye los bucles UV de efectos. Usa esta
marca en `materialPolicy`, sin una excepción por id o por nombre BodyB.
La exclusión anterior del visor solo comprobaba los nombres Eye/Iris/Mouth y
dejaba pasar la cara de Kukui. Ese pase añadido usa BackSide y extrusión de
0,6 unidades: puede engrosar los bordes interiores de la boca. No pertenece al
atlas ni al TEV original. Retirarlo de la cara corrige esa capa artificial;
el aspecto final de labios, mandíbula y barba debe confirmarse al renderizar.
No reduzcas líneas del atlas ni escales la boca para compensar el contorno.

`apply_material_motion` conserva los valores del material cuando una curva está
ausente y sincroniza la matriz completa con `KHR_texture_transform`. Busca las
unidades por su índice GF, no por su posición en la lista. Las pruebas nuevas
cubren escala no unitaria, cambio de celda por curva, unidad fuera de orden,
BodyB sin nombre Mouth, Blasco sin pistas, control de cuerpo/Pokémon y contraste
opcional de las 28 superficies con la ROM.

Regenera el informe local para inspeccionar materiales, atlas, límites UV,
matrices, fuentes y samplers. No contiene imágenes y se deja en caché ignorada:

```sh
python3 scripts/rom/audit_trainer_expressions.py "$ROM"
```

Reextrae y renderiza los **14 ids** para revisar ojos y boca, incluida la silueta
de mandíbula de Kukui. La extracción es necesaria para incorporar la marca;
no basta con volver a renderizar un glTF anterior:

```sh
IDS=rojo,azul,destra,acromo,cintia,dexio,aza,guzman,kiawe,kukui,lulu,francine,sina,blasco
python3 scripts/rom/usum_models.py "$ROM" --pool --force --only "$IDS"
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --only "$IDS" --force
USUM_ROM="$ROM" python3 -m unittest discover -s scripts/rom -p 'test_trainer_expressions.py'
npx vitest run scripts/lib/model-render.test.ts
```

Verificación de esta entrega de edición: inspección local de los 14 paquetes,
lectura de los atlas de Kukui y revisión de sintaxis. Las suites, la compilación
y las capturas quedan a cargo del coordinador. La retirada del contorno está
implementada; no se acredita la corrección visual hasta comparar los renders.
La incidencia de gafas conserva su diagnóstico independiente.

## Montura de Kukui: excluir el componente del casco (30/11/2026)

Aplica esta corrección sobre la exclusión de expresiones anterior. La comparación
`tev`/producción del coordinador conserva la montura verde sin el casco artificial;
los cambios de ojos y boca ya están contrastados por separado. No cambies el
albedo, TEV, opacidad ni atlas para corregir la montura.

La montura pertenece a un componente de **40 vértices y 76 triángulos** de la
primera primitiva `BodyA_OptMesh`/`BodyA`, compartida con ropa y cuerpo. Sus
posiciones coinciden con vértices del borde de los cristales `BodyD` y `BodyE`;
ambos comparten el atlas de unidad 0 `tr0004_00_BodyA.tga`. Los cristales BLEND
ya carecen de casco. `BodyA` es OPAQUE, EdgeType 0, por lo que la política por
material permitía un casco también sobre la montura. No excluyas `BodyA` entero:
conserva los **1088 triángulos restantes** de su primera primitiva y las otras
tres primitivas del material.

`accessoryOutlineIndices` limita la exclusión a componentes por conectividad de
índices de materiales OPAQUE con programa `BattleChara`, atlas de unidad 0 común
y posiciones de vértice exactamente compartidas con una superficie BLEND.
Aplica el filtro únicamente al índice de la geometría clonada para el casco;
conserva posiciones, atributos de skinning y geometría de color. Usa las
posiciones originales del exportador GF en espacio común de modelo, antes del
skinning. La regla no depende de ids, nombres BodyA ni del color verde.
No unas componentes por proximidad ni por cajas solapadas: la caja de `BodyF`
también solapa los cristales, aunque su vértice más cercano dista 11,82 unidades;
ese criterio eliminaría un casco ajeno a las gafas. La regla requiere vértices
compartidos y no pretende cubrir accesorios construidos con una separación.

Distingue los estados extraídos del mecanismo artificial: la ROM proporciona
EdgeType y colores por vértice; la montura tiene alfa de vértice 255. En los
materiales de Kukui el stencil está desactivado; cuerpo y montura prueban y
escriben profundidad, mientras los cristales prueban sin escribir. El casco
local añade BackSide, extrusión constante de 0,6, profundidad con escritura y
orden -1, sin el TEV del material. No hereda un programa original de contorno.
No interpretes el alfa de vértice como grosor sin decodificar ese programa: esta
corrección es una exclusión geométrica del casco añadido, no una emulación del
postprocesado, máscara o grosor de contorno de USUM. Las reglas de contorno de
Pokémon y las exclusiones de la entrega 10 se conservan.

Las pruebas añadidas cubren componentes unidos a cristales, ropa en la misma
primitiva, dos pases de cristal, material renombrado, unidad 0 fuera de orden,
solapamiento sin vértices comunes, atlas distinto, ausencia de cristal y control
Pokémon. No acreditan fidelidad visual ni reconstrucción del contorno del juego.
Las suites, el re-render y la comparación visual corresponden al coordinador.
No hace falta reextraer para este filtro; sí debe estar incorporada la extracción
anterior de `gfExpressionSurface` para conservar el arreglo de boca.

Verificación local de edición: sintaxis de ambos módulos JavaScript y
`git diff --check` correctos. La auditoría de índices sobre los glTF disponibles
del manifiesto (14 entrenadores y 497 Pokémon) identifica un único cambio:
los 40 vértices/76 triángulos del casco de montura descrito. `BodyF`, los otros
13 entrenadores y los índices de todos los Pokémon quedan intactos. Esta
comprobación de geometría no sustituye capturas ni pruebas de WebGL.

Re-render de los **14 entrenadores** y muestra de Pokémon de las exclusiones
anteriores (contrasta frente/espalda y fotogramas de espera):

```sh
IDS=rojo,azul,destra,acromo,cintia,dexio,aza,guzman,kiawe,kukui,lulu,francine,sina,blasco
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --only "$IDS" --size 768 --fps 1 --force
IDS=spiritomb,rotom,moltres,weezing,guzzlord,buzzwole,muk
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --only "$IDS" --force
npx vitest run scripts/lib/model-render.test.ts
```


## Encuadre por silueta animada (01/12/2026)

Calcula la unión de las cajas proyectadas (`x/profundidad`, `y/profundidad`) de
todo el bucle, con la seguridad geométrica del contorno. Centra esa caja y ajusta
el FOV para que su dimensión mayor ocupe el lienzo menos **4 px por lado**.
Usa un único encuadre por bucle y vista, también para entrenadores. Antes del
ajuste de FOV, limita la perspectiva con la distancia calculada desde la geometría
animada visible (apartado «Perspectiva de modelos grandes»). Conserva orientación,
geometría, luz y tiempos; fija distancia, FOV y desplazamiento del frustum durante
todo el bucle para evitar bamboleo. La dimensión menor conserva el espacio sobrante; no deformes
la silueta para llenar ambas dimensiones. La caja geométrica es conservadora:
texturas transparentes pueden dejar margen adicional. El empaquetador comprueba
el alfa final; no se acredita un margen visible exacto sin revisar el render.

Descarta mantener el FOV común y ampliar el PNG después: los modelos pequeños
parten de pocos píxeles y la ampliación no recupera detalle. Descarta acercar la
cámara: cambia la perspectiva y exige resolver otra vez las profundidades.
Descarta encuadrar cada fotograma: introduce cambios de tamaño y posición durante
la espera. Encuadra frente y espalda por separado para aprovechar el lienzo en
cada vista; la escala de combate procede de los metadatos, no del tamaño visible
del WebP. Ajusta la silueta después de fijar la distancia; ampliar el FOV desde
una cámara demasiado próxima no corrige la deformación por perspectiva.

### Contrato de metadatos para K4

Conserva el array de una entrada de `<id>-<lado>.sprite.json`, el índice y todos
los campos previos. `spriteScale` mantiene su definición:
`tan(originalFov/2) / tan(fov/2)`. **Ahora admite valores >1**, además de 1 y <1.
El consumidor debe usar `tamañoCSS = tamañoCSSDeReferencia / spriteScale`, sin
limitar el factor a 1. No multipliques otra vez por el FOV ni por `worldHeight`.

Añade `anchor: {x, y}` en **píxeles del lienzo original**, desde arriba/izquierda:
es la proyección del origen `(0,0,0)` del modelo con el encuadre final. Para un
lienzo de ancho CSS `W`, sitúa su esquina en
`(apoyoX - anchor.x * W / width, apoyoY - anchor.y * W / width)`.
No limites el anclaje a los bordes: en modelos flotantes puede quedar fuera.
K4 debe comprobar esta forma/unidad frente a su lector `arbolSprites3d.ts`, que
no está en este worktree; adapta allí el lector si esperaba otra representación.
No deduzcas el apoyo de la caja alfa: perdería la altura de los modelos flotantes.

`framing.version: 3` identifica el contrato con distancia limitada por geometría. Conserva `fov`, `originalFov`,
`padding`, `worldHeight`, `worldUnitsPerPixel`, `sampledFrames` y `spriteScale`;
añade `center: [x,y]` y `bounds: {minX,minY,maxX,maxY}`, en coordenadas
proyectadas anteriores al FOV. `camera.target` conserva el de referencia;
`camera.position` registra la posición ajustada. `originalFov` corresponde a esa
distancia y sigue abarcando 300 unidades en el plano objetivo. Para reconstruir
la proyección usa también `framing.center`, `camera.near` y `camera.far`.
Regenera los sprites: el hash del pipeline invalida automáticamente los sellos.
No mezcles escalas y anclajes nuevos con WebP antiguos.

### Muestra y comprobaciones del coordinador

`--output` selecciona la carpeta de salida para PNG, WebP, hojas, índice e
informes; no escribe en la carpeta de modelos. En el manifiesto local faltan
**Cutiefly y Joltik**; no sustituyas esos ids por otras especies. El comando usa
los cinco ids disponibles y respeta sus vistas del manifiesto (Rotom, Manectric
y Wailord: espalda; Garchomp: ambas; Lulu: frente):

```sh
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --only rotom,manectric,garchomp,wailord,lulu --size 384 --fps 30 --output scripts/.cache/arbol/sprites3d-encuadre --force
npx vitest run scripts/lib/model-render.test.ts
```

Si se incorporan Cutiefly/Joltik al manifiesto y a los glTF, añade sus ids al
`--only`. Compara las hojas y todos los fotogramas contra los renders previos;
comprueba detalles de los pequeños, ausencia de bordes recortados y, en K4,
escala relativa y punto de apoyo con `spriteScale`/`anchor` (también flotantes).
Las pruebas sin Chromium cubren ampliación, reducción, extremos tardíos, margen,
proyección, anclaje, recuperación de escala y entradas degeneradas. Las suites,
el render, la compilación y la validación visual corresponden al coordinador.

### Perspectiva de modelos grandes (01/12/2026)

Calcula el radio máximo de los vértices visibles de todo el bucle respecto al
objetivo de cámara, incluida la envolvente del contorno. Usa
`distancia = max(distanciaDeReferencia, 4 × radio)`. No uses posiciones de huesos:
un joint auxiliar fuera de la malla no debe modificar la cámara. Muestrea también
geometría detrás de la cámara inicial antes de validar la proyección. Desplaza
la cámara sobre su eje óptico, sin cambiar objetivo, azimut ni elevación, y
conserva esa distancia durante todo el bucle. Recalcula después las profundidades,
los planos cercano/lejano, el FOV y el frustum centrado.

El límite `radio/distancia ≤ 1/4` acota a `5/3` el aumento relativo entre los puntos
más próximo y más lejano. Los modelos cuyo radio no supera 250 unidades conservan
la cámara a 1.000. El radio es tridimensional para no elegir distancias distintas
por la orientación frontal o trasera; no es una excepción por especie.
Recalcula el FOV de referencia para conservar 300 unidades en el plano objetivo:
mantener el FOV anterior al alejar la cámara reduciría la escala recuperada por K4.
El contrato `spriteScale` y el anclaje en píxeles conservan su significado.

**Diagnóstico local de Wailord:** su espera es `a/0/9/4`, entrada 4163, slot 0,
120 fotogramas; todos los huesos conservan escala 1 durante el bucle. La jerarquía
glTF, incluidas las bifurcaciones, reproduce las matrices calculadas desde la ROM
con error absoluto máximo `9,57e-5` en los 120 fotogramas (redondeo float32).
La caja del fotograma 0 mide aproximadamente `1006 × 583 × 1489` unidades.
No hay un joint desviado agrandando el encuadre: se usan vértices con skinning.

Las profundidades de los vértices visibles explican el defecto, antes del margen
de contorno (mediciones del bucle completo, no de una sola captura):

| Modelo | Frente: profundidad mín./máx. | Espalda: profundidad mín./máx. | Aumento relativo frente/espalda | Distancia corregida aprox. |
| --- | --- | --- | --- | --- |
| Wailord | 317 / 1669 | 142 / 1615 | 5,26 / 11,41 | 3900 |
| Gyarados | 755 / 1320 | 647 / 1201 | 1,75 / 1,86 | 1571 |
| Steelix | 531 / 1134 | 871 / 1391 | 2,14 / 1,60 | 2208 |
| Snorlax | 930 / 1080 | 930 / 1078 | 1,16 / 1,16 | 1000 |

El plano cercano previo queda a mitad de la profundidad mínima positiva: no
recorta el cuerpo. Abrir el FOV hasta 113,29° en la espalda de Wailord encaja
la cola próxima, pero mantiene su aumento desproporcionado respecto al cuerpo
lejano. Descarta cambiar el idle o modificar huesos/escalas para corregir ese
defecto: la distorsión procede de una cámara próxima a una malla de gran tamaño.
Con la distancia corregida, el aumento relativo de Wailord es aproximadamente
1,42 de frente y 1,48 de espalda; el FOV geométrico baja a unos 16° y 18°.
Estas medidas no acreditan todavía la fidelidad visual del render TEV corregido.

**Regeneración por el coordinador, ambas vistas:** el manifiesto del pool solo
pide espalda de Wailord. Crea un manifiesto de revisión separado en la carpeta
de modelos para solicitar ambos lados sin alterar el contrato del pool:

```sh
node --input-type=module <<'JS'
import {readFileSync, writeFileSync} from 'node:fs'
const dir = 'scripts/.cache/arbol/models'
const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`, 'utf8'))
const row = manifest.models.find(m => m.id === 'wailord')
if (!row) throw new Error('Falta Wailord en el manifiesto local')
manifest.models = [{...row, sides: ['front', 'back']}]
writeFileSync(`${dir}/wailord-camera-manifest.json`, JSON.stringify(manifest, null, 2))
JS
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/wailord-camera-manifest.json --include-doubtful --only wailord --size 384 --fps 30 --output scripts/.cache/arbol/sprites3d-encuadre --force
npx vitest run scripts/lib/model-render.test.ts
```

No uses el id semántico como argumento posicional sin manifiesto: ese modo de
demostración reconoce Pokémon por id numérico y lo trataría como entrenador.
Revisa los PNG/WebP de ambos lados y los controles grandes antes de integrar.
Las regresiones añadidas cubren las profundidades medidas de Wailord en ambas
vistas, conservación de cámaras pequeñas y escala mundial, geometría tardía
detrás de la cámara inicial, margen y anclaje. Chromium y las suites quedan a
cargo del coordinador en este encargo.
## Publicación web q90 (DEC-117, Jose, 30/11/2026)

Publica `public/sprites/arbol3d/` con `npm run gen:arbol-sprites3d`. Lee los PNG
originales de `<id>-<lado>/frames.json` y los metadatos de `<id>-<lado>.sprite.json`;
no uses el WebP sin pérdida como entrada de otra compresión. Conserva los modelos
glTF, los PNG y los WebP sin pérdida en la caché ignorada: sirven para re-renderizar,
cambiar escala o generar otra calidad sin repetir la extracción de ROM.

Usa WebP con pérdida **quality=90, method=6, alpha_quality=100**, 30 Hz y bucle
infinito. Reparte el redondeo de milisegundos por límites absolutos para no alargar
el bucle. Reutiliza la limpieza de puntos aislados del empaquetador de renders.
El manifiesto público identifica la ROM, los metadatos/PNG por SHA-256, el resultado
por SHA-256, los parámetros y las versiones de Pillow/libwebp. El índice ligero de
`src/generated/arbol/sprites3d.json` lleva solo tamaño, escala y anclaje de los
sprites disponibles, y se carga con el modo Árbol.

Descarta la publicación sin pérdida (444 MB, 15–30 MB por combate) y calidad 80
(Jose requiere buena calidad). Las muestras aprobadas q90 reducen Camerupt Mega
4,5 → 1,4 MB, Weezing 3,2 → 1,7 MB e Incineroar 0,84 → 0,50 MB sin diferencia
visible en el contraste del coordinador.

Conserva explícitamente el GIF X4a para **Vivillon, Pheromosa, Torkoal,
Gourgeist Pequeño/Grande/Extragrande, Wormadam Arena/Basura, Castform Lluvia/Nieve/Sol,
Minior núcleo y Minior Meteoro**. Las tres primeras exclusiones proceden de los
defectos visuales revisados; las demás, del estado `dudoso`/`fallo` del manifiesto.
No interpretes una captura existente como aprobación de un modelo dudoso.
El manifiesto público registra esta lista y cualquier render ausente.

El campo usa [la colocación compartida con la maqueta](#colocación-del-campo-01122026).
Proyecta el origen del modelo con la cámara de `.sprite.json` para fijar el apoyo
sin perseguir los pies de cada fotograma. Reserva el lienzo entero para no cortar alas ni efectos. Usa el WebP
animado del rival en el campo y conserva los retratos VS y el entrenador propio
aprobados. Ante error de descarga, vuelve al GIF y a sus límites X4a.
Hoy y Resultado conservan sus GIF más ligeros. La precarga diferida abarca solo las
vistas utilizadas de los doce Pokémon del reto y su rival; las transformaciones
se cargan al mostrarlas, sin descargar el resto del pool.

Para regenerar desde una caché externa sin modificarla:

```sh
npm run gen:arbol-sprites3d -- --origen /ruta/a/arbol/sprites3d
npm run gen:arbol-sprites3d -- --origen /ruta/a/arbol/sprites3d --comprobar
```

Para republicar solo algunos ids sin recodificar el resto, usa `--solo` (ver
[publicación selectiva](#halo-negro-de-pokabu_tail-y-publicación-selectiva-13122026)).

El manifiesto de modelos se busca en `../models/manifest.json` respecto al origen;
usa `--modelos /ruta/manifest.json` si está en otra ubicación. Instala Pillow con
soporte WebP animado y numpy; no se necesita Chromium para publicar.
`--comprobar` coteja entradas, parámetros, versiones, huellas e índice sin volver
a comprimir; un archivo público ajeno al lote provoca error para evitar publicar
renders rechazados de una generación anterior.

La recodificación reutiliza resultados con huellas válidas y conserva puntos de
reanudación en `scripts/.cache/arbol/published-sprites3d/`, también ignorados. Usa
`--procesos 1..8` para ajustar el trabajo local (4 por defecto); publica desde un
solo proceso del generador a la vez. El plan temporal se guarda en la caché del
worktree, separado del origen externo, y se retira al terminar.

### Colocación del campo (01/12/2026)

Usa `src/ui/common/arbolSpritePlacement.ts` tanto en `UsumTopScreen` como en la
maqueta de combate. Conserva los encuadres de `combate.png`: lienzo de 162 px para
Garchomp y Cintia, y de 274 px para Incineroar. Compensa `spriteScale` y ancla por
el origen del modelo como referencia de encuadre, sin usar las alturas de la
Pokédex. La cámara común del render offline no reproduce por sí sola el encuadre
de combate de USUM: los modelos pequeños necesitan acercamiento. Conserva los
tres encuadres aprobados y exige una dimensión dominante mínima de 104 px al
rival y al jugador, sin deformar las siluetas ni igualar sus alturas. El mínimo
de 160 px del jugador se descarta porque agranda Manectric hasta casi igualarlo
a Typhlosion: con los metadatos v2 publicados sus alturas naturales proyectadas
son aproximadamente 137 y 163 px, respectivamente. Con 104 px de mínimo,
Manectric conserva esa relación y Rotom queda por debajo de ambos.
Estos mínimos son una aproximación de presentación pendiente de contraste en
navegador; no proceden de una tabla de cámaras extraída de USUM. Rotom,
Ribombee, Lurantis y Manectric tienen pruebas con metadatos publicados; Joltik y
Cutiefly no están publicados en el pool y los extremos diminutos se cubren con
metadatos sintéticos, sin atribuirles renders reales.

Publica `bounds` (unión alfa de todos los fotogramas del WebP) en el manifiesto y
su índice. Tras aplicar el mínimo de combate, reduce la escala si la silueta
desborda la zona de su bando;
no recuperes el tamaño físico sin límite: Wailord ocupa varias pantallas al
deshacer su encuadre offline. Mantén el rival bajo el HUD superior (y ≥ 32) y al
menos el 60 % del cuerpo propio sobre el HUD inferior (y=198), permitiendo el
recorte natural por la izquierda y abajo. Ajusta el conjunto una sola vez por
bucle; no recortes ni persigas cada pose. Estos límites se aplican exclusivamente
a los WebP del campo; conserva el ajuste X4a para los GIF y el sustituto.


### Consumo web del encuadre v2 (01/12/2026)

Publica el lote completo con `npm run gen:arbol-sprites3d -- --origen <sprites3d-v2>`
cuando termine el render con brillo 1,18 aprobado por Jose. No mezcles imágenes de
un lote con metadatos de otro. El publicador conserva `spriteScale`, el anclaje en
píxeles y `framing` en el manifiesto y en `src/generated/arbol/sprites3d.json`.
El índice v1 y sus WebP siguen siendo válidos hasta publicar el lote completo.

Para v1 sin anclaje explícito, calcula el origen con la cámara común. Para v2,
conserva `anchor: {x,y}` tal cual, aunque quede fuera del lienzo: reconstruirlo
solo con `camera.target` ignora `framing.center` y desplaza los modelos flotantes.
El consumidor acepta también el par `[x,y]` de los índices v1. Divide la escala
CSS por `spriteScale` sin limitarlo a 1 y conserva los mínimos y límites de la
colocación del campo. Así, ampliar y desplazar el render aumenta el detalle sin
cambiar el tamaño visible ni su posición. La sombra usa el mismo anclaje.

Mantén separados `framing.bounds` (coordenadas proyectadas del render) y `bounds`
del índice (unión alfa en píxeles de todo el WebP). La colocación usa estos últimos.
Las muestras de prueba v1/v2 en `src/test-utils/fixtures/arbol-sprites3d.json`
proceden del índice publicado y de los renders `sprites3d-encuadre` de Rotom,
Garchomp, Manectric, Wailord y Lulú; cubren ampliación, reducción, siluetas extremas
y anclaje flotante. Las pruebas sintéticas verifican la invariancia exacta de
posición y tamaño para los cuatro puestos, sin depender de Chromium. Las cajas
CSS de los tres encuadres aprobados se prueban contra referencias v1 fijas: al
publicar v2 cambia el tamaño del lienzo CSS, aunque su silueta conserve la escala.


### Poké Ball: modelo y animación por programa (01/12/2026)

Usa `ob0204_00`, GARC `a/1/7/4`, entrada 96: es la Poké Ball normal, no la
Amor Ball. El catálogo contiguo empieza con `ob0201_00` (93, Master Ball,
morada), `ob0202_00` (94, Ultra Ball, amarilla) y `ob0203_00` (95, Super Ball,
azul). La textura `ob0204_00_Body.tga` tiene el hemisferio superior rojo
(muestra RGBA 238/85/98/255) e inferior blanco/gris; conserva su albedo original.

El render estático rosa usa `CDC_ba_MonsterBallGRE`, dos mapas de reflejo
`Bmball_shade01/02` y proyección de normales aproximada. No cambies de bola ni
recolorees el atlas para corregir ese resultado. Las pistas de objeto usan
`albedo-lit`: albedo ROM multiplicado por una luz direccional acotada (0,65–1),
sin sumar esos reflejos. Es una aproximación específica de la bola, pendiente
de comparación visual del coordinador, no una reproducción exacta de su TEV.
No se aplica al render de Pokémon/entrenadores sin pista de objeto.

Los 19 slots físicos de movimiento del paquete están vacíos. Conserva el
skin (9 huesos, 720 vértices), SHA-256 del paquete y la pose de diagnóstico.
Con `--animate`, exporta dos modelos con pistas declaradas en un manifiesto
independiente del pool: giro completo en 0,32 s sobre [1,0,1] y apertura suave
de -100° en 0,3 s sobre el eje X del modelo, usando la bisagra `UpperParts`.
La traslación de esa articulación ya está en el borde trasero; convierte el eje
a su espacio padre y conserva la rotación de reposo. No separes vértices ni
atribuyas estas pistas a movimientos ROM. La apertura debe fallar si falta la
bisagra. El encuadre offline muestrea una envolvente común de ambas pistas,
incluido el extremo abierto, antes de renderizar: la bola cerrada conserva
cámara, escala y posición entre giro y apertura.

Renderiza a 50 fps (16 fotogramas de giro y 15 de apertura), comprueba las dos
hojas y publica con Pillow: WebP q90 con alfa y manifiesto de origen, huella,
pista, duración y calidad. El publicador rechaza renders sin pista/material,
menos de 12 fotogramas, vacíos o recortados. Ejecuta desde la raíz:

```bash
python3 scripts/rom/usum_ball.py 'scripts/.cache/arbol/rom/Pokemon Ultra Moon (Europe) (En,Ja,Fr,De,Es,It,Zh,Ko).3ds' --out scripts/.cache/encargo4/models --animate
node scripts/render-arbol-models.mjs --manifest scripts/.cache/encargo4/models/pokeball-manifest.json --size 128 --fps 50 --output scripts/.cache/encargo4/render --force
python3 scripts/rom/publish_usum_ball.py scripts/.cache/encargo4/render --models scripts/.cache/encargo4/models/pokeball-manifest.json
```

La extracción y publicación solo leen archivos locales; el renderer requiere
Chromium y usa la dependencia three.js del renderer existente. Mantén todas las
cachés dentro del worktree, ya que `scripts/.cache/arbol` puede enlazar a una
ruta de solo lectura. El directorio público es `public/ui/usum/bola/`.
El manifiesto vacío conserva el 2D hasta publicar. Reinicia Vite/recompila tras
publicar: el manifiesto se importa estáticamente, evitando peticiones WebP que
no existen. Precarga solo las dos bolas publicadas con los recursos USUM.

`UsumSendOut` conserva la trayectoria y el reloj de sonido del envío. Monta la
apertura al abrirse, para que no avance durante la espera inicial. El instante
de montaje y la visibilidad respetan x1/x2/x4; el reloj interno de WebP lo
controla el navegador y no se acelera. Si falla el giro, recupera el 2D; si falta
la apertura, conserva el destello. Revisa giro, bisagra, color, escala entre
ambas pistas, transparencia y sincronía en intro/relevos antes de integrar.

## Tsareena y familia pururill: control de sombra (01/12/2026)

**Decisión de Jose, 01/12/2026:** aplica la versión amplia aprobada en la
comparativa a Tsareena, Mega-Altaria, Masquerain y Jellicent. Neutraliza
`gfVertex.b` en reposo cuando coinciden `PokeNormal` y
`PDC_pm_pururill_BodyALW`, la etapa 1 escribe el buffer RGB y la etapa 3
interpela `[buffer, previous, vertex.blue]` (operación 4, fuentes
`[13,15,0]`, operandos `[0,0,12]`). No filtres por constantes de paleta,
`edgeType`, modo alfa ni etapa 0. La regla pertenece al shader/combinador;
no añadas excepciones por especie, material o textura.

**Motivo:** el azul blanco de entrada fuerza el color teñido del buffer aun
cuando las etapas de iluminación ya han recuperado el albedo claro. En
Tsareena, `Eye` y `BodyAPururill00` usan este programa; el buffer conserva
atlas multiplicado por `[213,201,200]/255`. El blanco del atlas extraído es
`[235,235,235]`; sus sombras pintadas `[197,186,185]` deben conservarse.
La constante `[221,195,195]` pertenece a los materiales `Body*_ShadowALW`,
no a los dos materiales pururill. Las unidades 0/1/2 usan UV0: albedo,
`DummyTex` blanco y normal. No falta otra textura de aclarado.

**Corrección:** añade únicamente `gfVertex.b = 0.0` antes del TEV.
Conserva las seis etapas, constantes, escrituras de buffer, LUT, alfa de
vértice y cobertura, UV, culling y contorno. Es una aproximación del control
de reposo del programa de vértices ausente, no una emulación completa de
`PokeNormal`. No neutralices los demás canales. Con LUT secundaria
`[1,0,1]`, albedo `[235,235,235,255]` y alfa de vértice `12/255`, el combinador
produce aproximadamente `[202,189,190]` con azul 1 y `[240,239,240]` con azul 0,
antes del brillo y la conversión de salida.

**Alternativa descartada:** restringir la regla a la paleta fija de Tsareena
mantenía los otros tres modelos con el tinte de sombra incorrecto. Jose
prefiere la versión nueva de los cuatro tras ver la comparativa; sus cambios
son intencionados y no se tratan como regresiones. No subas el brillo para
compensarlo, sustituyas el resultado por el atlas, blanquees las constantes,
anules las LUT ni cambies la semántica compartida del buffer.

**Alcance comprobado sobre el manifiesto local:** de 3.337 materiales TEV,
cambian 15: dos de Tsareena, cinco de Mega-Altaria, cinco de Jellicent y tres
de Masquerain. Los otros 3.322 generan GLSL idéntico a `origin/main`
(`5b132f057d17c89dab3119050e10880c5245975a`); la iluminación conserva GLSL
idéntico en todos. Cuatro entradas sin glTF disponible quedan fuera del cotejo.
Esta comprobación acredita alcance de código, no los renders finales.

El test sin caché ni Chromium de `scripts/lib/model-render.test.ts` cubre
el combinador capturado y sus límites, y comprueba la incorporación exclusiva
de la asignación del azul en las trece variantes de los otros tres modelos.
Conserva las huellas SHA-256 de sus etapas originales. Los once materiales
de control ajenos a la familia conservan su huella GLSL de `origin/main`,
incluidos los cuatro pases de alas de Masquerain, el cuerpo ordinario y
los iris de Tsareena. Sus capturas están en
`scripts/fixtures/arbol/tev-shadow-controls.json`, con programas compartidos
y paletas separadas para evitar duplicar combinadores. Las huellas proceden
del generador anterior, no del corregido.

### Masquerain: antenas, alas y límites del render

Audita el modelo base de la ROM local (`a/0/9/4`, entrada 3727; espera de
combate en 3731, slot 0) antes de atribuir una parte blanca a una malla ausente:

- **Geometría y visibilidad:** el modelo y el glTF tienen ocho mallas.
  `BodyPururill01` contiene ambas antenas con ocelo, simétricas en posición
  (X aproximadamente −58,27…58,27), con skin de `LEar1/2` y `REar1/2`.
  La única pista de visibilidad, `pm0284_00_BodySkin`, permanece activa en
  los 61 fotogramas de la espera; ninguna malla exportada recibe una pista
  que la oculte. Ningún material activa `helper` o `idleHidden`.
- **La antena blanca:** ambos lados muestrean el atlas naranja con ocelo,
  con repetición en espejo en U. El alfa de vértice capturado es 255 en el
  lado X < −20 y 12 en X > 20. La etapa 3 suma ese alfa al anterior y la
  etapa 4 lo usa para añadir el color `[255,248,178]` al RGB. Con alfa 1 se
  satura el dibujo de una antena; la silueta sigue presente. No es un
  descarte por alfa (`0x10`, desactivado), una textura ausente ni la
  supresión de una antena por visibilidad. El azul de sombra no modifica
  ese alfa. Falta resolver cómo el programa de vértices `PokeNormal`
  transforma esa entrada para entregar el control de iluminación al
  fragmento; la cadena TEV por sí sola no acredita el valor de sustitución.
- **Cuatro alas translúcidas:** `BodyRediba_WingVco00/01/02/03` conservan
  42 vértices y 48 triángulos por pase. Los pares 00/03 y 01/02 cubren
  las caras opuestas de las dos parejas de alas, con winding inverso y
  skin de `LArmA/B` y `RArmA/B`. `cullMode = 2` conserva las caras
  delanteras de cada pase; no falta una cara por eliminar el pase opuesto.
  Usan `PDC_pm_rediba_WingGRE`, sin contorno artificial, con mezcla
  `SRC_ALPHA / ONE_MINUS_SRC_ALPHA`, sin escritura de profundidad y
  alpha test `0x61` (descarta alfa ≤ 0).
- **Planos grises:** son las superficies articuladas de las alas, no mallas
  auxiliares que deban ocultarse. La unidad 1 es `pm0284_00_BodyMask.tga`
  en formato LA8; su alfa es aproximadamente 119–120/255 en las regiones
  de alas, y la etapa 4 lo entrega como cobertura final. La máscara usa
  UV0, matriz de escala `[2,1]` y repetición en espejo; la unidad 0 aporta
  el atlas azul claro y la 2 el normal. No se está usando el alfa opaco de
  `BodyNor` como cobertura. La baja opacidad y la superposición de caras
  explican que los cuatro miembros no se distingan como cuatro siluetas
  independientes en todos los fotogramas. El GLSL de las alas es idéntico
  a `origin/main`: la corrección pururill no añade ni modifica esos pases.

No cambies alfa, culling ni visibilidad para forzar cuatro figuras separadas.
No se ha demostrado una pérdida de malla ni una asignación errónea de textura
que justifique esa corrección. La fidelidad del brillo de las antenas y del
aspecto final de las alas requiere resolver el programa de vértices y
contrastar con el juego. Anular el alfa de vértice de toda la familia
eliminaría también otras entradas de iluminación sin haberlas reproducido.

### Re-render y verificación de integración

Re-renderiza ambas vistas de `altariamega`, `jellicent`, `masquerain` y
`tsareena`. No requieren reextracción. Conserva los PNG por fotograma y las
hojas para revisar la animación completa y los planos de las alas sobre fondo
oscuro y claro; no basta con el primer fotograma. No se regeneran ni publican
assets con esta edición. El coordinador debe ejecutar los tests y comprobaciones
globales, los renders y la revisión visual antes de integrar.

```sh
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --brightness 1.18 --size 384 --fps 30 --output scripts/.cache/arbol/render-pururill-amplio --only altariamega,jellicent,masquerain,tsareena --force
```

## Halo negro de `pokabu_Tail` y publicación selectiva (13/12/2026)

**Causa.** `PDC_pm_pokabu_TailGRE` es una capa de luz aditiva (SRC_ALPHA/ONE) con alfa
opaco. En la 3DS se suma a un framebuffer opaco y su fondo negro no aporta nada; en el
lienzo transparente del render, la misma mezcla escribía alfa 1 y el negro quedaba
visible: halo negro en la bola de la cola de Azumarill, la cola de Volbeat y los anillos
de Cresselia. La regla de Volbeat de la entrega 4 («cobertura desde la intensidad RGB»)
solo existía en la política anterior a la TEV; la política TEV (`materialPolicy` con
`tev.version === 1`) no la tenía.

**Regla.** `materialPolicy(...).glow` es cierto solo para `pm_pokabu_Tail` en modo BLEND
con factor de destino ONE. En esas capas, `model-render.html` toma como alfa la
intensidad máxima RGB (por el alfa TEV), divide el color por ella y compone source-over;
descarta los píxeles sin intensidad. No la generalices a toda mezcla aditiva:
`megagangar_Mask` va oculto como auxiliar, `chonchie_Glow` (Lanturn, Xurkitree) se omite
en la espera (`idleHidden`) y `0769_Y_Eff` (Gallade-Mega) ya se ve bien; cambiarlos exige
contraste visual propio.

**Afectados del pool** (re-renderizados y publicados): Ampharos, Ampharos-Mega,
Azumarill, Cresselia, Cryogonal, Dusknoir, Golem-Alola y Volbeat, animados y fijos.

**Publicación selectiva.** Las cachés locales de render no reproducen byte a byte todo lo
publicado: regenerar el lote completo recodifica cientos de WebP sin cambio visual. Usa
`--solo` con los ids re-renderizados; el resto del manifiesto se conserva tal cual
(y falla si su WebP ya no coincide con el publicado):

```sh
IDS=ampharos,ampharosmega,azumarill,cresselia,cryogonal,dusknoir,golemalola,volbeat
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest.json --include-doubtful --only $IDS --force
node scripts/render-arbol-models.mjs --manifest scripts/.cache/arbol/models/manifest-frontales.json --include-doubtful --size 256 --fps 2 --brightness 1.18 --output scripts/.cache/arbol/frontales/todo --only $IDS --force
npm run gen:arbol-sprites3d -- --solo $IDS
npm run gen:arbol-sprites3d-fijos -- --solo ${IDS/azumarill,/}
```

Si el manifiesto de modelos de la caché no es el de la publicación, el generador puede
retirar entradas (p. ej. `sina-front`) o cambiar la cabecera: compara el manifiesto con
HEAD y conserva todo salvo las entradas de los ids publicados.
