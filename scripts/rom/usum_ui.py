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


def dump(rom_path, out=OUT):
    rom = Rom(rom_path)
    index = []
    for archive in ARCHIVES:
        for entry, subs in enumerate(garc(rom.read(archive))):
            if not subs:
                continue
            data = maybe_lz(subs[0])
            if data[:4] != b'ALYT':
                continue
            folder = f"{archive.replace('/', '-')}-{entry}"
            for name, content in sorted(alyt(data).items()):
                if not name.endswith('.bflim'):
                    continue
                image = bflim(content)
                buffer = io.BytesIO()
                image.save(buffer, 'PNG', optimize=True)
                png = buffer.getvalue()
                relative = f"{folder}/{os.path.basename(name)[:-len('.bflim')]}.png"
                os.makedirs(os.path.join(out, folder), exist_ok=True)
                with open(os.path.join(out, relative), 'wb') as handle:
                    handle.write(png)
                index.append({'archive': archive, 'entry': entry, 'name': name, 'png': relative,
                              'width': image.width, 'height': image.height, 'sha256': hashlib.sha256(png).hexdigest()})
    with open(os.path.join(out, 'index.json'), 'w', encoding='utf-8') as handle:
        json.dump(index, handle, indent=1, ensure_ascii=False)
        handle.write('\n')
    return index


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Uso: npm run gen:usum-ui -- RUTA_ROM (la ROM de Ultrasol o Ultraluna descifrada)')
    textures = dump(sys.argv[1])
    print(f'{len(textures)} texturas en {os.path.relpath(OUT, ROOT)}')
