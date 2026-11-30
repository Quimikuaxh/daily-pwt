"""Texturas de la interfaz de combate de Ultrasol / Ultraluna (Daily Battle Tree, docs/ARBOL-BATALLA.md §2.4 y DEC-112).

Lee la ROM de USUM de Jose (descifrada, `NoCrypto`; fuera del repositorio, no se copia ni se versiona) y vuelca a PNG las texturas
(BFLIM) de los archivos de layout (ALYT) de la interfaz de combate en `scripts/.cache/arbol/usum-ui/` (ignorado), con un índice
`index.json` (archivo, entrada, nombre, tamaño y SHA-256 del PNG). Las piezas que use la interfaz se eligen con las maquetas y se
versionan aparte, recortadas, en `public/ui/usum/`.

Archivos (rutas de la RomFS de Ultraluna europea):
- `a/0/6/7`: combate (botones principales, botones de movimiento, cajas de PS, Mega y Z, iconos de tipo y de estado, efectos).
- `a/0/6/8`: combate, parte de arriba (barras de PS, cajas de información, temporizador) y selección de objetivo.
- `a/0/7/6`: cursores.
- `a/0/7/9`: lista de Pokémon (cambio de Pokémon en combate).
- `a/2/6/0`: menús del Árbol de Combate.
- `a/1/2/5`: hoja de iconos (tipos, estados, idiomas); de ella se recortan los iconos de tipo a `tipos/<tipo>.png` (50 x 20, el
  tamaño del panel `type_icon` de los botones de movimiento, que el juego rellena con esta hoja).

Idioma: cada entrada guarda una versión por idioma, en este orden: japonés, inglés, francés, italiano, alemán, español, coreano, chino
simplificado y chino tradicional. Se vuelca la española (`LANGUAGE`): trae los rótulos traducidos («PODER Z», «NORMAL», «Eficaz»).
Las entradas con una sola versión no tienen texto.

Uso: `npm run gen:usum-ui -- RUTA_ROM`. Requiere Python 3.10 y Pillow 10 o posterior.
"""
import hashlib
import io
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from n3ds import Rom, alyt, bflim, garc, maybe_lz  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'scripts', '.cache', 'arbol', 'usum-ui')
ARCHIVES = ['a/0/6/7', 'a/0/6/8', 'a/0/7/6', 'a/0/7/9', 'a/2/6/0']
LANGUAGE = 5  # español
ICONS = 'a/1/2/5'
# Iconos de tipo en la hoja de iconos: celdas de 50 x 20 por filas, en el orden de tipos del juego.
TYPE_ORDER = ['normal', 'lucha', 'volador', 'veneno', 'tierra', 'roca', 'bicho', 'fantasma', 'acero', 'fuego', 'agua', 'planta',
              'electrico', 'psiquico', 'hielo', 'dragon', 'siniestro', 'hada']
TYPE_CELLS = [(147, 94), (201, 94)] + [(1 + 54 * column, 116 + 22 * row) for row in range(4) for column in range(4)]


# Retoques de la versión española, por textura: (filas, primera columna, columnas de origen en orden). Cada columna de destino desde la
# primera toma la de origen indicada; así se quitan o duplican columnas sin pintar nada nuevo.
# Grpfont_Battle_Zenryoku («PODERZ»): la R era 1 px más ancha que el resto y la Z iba casi pegada a ella (Jose, 29/11/2026: «la R se ve
# un poco más grande, y la Z tiene poco espacio»). Se quita la columna 69 (interior de la R) y se añaden 2 columnas de la placa (75)
# antes de la Z; la placa sigue llegando hasta su borde (columna 90 duplicada al final).
RETOUCHES = {
    'a-0-6-7-8/Grpfont_Battle_Zenryoku.png': ((144, 161), 69, list(range(70, 77)) + [75, 75] + list(range(77, 90)) + [90]),
}


def retouch(image, rows, start, sources):
    y0, y1 = rows
    columns = [image.crop((x, y0, x + 1, y1 + 1)) for x in sources]
    for i, column in enumerate(columns):
        image.paste(column, (start + i, y0))
    return image


def localized(subs):
    return subs[LANGUAGE] if len(subs) > LANGUAGE else subs[0]


def save_png(image, out, relative):
    buffer = io.BytesIO()
    image.save(buffer, 'PNG', optimize=True)
    png = buffer.getvalue()
    os.makedirs(os.path.dirname(os.path.join(out, relative)), exist_ok=True)
    with open(os.path.join(out, relative), 'wb') as handle:
        handle.write(png)
    return hashlib.sha256(png).hexdigest()


def dump(rom_path, out=OUT):
    rom = Rom(rom_path)
    index = []
    for archive in ARCHIVES:
        for entry, subs in enumerate(garc(rom.read(archive))):
            if not subs:
                continue
            data = maybe_lz(localized(subs))
            if data[:4] != b'ALYT':
                continue
            folder = f"{archive.replace('/', '-')}-{entry}"
            for name, content in sorted(alyt(data).items()):
                if not name.endswith('.bflim'):
                    continue
                image = bflim(content)
                relative = f"{folder}/{os.path.basename(name)[:-len('.bflim')]}.png"
                if relative in RETOUCHES:
                    image = retouch(image.convert('RGBA'), *RETOUCHES[relative])
                index.append({'archive': archive, 'entry': entry, 'name': name, 'png': relative,
                              'width': image.width, 'height': image.height, 'sha256': save_png(image, out, relative)})
    sheet = bflim(maybe_lz(localized(garc(rom.read(ICONS))[0])))
    index.append({'archive': ICONS, 'entry': 0, 'name': 'iconos', 'png': 'iconos.png', 'width': sheet.width, 'height': sheet.height,
                  'sha256': save_png(sheet, out, 'iconos.png')})
    for kind, (x, y) in zip(TYPE_ORDER, TYPE_CELLS):
        relative = f'tipos/{kind}.png'
        index.append({'archive': ICONS, 'entry': 0, 'name': f'tipo {kind}', 'png': relative, 'width': 50, 'height': 20,
                      'sha256': save_png(sheet.crop((x, y, x + 50, y + 20)), out, relative)})
    with open(os.path.join(out, 'index.json'), 'w', encoding='utf-8') as handle:
        json.dump(index, handle, indent=1, ensure_ascii=False)
        handle.write('\n')
    return index


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Uso: npm run gen:usum-ui -- RUTA_ROM (la ROM de Ultrasol o Ultraluna descifrada)')
    textures = dump(sys.argv[1])
    print(f'{len(textures)} texturas en {os.path.relpath(OUT, ROOT)}')
