"""Escenario de combate del Árbol de Combate de USUM a glTF (Daily Battle Tree, DEC-113).

Lee la ROM de USUM de Jose (descifrada; no se copia ni se versiona), saca de `a/0/8/1` (un paquete `BG` por escenario de combate) las tres
variantes del Árbol y sus capas N/F en `scripts/.cache/arbol/field/<variante>[-near|-far].gltf` (ignorado).
Guarda también el inventario de los BG y las partes de luces outside/inside sin interpretar sus horarios.
`npm run gen:arbol-field` las renderiza después con `scripts/render-arbol-field.mjs`.

Uso: `npm run gen:usum-field -- RUTA_ROM`. Requiere Python 3.10 y Pillow 10.
"""
import json
import hashlib
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from n3ds import Rom, garc, maybe_lz  # noqa: E402
from gfmodel import pack_entries, to_gltf  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'scripts', '.cache', 'arbol', 'field')
# Entrada de `a/0/8/1` → variante (nombre del modelo `btl_G_b_<variante>`).
VARIANTS = {66: 't1', 67: 't2', 51: 'tw'}
# G = arena, N = piezas próximas, F = entorno lejano. No son versiones día/noche:
# las N contienen cuerdas/pilares/árboles y las F contienen mar, terreno y nubes.
ENVIRONMENT = {'t1': {'near': 127, 'far': 149}, 't2': {'near': 128, 'far': 150}, 'tw': {'near': 123, 'far': 137}}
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
    inventory = []
    for entry, files in enumerate(entries):
        parts = field_pack(maybe_lz(files[0]))
        model = maybe_lz(parts[0])
        # Los dos últimos BG guardan entorno/luces, no geometría.
        names = pack_entries(model) if model[:4] == b'\x00\x00\x01\x00' else []
        inventory.append({'entry': entry, 'models': [n for k, n, _ in names if k == 'model'],
                          'textures': [n for k, n, _ in names if k == 'texture'],
                          'parts': [{'size': len(p), 'sha256': hashlib.sha256(p).hexdigest()} for p in parts]})
    with open(os.path.join(out, 'rom-inventory.json'), 'w', encoding='utf-8') as handle:
        json.dump(inventory, handle, indent=2)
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
        for layer, source in ENVIRONMENT[variant].items():
            data = maybe_lz(field_pack(maybe_lz(entries[source][0]))[0])
            document = to_gltf(data, skip=SKIP)
            document['asset']['extras'] = {'garc': 'a/0/8/1', 'entry': source, 'layer': layer}
            with open(os.path.join(out, f'{variant}-{layer}.gltf'), 'w', encoding='utf-8') as handle:
                json.dump(document, handle)
    # Conservar las luces y su animación como evidencia, sin atribuirles horarios
    # hasta decodificar los tracks y la selección que hace el ejecutable.
    for source, name in ((166, 'outside'), (167, 'inside')):
        for part, data in enumerate(field_pack(maybe_lz(entries[source][0]))):
            with open(os.path.join(out, f'environment-{name}-{part}.bin'), 'wb') as handle:
                handle.write(data)
    return written


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Uso: npm run gen:usum-field -- RUTA_ROM (la ROM de Ultrasol o Ultraluna descifrada)')
    for variant, meshes in extract(sys.argv[1]).items():
        print(f'{variant}: {", ".join(meshes)}')
