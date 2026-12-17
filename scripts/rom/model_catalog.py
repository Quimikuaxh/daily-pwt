"""Catálogo semántico reproducible. La ROM aporta entradas y nombres, nunca assets."""
import json
import os
import re
import subprocess
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CATALOG = os.path.join(ROOT, 'data', 'arbol', 'model-catalog.json')


def pool_data():
    return json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'scripts', 'lib', 'model-pool.mjs')], text=True))


def choose_variant(species, variants):
    """Resuelve códigos observados; nunca usa directamente el índice dex con sexos."""
    form, num = species['forme'], species['num']
    if not form:
        # Minior sin sufijo en Showdown es el núcleo rojo, no el meteorito.
        if num == 774:
            return 7, 'núcleo rojo de Minior: variante 7'
        return 0, 'base; macho por defecto'
    if form.startswith('Mega') or form == 'Primal' or form == 'Alola':
        code = {'Mega': '51', 'Mega-X': '51', 'Mega-Y': '52', 'Primal': '51', 'Alola': '61'}[form]
        matches = [v['variant'] for v in variants if any(t.endswith('_' + code) for t in v['tags'])]
        if matches:
            return matches[0], 'código de textura ' + code + '; primera variante (macho)'
        return None, 'Sin código de textura inequívoco para ' + form
    if num == 678 and form == 'F':
        return 1, 'Meowstic hembra: pm0734_01'
    # El orden semántico procede de formeOrder del motor local de Gen 7.
    # Los prefijos pm no son números de Pokédex desde Kalos.
    names = species['formeOrder']
    try:
        index = names.index(species['name'])
    except ValueError:
        return None, 'Forma ausente en formeOrder'
    if index < len(variants):
        return index, 'formeOrder Gen 7 y recuento ROM; confirmar nombres por atlas en casos especiales'
    return None, 'Índice de forma fuera del recuento ROM'


def build_catalog(archive, species_rows):
    from usum_models import pokemon_entry
    table = archive.read(0)
    scanned = {}
    rows = []
    for species in sorted(species_rows, key=lambda r: r['id']):
        num = species['num']
        if num not in scanned:
            _, count, _ = struct.unpack_from('<HBB', table, (num - 1) * 4)
            variants = []
            for variant in range(count):
                entry = pokemon_entry(table, num, variant)
                data = archive.read(entry + 1)
                tags = sorted(set(t.decode() for t in re.findall(rb'pm\d{4}_\d{2}', data)))
                variants.append(dict(variant=variant, entry=entry, tags=tags))
            scanned[num] = variants
        variants = scanned[num]
        variant, reason = choose_variant(species, variants)
        if variant is not None and not 0 <= variant < len(variants):
            variant, reason = None, 'Variante propuesta fuera del recuento ROM'
        row = dict(id=species['id'], name=species['name'], species=num, variant=variant,
                   entry=None, garc='a/0/9/4', status='ok', reason=reason, variantCount=len(variants), tags=[])
        if variant is None:
            row['status'] = 'dudoso'
        else:
            row.update(entry=variants[variant]['entry'], tags=variants[variant]['tags'])
            if not row['tags']:
                row.update(status='dudoso', reason=reason + '; bloque sin texturas propias: falta resolver reutilización/escala')
            # No afirmar nombres por un mero índice en familias de orden excepcional.
            # Kyurem Blanco, contrastado con su render (16/12/2026, DEC-131).
            if species['id'] != 'kyuremwhite' and ((num in (201, 351, 386, 710, 711, 718, 774, 800, 646) and species['forme']) or num == 774):
                row.update(status='dudoso', reason=row['reason'] + '; asociación semántica pendiente de contraste visual')
        rows.append(row)
    return dict(version=1, source='USUM EU NoCrypto: a/0/9/4 + @pkmn/sim gen7 local', pokemon=rows,
                unresolved=[row['id'] for row in rows if row['status'] == 'dudoso'])


def load_catalog(path=CATALOG):
    with open(path, encoding='utf-8') as handle:
        return json.load(handle)


def write_catalog(catalog, destination=CATALOG):
    """Una fila por forma mantiene la tabla revisable sin copiarla en otro documento."""
    with open(destination + '.tmp', 'w', encoding='utf-8') as handle:
        handle.write('{\n  "version": 1,\n  "source": ' + json.dumps(catalog['source'], ensure_ascii=False) + ',\n  "pokemon": [\n')
        handle.write(',\n'.join('    ' + json.dumps(row, ensure_ascii=False, separators=(',', ':')) for row in catalog['pokemon']))
        handle.write('\n  ],\n  \"unresolved\": ' + json.dumps(catalog['unresolved'], ensure_ascii=False) + '\n}\n')
    os.replace(destination + '.tmp', destination)
