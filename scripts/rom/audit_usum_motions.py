"""Lista slots físicos y mide poses sin renderizar ni modificar glTF.

Uso: python3 scripts/rom/audit_usum_motions.py ROM [--only id,id] [--blocks 4,5,6,7]
Salida diagnóstica ignorada en scripts/.cache/arbol/motion-audit.json.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import struct

import numpy as np

from gfanim import motion, pose_at, skeleton, world_matrices
from gfmodel import pack_entries
from model_catalog import load_catalog
from usum_models import (Archive, OUT, POKEMON_GARC, TRAINER_GARC, TRAINERS,
                         Rom, parts, trainer_motion_slots)


def pose_metrics(bones, animation, samples=9):
    """RMS de posiciones globales / diagonal del esqueleto de reposo.

    Muestrea fases uniformes, incluidos ambos extremos. No es un máximo ni un
    criterio de selección. La pose de enlace puede estar muy lejos del standing.
    """
    rest = world_matrices(bones)[:, :3, 3]
    extent = float(np.linalg.norm(np.ptp(rest, axis=0)))
    if extent <= 0:
        raise ValueError('Esqueleto de reposo sin extensión')
    frames = np.linspace(0, animation['frames'], samples)
    poses = np.array([world_matrices(bones, pose_at(bones, animation, f))[:, :3, 3] for f in frames])
    def rms(delta):
        return round(float(np.sqrt(np.mean(np.sum(delta ** 2, axis=-1))) / extent), 8)
    return dict(restExtent=round(extent, 6), restRms=rms(poses - rest),
                travelRms=rms(poses - poses[0]), sampleFrames=frames.tolist())


def slot_record(slot, data, bones):
    row = dict(slot=slot, bytes=len(data))
    if not data:
        return dict(row, state='empty')
    row['sha256'] = hashlib.sha256(data).hexdigest()
    if data[:4] != struct.pack('<I', 0x60000):
        return dict(row, state='not-motion')
    count, = struct.unpack_from('<I', data, 4)
    sections = {kind: (offset, length) for kind, length, offset in
                (struct.unpack_from('<3I', data, 8 + i * 12) for i in range(count))}
    frames, flags = struct.unpack_from('<2I', data, sections[0][0])
    row.update(frames=frames, seconds=round(frames / 30, 6), loop=bool(flags & 1),
               sections=sorted(sections))
    try:
        animation = motion(data)
    except ValueError as error:
        # Los clips solo de ojos/boca/UV no son errores de selección esquelética.
        return dict(row, state='not-skeletal', reason=str(error))
    return dict(row, state='decoded', tracks=len(animation['tracks']),
                **pose_metrics(bones, animation))


def audit(rom_path, only=None, blocks=(4,)):
    catalog = load_catalog()['pokemon']
    identifiers = {r['id'] for r in catalog} | set(TRAINERS)
    selected = set(only.split(',')) if only else identifiers
    if selected - identifiers:
        raise ValueError(f'Ids desconocidos: {sorted(selected - identifiers)}')
    rom = Rom(rom_path)
    rows = []
    try:
        pokemon = Archive(rom, POKEMON_GARC)
        trainers = Archive(rom, TRAINER_GARC)
        for source in catalog:
            if source['id'] not in selected:
                continue
            row = dict(id=source['id'], kind='pokemon', entry=source['entry'], blocks=[])
            try:
                model = parts(pokemon.read(source['entry']), b'PC')[0]
                bones = skeleton(model)
                for block in blocks:
                    slots = parts(pokemon.read(source['entry'] + block), b'PC')
                    row['blocks'].append(dict(offset=block, slots=[slot_record(i, d, bones) for i, d in enumerate(slots)]))
            except (ValueError, TypeError) as error:
                row['error'] = str(error)
            rows.append(row)
            print(source['id'], flush=True)
        for identifier, (entry, model_name) in TRAINERS.items():
            if identifier not in selected:
                continue
            container = parts(trainers.read(entry), b'CM')
            address = next(a for k, n, a in pack_entries(container[0]) if k == 'model' and n == model_name)
            bones = skeleton(container[0][address:])
            rows.append(dict(id=identifier, kind='trainer', entry=entry, model=model_name,
                             slots=[slot_record(i, d, bones) for i, d in enumerate(trainer_motion_slots(container[1]))]))
    finally:
        rom.file.close()
    return dict(version=1, metric='RMS global bone-origin distance / rest skeleton diagonal; 9 uniform phases; not a selector',
                fps=30, models=rows)


def write_csv(destination, result):
    fields = ['id', 'kind', 'entry', 'block', 'slot', 'state', 'frames', 'seconds',
              'loop', 'tracks', 'restExtent', 'restRms', 'travelRms', 'sha256']
    with open(destination, 'w', newline='', encoding='utf-8') as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction='ignore')
        writer.writeheader()
        for model in result['models']:
            for block in model.get('blocks', [dict(offset='CM:1', slots=model.get('slots', []))]):
                for slot in block['slots']:
                    writer.writerow(dict(model, block=block['offset'], **slot))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('rom')
    parser.add_argument('--only')
    parser.add_argument('--blocks', default='4')
    parser.add_argument('--out', default=str(Path(OUT).parent / 'motion-audit.json'))
    parser.add_argument('--csv', help='Exporta también el inventario numérico por slot')
    args = parser.parse_args()
    result = audit(args.rom, args.only, tuple(int(b) for b in args.blocks.split(',')))
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    if args.csv:
        write_csv(args.csv, result)
