"""Publica solo las dos pistas de Poké Ball como WebP q90 con alfa y trazabilidad.

Uso: python3 scripts/rom/publish_usum_ball.py DIRECTORIO_RENDER --models MANIFIESTO_MODELOS
"""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image
from pack_model_sprites import frame_delays


def publish(render, models, output):
    root, output = Path(render), Path(output)
    source = json.loads(Path(models).read_text())
    rows = {row['id']: row for row in source['models']}
    assets = {}
    # Valida y codifica todo antes de reemplazar el manifiesto público.
    encoded = {}
    for key in ('spin', 'open'):
        ident = f'pokeball-{key}'
        row = rows[ident]
        if row['kind'] != 'object' or row['animationSource'] != 'procedural-not-ROM':
            raise ValueError('Se requieren pistas sintéticas de objeto explícitas')
        folder = root / f'{ident}-front'
        meta = json.loads((folder / 'frames.json').read_text())
        if meta.get('proceduralTrack') != row['track'] or meta.get('surface') != 'albedo-lit':
            raise ValueError('Render obsoleto o sin pista/material de bola')
        frames = [Image.open(folder / path).convert('RGBA') for path in meta['frames']]
        if len(frames) < 12:
            raise ValueError('La animación debe tener al menos 12 fotogramas')
        for frame in frames:
            box = frame.getchannel('A').getbbox()
            if not box or box[0] == 0 or box[1] == 0 or box[2] == frame.width or box[3] == frame.height:
                raise ValueError('Bola vacía o recortada')
        import io
        data = io.BytesIO()
        frames[0].save(data, format='WEBP', save_all=True, append_images=frames[1:],
                       duration=frame_delays(meta['times'], meta['duration']), loop=0, quality=90, alpha_quality=100, lossless=False, method=6)
        encoded[key] = data.getvalue()
        assets[key] = {'file': f'{key}.webp', 'sha256': hashlib.sha256(encoded[key]).hexdigest(),
                       'frames': len(frames), 'duration': meta['duration'], 'source': row['source'],
                       'track': row['track'], 'surface': 'albedo-lit', 'quality': 90}
    output.mkdir(parents=True, exist_ok=True)
    for key, data in encoded.items():
        (output / f'{key}.webp').write_bytes(data)
    (output / 'manifest.json').write_text(json.dumps({'version': 1, 'animationSource': 'procedural-not-ROM',
                                                    'assets': assets}, indent=2) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('render')
    parser.add_argument('--models', required=True)
    parser.add_argument('--out', default='public/ui/usum/bola')
    args = parser.parse_args()
    publish(args.render, args.models, args.out)
