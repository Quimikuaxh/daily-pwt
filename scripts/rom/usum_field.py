"""Escenario de combate del Árbol de Combate de USUM a glTF (Daily Battle Tree, DEC-113).

Lee la ROM de USUM de Jose (descifrada; no se copia ni se versiona), saca de `a/0/8/1` (un paquete `BG` por escenario de combate) las tres
variantes del Árbol y escribe su modelo en `scripts/.cache/arbol/field/<variante>.gltf` (ignorado). `npm run gen:arbol-field` las
renderiza después con `scripts/render-arbol-field.mjs`.

Uso: `npm run gen:usum-field -- RUTA_ROM`. Requiere Python 3.10 y Pillow 10.
"""
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from n3ds import Rom, garc, maybe_lz  # noqa: E402
from gfmodel import to_gltf  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'scripts', '.cache', 'arbol', 'field')
# Entrada de `a/0/8/1` → variante (nombre del modelo `btl_G_b_<variante>`).
VARIANTS = {66: 't1', 67: 't2', 51: 'tw'}
# Mallas de lluvia y nieve: el clima no se pinta en el fondo.
SKIP = ('_all_snow', '_all_rain')


def field_pack(data):
    """Partes de un paquete `BG`: `BG`, número de partes y tabla de desplazamientos."""
    if data[:2] != b'BG':
        raise ValueError('No es un paquete de escenario (BG)')
    count = struct.unpack('<H', data[2:4])[0]
    offsets = struct.unpack(f'<{count + 1}I', data[4:8 + 4 * count])
    return [data[offsets[i]:offsets[i + 1]] for i in range(count)]


def extract(rom_path, out=OUT):
    rom = Rom(rom_path)
    entries = garc(rom.read('a/0/8/1'))
    os.makedirs(out, exist_ok=True)
    written = {}
    for entry, variant in VARIANTS.items():
        model = maybe_lz(field_pack(maybe_lz(entries[entry][0]))[0])
        gltf = to_gltf(model, skip=SKIP)
        expected = f'btl_G_b_{variant}'
        if not any(texture['name'].startswith(expected) for texture in gltf['images']):
            raise ValueError(f'La entrada {entry} de a/0/8/1 no es {expected}')
        path = os.path.join(out, f'{variant}.gltf')
        with open(path, 'w', encoding='utf-8') as handle:
            json.dump(gltf, handle)
        written[variant] = [mesh['name'] for mesh in gltf['meshes']]
    return written


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Uso: npm run gen:usum-field -- RUTA_ROM (la ROM de Ultrasol o Ultraluna descifrada)')
    for variant, meshes in extract(sys.argv[1]).items():
        print(f'{variant}: {", ".join(meshes)}')
