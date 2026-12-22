"""Extrae modelos animados de combate de USUM a la caché local, sin copiar la ROM.

Uso: python3 scripts/rom/usum_models.py RUTA_ROM [--out DIRECTORIO] [--roza RUTA_ROM_RUBI_OMEGA]
Requiere Python 3, Pillow y NumPy. Consulte docs/ARBOL-MODELOS.md.
"""
import argparse
import base64
import binascii
import json
import os
import struct

from n3ds import Rom, maybe_lz
from gfanim import animated_gltf, model_pack, motion, dogars_effect_loop

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'scripts', '.cache', 'arbol', 'models')
POKEMON_GARC = 'a/0/9/4'
TRAINER_GARC = 'a/1/7/4'
# Índices físicos, incluidos los huecos; véase el catálogo en ARBOL-MODELOS.md.
POKEMON_BATTLE_MOTION_ENTRY = 4
POKEMON_BATTLE_IDLE_SLOT = 0
TRAINER_STANDING_SLOT = 4
TRAINER_MOTION_SELECTION = 'standing-slot-4-v2'
TRAINERS = {
    'rojo': (33, 'tr0037_00'), 'azul': (34, 'tr0038_00'),
    'destra': (38, 'tr0049_00'), 'acromo': (40, 'tr0051_00'),
    'cintia': (41, 'tr0052_00'), 'dexio': (43, 'tr0056_00'),
    'aza': (37, 'tr0048_00'), 'guzman': (13, 'tr0013_00'),
    'kiawe': (20, 'tr0020_00'), 'kukui': (5, 'tr0004_00'),
    'lulu': (22, 'tr0022_00'), 'francine': (15, 'tr0015_00'),
    'blasco': (39, 'tr0050_00'),
    'giovanni': (277, 'tr0040_00'), 'helio': (280, 'tr0043_00'),
    'ghechis': (281, 'tr0044_00'), 'lysson': (282, 'tr0045_00'),
    'lylia': (3, 'tr0002_00'), 'chris': (23, 'tr0023_00'),
}


# Entrenadores con el modelo de Rubí Omega y Zafiro Alfa (DEC-137): cinco entradas seguidas por personaje (modelo, un paquete sin usar
# y tres de animaciones). `frame` es la postura de su presentación (ranura 1) que se mantiene en la espera; `yaw` lo pone de frente.
ROZA_GARC = 'a/1/3/3'
ROZA_PRESENTATION_SLOT = 1
ROZA_BREATH = 'helio'
ROZA_TRAINERS = {
    'maximo': dict(entry=40, model='rsbt0005_00', frame=0, yaw=-0.75),
    'magno': dict(entry=45, model='rsbt0019_00', frame=0, yaw=0),
    'aquiles': dict(entry=50, model='rsbt0024_00', frame=65, yaw=0),
}


# No inventar escalas ni prestar esperas con compensación de huesos distinta.
GIF_FALLBACKS = {
    'sina': 'Identidad rechazada: entrada 73 tr0105_00 es una niña con vestido azul, no Sina; conservar sprite 2D',
    'gourgeistsmall': 'Modelo y texturas vacíos; reutilización y escala sin verificar: conservar GIF de la forma Small',
    'gourgeistlarge': 'Modelo y texturas vacíos; reutilización y escala sin verificar: conservar GIF de la forma Large',
    'wormadamsandy': 'Modelo y texturas presentes, espera slot 0 vacía; flags de esqueleto distintos de Plant: conservar GIF Sandy',
    'wormadamtrash': 'Modelo y texturas presentes, espera slot 0 vacía; flags de esqueleto distintos de Plant: conservar GIF Trash',
}


class Archive:
    """Índice GARC con lectura diferida: no carga los 1,3 GB de Pokémon en memoria.

    Usa la misma FATB que n3ds.garc, pero lee solo las entradas seleccionadas.
    """
    def __init__(self, rom, path):
        self.rom = rom
        self.offset, self.size = rom.files[path]
        h = rom._read(self.offset, 0x24)
        if h[:4] != b'CRAG':
            raise ValueError('No es un GARC')
        header_size, = struct.unpack_from('<I', h, 4)
        data_offset, = struct.unpack_from('<I', h, 16)
        fato = rom._read(self.offset + header_size, 12)
        if fato[:4] != b'OTAF':
            raise ValueError('GARC sin FATO')
        fato_size, count = struct.unpack_from('<IH', fato, 4)
        fat_offset = self.offset + header_size + fato_size
        fat_head = rom._read(fat_offset, 12)
        if fat_head[:4] != b'BTAF':
            raise ValueError('GARC sin FATB')
        fat_size, = struct.unpack_from('<I', fat_head, 4)
        fat = rom._read(fat_offset, fat_size)
        self.entries = []
        cursor = 12
        for _ in range(count):
            bits, = struct.unpack_from('<I', fat, cursor)
            cursor += 4
            subs = []
            for bit in range(32):
                if bits >> bit & 1:
                    start, end, length = struct.unpack_from('<III', fat, cursor)
                    cursor += 12
                    if not 0 <= start <= end or length > end - start or data_offset + end > self.size:
                        raise ValueError('Entrada GARC fuera del archivo')
                    subs.append((self.offset + data_offset + start, length))
            self.entries.append(subs)

    def read(self, index, sub=0):
        offset, length = self.entries[index][sub]
        return maybe_lz(self.rom._read(offset, length))


def parts(data, magic):
    """PC/CM: magic ASCII, contador u16 y count+1 offsets absolutos."""
    if data[:2] != magic:
        raise ValueError(f'No es un contenedor {magic!r}')
    count, = struct.unpack_from('<H', data, 2)
    offsets = struct.unpack_from(f'<{count + 1}I', data, 4)
    if list(offsets) != sorted(offsets) or offsets[-1] > len(data) or offsets[0] < 4 + (count + 1) * 4:
        raise ValueError('Tabla PC/CM inválida')
    return [maybe_lz(data[s:e]) for s, e in zip(offsets, offsets[1:])]


def pokemon_entry(table, species, form=0):
    """La tabla se indexa por especie−1; cada forma ocupa nueve entradas."""
    if species < 1 or (species - 1) * 4 + 4 > len(table):
        raise ValueError(f'Especie fuera de la tabla: {species}')
    base, count, _flags = struct.unpack_from('<HBB', table, (species - 1) * 4)
    if not 0 <= form < count:
        raise ValueError(f'Forma {form} no disponible para {species}')
    return 1 + (base + form) * 9


def pokemon_sources(archive, species, form=0):
    entry = pokemon_entry(archive.read(0), species, form)
    container = parts(archive.read(entry), b'PC')
    model = container[0]
    shaders = parts(container[2], b'PS')
    textures = parts(archive.read(entry + 1), b'PC')
    motion_entry = entry + POKEMON_BATTLE_MOTION_ENTRY
    motions = parts(archive.read(motion_entry), b'PC')
    idle = motions[POKEMON_BATTLE_IDLE_SLOT]
    if not model:
        raise ValueError('Modelo principal vacío: reutilización de recursos/escala sin resolver')
    if not any(textures):
        raise ValueError('Bloque de texturas vacío: reutilización de recursos sin resolver')
    if not idle:
        raise ValueError('Espera slot 0 vacía: reutilización de animaciones sin resolver')
    animation = motion(idle)
    if not animation['loop'] or animation['frames'] <= 0:
        raise ValueError('Idle de combate sin bucle válido en el slot catalogado')
    source = {'garc': POKEMON_GARC, 'entry': entry, 'variant': form,
              'motion_entry': motion_entry, 'motion_slot': POKEMON_BATTLE_IDLE_SLOT}
    if b'FireSten_dogars' in model:
        # The idle resets effect UVs; the additional ROM loop drives the puffs.
        effect_slot = 25
        effect = motion(motions[effect_slot])
        animation = dogars_effect_loop(animation, effect)
        source['effect_motion_slot'] = effect_slot
    return model_pack(model, textures, shaders), animation, source


def trainer_motion_slots(pack):
    """GFMotionPack: conserva los índices físicos y los slots ausentes."""
    if len(pack) < 4:
        raise ValueError('GFMotionPack truncado')
    count, = struct.unpack_from('<I', pack)
    table_end = 4 + count * 4
    if table_end > len(pack):
        raise ValueError('Tabla GFMotionPack truncada')
    offsets = struct.unpack_from(f'<{count}I', pack, 4)
    starts = sorted(set(4 + offset for offset in offsets if offset))
    if any(start < table_end or start >= len(pack) for start in starts):
        raise ValueError('Offset GFMotionPack fuera del paquete')
    ends = dict(zip(starts, starts[1:] + [len(pack)]))
    return [pack[4 + offset:ends[4 + offset]] if offset else b'' for offset in offsets]


def trainer_idle(pack):
    """Standing de los paquetes de combate USUM: slot físico 4, sin búsqueda.

    El slot 3 también es un bucle, a menudo inmóvil y con otra pose. No sustituir
    un standing ausente por ese bucle ni por otro de menor recorrido.
    """
    slots = trainer_motion_slots(pack)
    if len(slots) <= TRAINER_STANDING_SLOT or not slots[TRAINER_STANDING_SLOT]:
        raise ValueError('Standing de entrenador ausente en el slot 4 catalogado')
    animation = motion(slots[TRAINER_STANDING_SLOT])
    if not animation['loop'] or animation['frames'] <= 0 or not animation['tracks']:
        raise ValueError('Standing de entrenador inválido en el slot 4 catalogado')
    return TRAINER_STANDING_SLOT, animation


def trainer_sources(archive, name):
    if name not in TRAINERS:
        raise ValueError(f'Entrenador sin mapear: {name}')
    entry, expected = TRAINERS[name]
    if entry is None:
        raise ValueError(f'Entrenador sin identidad verificable: {name}')
    container = parts(archive.read(entry), b'CM')
    from gfmodel import pack_entries
    if not any(kind == 'model' and model_name == expected for kind, model_name, _ in pack_entries(container[0])):
        raise ValueError(f'La entrada {entry} no contiene {expected}')
    idle_slot, animation = trainer_idle(container[1])
    return container[0], animation, {'garc': TRAINER_GARC, 'entry': entry, 'model': expected,
                                    'motion_slot': idle_slot, 'motion_selection': TRAINER_MOTION_SELECTION}


def roza_sources(archive, usum, source):
    """Modelo de ROZA en espera; la respiración sale de un entrenador de USUM (`h3d.standing`)."""
    import h3d
    from gfanim import skeleton
    from gfmodel import pack_entries
    entry = source['entry']
    pack, breath, _ = trainer_sources(usum, source['breath'])
    address = next(a for kind, _, a in pack_entries(pack) if kind == 'model')
    gltf, report = h3d.animated_gltf(archive.read(entry), archive.read(entry + source.get('pack', 2)), source['motion_slot'], source['frame'], source['yaw'],
                                     skeleton(pack[address:]), breath)
    if not any(node.get('name') == source['model'] for node in gltf['nodes']):
        raise ValueError(f"La entrada {entry} no contiene {source['model']}")
    return gltf, report


def trainer_source(identifier):
    """Origen que se guarda en el manifiesto y decide si un modelo ya extraído sigue valiendo."""
    if identifier in ROZA_TRAINERS:
        return dict(garc=ROZA_GARC, motion_slot=ROZA_PRESENTATION_SLOT, breath=ROZA_BREATH, **ROZA_TRAINERS[identifier])
    entry, model = TRAINERS.get(identifier, (None, None))
    return dict(garc=TRAINER_GARC, entry=entry, model=model, motion_selection=TRAINER_MOTION_SELECTION)


def extract(rom_path, out=OUT, pokemon=(727, 445), trainers=('cintia',)):
    """Escribe un JSON glTF autónomo por identificador y devuelve su validación numérica."""
    rom = Rom(rom_path)
    reports = {}
    try:
        os.makedirs(out, exist_ok=True)
        groups = [(pokemon, POKEMON_GARC, pokemon_sources), (trainers, TRAINER_GARC, trainer_sources)]
        for identifiers, path, loader in groups:
            if not identifiers:
                continue
            archive = Archive(rom, path)
            for identifier in identifiers:
                pack, animation, source = loader(archive, identifier)
                gltf, report = animated_gltf(pack, animation)
                report['source'] = source
                gltf['extras']['source'] = source
                destination = os.path.join(out, f'{identifier}.gltf')
                temporary = destination + '.tmp'
                with open(temporary, 'w', encoding='utf-8') as handle:
                    json.dump(gltf, handle, allow_nan=False, separators=(',', ':'))
                os.replace(temporary, destination)
                reports[str(identifier)] = report
                print(f'{identifier}: {json.dumps(report, ensure_ascii=False)}', flush=True)
    finally:
        rom.file.close()
    return reports


def write_json(destination, value):
    temporary = destination + '.tmp'
    with open(temporary, 'w', encoding='utf-8') as handle:
        json.dump(value, handle, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
    os.replace(temporary, destination)


def plan_manifest(pool, catalog):
    """Contrato del lote sin ROM: todos los ids aparecen, incluso sin resolver."""
    entries = {row['id']: row for row in catalog['pokemon']}
    models = []
    for requirement in pool['requirements']:
        row = entries.get(requirement['id'])
        models.append({**requirement, 'source': row, 'status': 'dudoso' if row else 'fallo',
                       'reason': row['reason'] if row else 'Especie sin catálogo', 'file': None, 'pending': True})
    for identifier in pool['trainers']:
        source = trainer_source(identifier)
        entry = source['entry']
        models.append(dict(id=identifier, kind='trainer', sides=['front'], file=None, pending=True,
                           status='dudoso' if entry is not None else 'fallo',
                           reason=('Identidad por revisar; standing de combate en el slot 4' if entry is not None
                                   else 'Sina sin localizar; tr0055_00 es Máscara Real, no usar como sustituto'),
                           source=source))
    for row in models:
        if row['id'] in GIF_FALLBACKS:
            row.update(fallback='gif', status='fallo', pending=False, file=None, reason=GIF_FALLBACKS[row['id']])
    return dict(version=1, models=models)


def reusable_model(path, source):
    """No salta JSON truncado, modelos antiguos ni recursos de otra forma."""
    try:
        with open(path, encoding='utf-8') as handle:
            model = json.load(handle)
        buffer = model['buffers'][0]
        prefix = 'data:application/octet-stream;base64,'
        if not buffer['uri'].startswith(prefix):
            return False
        if len(base64.b64decode(buffer['uri'][len(prefix):], validate=True)) != buffer['byteLength']:
            return False
        if source.get('garc') == TRAINER_GARC and (
                source.get('motion_selection') != TRAINER_MOTION_SELECTION or
                model['extras']['source'].get('motion_slot') != TRAINER_STANDING_SLOT):
            return False
        return (model['asset']['version'] == '2.0' and bool(model['skins']) and
                bool(model['animations'][0]['channels']) and
                bool(model['materials']) and
                all(m.get('extras', {}).get('gfMaterial', {}).get('tev', {}).get('version') == 1
                    for m in model['materials']) and
                model['extras']['catalogSource'] == source)
    except (OSError, ValueError, KeyError, IndexError, TypeError, AttributeError, binascii.Error):
        return False


def extract_pool(rom_path, out=OUT, force=False, pool=None, catalog=None, only=None, roza_path=None):
    from model_catalog import pool_data, load_catalog
    pool = pool if pool is not None else pool_data()
    catalog = catalog if catalog is not None else load_catalog()
    manifest = plan_manifest(pool, catalog)
    os.makedirs(out, exist_ok=True)
    manifest_path = os.path.join(out, 'manifest.json')
    selected = set(only.split(',')) if only else {row['id'] for row in manifest['models']}
    unknown = selected - {row['id'] for row in manifest['models']}
    if unknown:
        raise ValueError(f'Ids fuera del pool: {sorted(unknown)}')
    if only and os.path.isfile(manifest_path):
        with open(manifest_path, encoding='utf-8') as handle:
            previous = {row['id']: row for row in json.load(handle)['models']}
        manifest['models'] = [previous.get(row['id'], row) if row['id'] not in selected and
                              previous.get(row['id'], {}).get('source') == row['source'] and
                              previous.get(row['id'], {}).get('fallback') == row.get('fallback') else row
                              for row in manifest['models']]
    rom = Rom(rom_path)
    roza = Rom(roza_path) if roza_path else None
    archives = {}
    skipped = 0
    try:
        # Publica el plan completo antes de extraer: un corte nunca oculta ids pendientes.
        write_json(manifest_path, manifest)
        for row in manifest['models']:
            if row['id'] not in selected:
                continue
            source = row['source']
            if row.get('fallback') == 'gif':
                continue
            try:
                if source is None or source['entry'] is None:
                    raise ValueError(row['reason'])
                destination = os.path.join(out, row['id'] + '.gltf')
                if not force and reusable_model(destination, source):
                    skipped += 1
                    with open(destination, encoding='utf-8') as handle:
                        row['validation'] = json.load(handle)['extras'].get('validation', {})
                else:
                    garc = source['garc']
                    if garc == ROZA_GARC and roza is None:
                        raise ValueError('Modelo de Rubí Omega: falta --roza RUTA_ROM')
                    if garc not in archives:
                        archives[garc] = Archive(roza if garc == ROZA_GARC else rom, garc)
                    archive = archives[garc]
                    if garc == ROZA_GARC:
                        gltf, report = roza_sources(archive, archives.setdefault(TRAINER_GARC, Archive(rom, TRAINER_GARC)), source)
                        origin = source
                    elif row['kind'] == 'pokemon':
                        actual = pokemon_entry(archive.read(0), source['species'], source['variant'])
                        if actual != source['entry']:
                            raise ValueError('Catálogo incompatible con la tabla de esta ROM')
                        pack, animation, origin = pokemon_sources(archive, source['species'], source['variant'])
                    else:
                        pack, animation, origin = trainer_sources(archive, row['id'])
                    if garc != ROZA_GARC:
                        gltf, report = animated_gltf(pack, animation)
                    gltf['extras']['source'] = origin
                    gltf['extras']['catalogSource'] = source
                    write_json(destination, gltf)
                    row['validation'] = report
                row['file'] = row['id'] + '.gltf'
                row['status'] = source['status'] if row['kind'] == 'pokemon' else 'ok'
            except Exception as error:
                reason = f'{type(error).__name__}: {error}'
                if source and source.get('status') == 'dudoso':
                    reason += '; catálogo: ' + source['reason']
                row.update(status='fallo', reason=reason, file=None)
            row['pending'] = False
            write_json(manifest_path, manifest)
            print(f"{row['id']}: {row['status']}" + (f" — {row['reason']}" if row['status'] != 'ok' else ''), flush=True)
    finally:
        rom.file.close()
        if roza:
            roza.file.close()
    manifest['summary'] = {status: sum(r['status'] == status for r in manifest['models'])
                           for status in ('ok', 'dudoso', 'fallo')}
    manifest['summary'].update(pokemon=len(pool['requirements']), trainers=len(pool['trainers']), skipped=skipped)
    write_json(manifest_path, manifest)
    print(json.dumps(manifest['summary'], ensure_ascii=False), flush=True)
    return manifest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('rom')
    parser.add_argument('--out', default=OUT)
    parser.add_argument('--pool', action='store_true', help='Todo el pool y los entrenadores')
    parser.add_argument('--force', action='store_true', help='Regenera también los modelos válidos')
    parser.add_argument('--only', help='Ids semánticos separados por comas; requiere --pool')
    parser.add_argument('--roza', help='ROM descifrada de Rubí Omega, para los entrenadores de ROZA_TRAINERS')
    parser.add_argument('--catalog', action='store_true', help='Regenera la tabla semántica versionada')
    args = parser.parse_args()
    if args.only and not args.pool:
        parser.error('--only requiere --pool')
    if args.catalog:
        from model_catalog import build_catalog, pool_data, write_catalog
        rom = Rom(args.rom)
        try:
            catalog = build_catalog(Archive(rom, POKEMON_GARC), pool_data()['species'])
            write_catalog(catalog)
        finally:
            rom.file.close()
    if args.pool:
        result = extract_pool(args.rom, args.out, force=args.force, only=args.only, roza_path=args.roza)
        if any(row['status'] == 'fallo' and row.get('fallback') != 'gif' for row in result['models'] if not args.only or row['id'] in args.only.split(',')):
            raise SystemExit(1)
    elif not args.catalog:
        extract(args.rom, args.out)
