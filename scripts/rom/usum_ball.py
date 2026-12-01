"""Extrae ob0204_00 (Poké Ball normal) y conserva el modelo ROM con su skin.

Sin --animate exporta la pose de diagnóstico. Con --animate declara pistas
sintéticas de giro y apertura por bisagra para el renderer offline; no son
movimientos extraídos de la ROM. Los 19 slots de movimiento están vacíos.
"""
import argparse
import hashlib
import json
from pathlib import Path

from gfanim import animated_gltf
from gfmodel import pack_entries
from n3ds import Rom
from usum_models import Archive, parts, trainer_motion_slots

SOURCE = {'garc': 'a/1/7/4', 'entry': 96, 'model': 'ob0204_00'}


def extract(rom_path, output, animate=False):
    rom = Rom(rom_path)
    try:
        container = parts(Archive(rom, SOURCE['garc']).read(SOURCE['entry']), b'CM')
        if not any(k == 'model' and n == SOURCE['model'] for k, n, _ in pack_entries(container[0])):
            raise ValueError('La entrada no contiene la Poké Ball ob0204_00')
        slots = trainer_motion_slots(container[1])
        available = [i for i, slot in enumerate(slots) if slot]
        if available:
            raise ValueError(f'El paquete tiene movimientos nuevos: revisar slots {available}')
        gltf, validation = animated_gltf(container[0], {'frames': 30, 'loop': True, 'tracks': {}})
        gltf['animations'][0]['name'] = 'diagnostico-pose-fija-no-animacion-rom'
        source = {**SOURCE, 'sha256': hashlib.sha256(container[0]).hexdigest(),
                  'motionSlots': len(slots), 'availableMotionSlots': available}
        gltf['extras'].update(source=source, diagnosticOnly=True)
        output = Path(output)
        output.mkdir(parents=True, exist_ok=True)
        model_id = 'pokeball-static'
        (output / f'{model_id}.gltf').write_text(json.dumps(gltf), encoding='utf-8')
        # Aislado del manifiesto del pool: --include-doubtful solo permite el diagnóstico.
        manifest = {'version': 1, 'diagnosticOnly': True, 'models': [{
            'id': model_id, 'kind': 'pokemon', 'status': 'dudoso', 'sides': ['front'],
            'file': f'{model_id}.gltf', 'source': source, 'validation': validation,
            'reason': 'Pose fija de diagnóstico; faltan vuelo y apertura verificados. No publicar en la web.',
        }]}
        if animate:
            gltf['extras'].update(diagnosticOnly=False, procedural=True)
            manifest = {'version': 1, 'models': []}
            tracks = {
                'spin': {'kind': 'rotation', 'axis': [1, 0, 1], 'turns': 1, 'duration': 0.32},
                'open': {'kind': 'opening', 'axis': [1, 0, 0], 'bone': 'UpperParts', 'angle': -100, 'duration': 0.3},
            }
            for name, track in tracks.items():
                ident = f'pokeball-{name}'
                (output / f'{ident}.gltf').write_text(json.dumps(gltf), encoding='utf-8')
                manifest['models'].append({'id': ident, 'kind': 'object', 'status': 'ok', 'sides': ['front'],
                    'file': f'{ident}.gltf', 'source': source, 'validation': validation,
                    'track': {**track, 'envelope': list(tracks.values())},
                    'surface': 'albedo-lit', 'animationSource': 'procedural-not-ROM'})
        path = output / ('pokeball-manifest.json' if animate else 'pokeball-diagnostic-manifest.json')
        path.write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
        print(path)
        return manifest
    finally:
        rom.file.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('rom')
    parser.add_argument('--out', default='scripts/.cache/arbol/models')
    parser.add_argument('--animate', action='store_true', help='Exportar giro y apertura por programa (no movimientos ROM)')
    args = parser.parse_args()
    extract(args.rom, args.out, args.animate)
