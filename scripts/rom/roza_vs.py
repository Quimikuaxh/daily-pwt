"""Ilustraciones de la pantalla VS de los entrenadores con modelo de ROZA, hechas con su propio modelo (docs/ARBOL-MODELOS.md).

Uso: python3 scripts/rom/roza_vs.py RUTA_ROM_ULTRALUNA RUTA_ROM_RUBI_OMEGA
Deja `scripts/.cache/arbol/vs/<id>.png` (400 × 240, de cintura para arriba), de donde las publica `usum_assets.py`.
WikiDex solo tiene las de ROZA a 323 × 194 y con otro encuadre.
"""
import json
import math
import os
import subprocess
import sys
import tempfile

from PIL import Image

import usum_models as models

OUT = os.path.join(models.ROOT, 'scripts', '.cache', 'arbol', 'vs')
SIZE, WIDTH, HEIGHT = 2048, 400, 240
OUTLINE = 0.4  # en este tamaño, el trazo de 1 px de las demás ilustraciones
CAMERA = math.radians(20)  # azimut de la cámara de entrenadores (`cameraSettings`): girado lo mismo, el modelo la mira de frente
# Postura: paquete de animaciones (entrada del modelo + `pack`), ranura, fotograma, giro propio, parte del cuerpo que se ve y centro.
POSES = {
    'maximo': dict(pack=4, motion_slot=18, frame=0, yaw=0.35, visible=0.56),
    'magno': dict(pack=2, motion_slot=1, frame=90, yaw=0, visible=0.56),
    'aquiles': dict(pack=2, motion_slot=1, frame=65, yaw=0, visible=0.58),
}


def main(usum_path, roza_path):
    usum, roza = models.Rom(usum_path), models.Rom(roza_path)
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='roza-vs-') as folder:
        rows = []
        for identifier, pose in POSES.items():
            source = {**models.trainer_source(identifier), **pose, 'yaw': pose['yaw'] + CAMERA}
            gltf, _ = models.roza_sources(models.Archive(roza, models.ROZA_GARC), models.Archive(usum, models.TRAINER_GARC), source)
            for material in gltf['materials']:
                material['extras']['gfSilhouetteOutline'] = OUTLINE
            models.write_json(os.path.join(folder, f'{identifier}.gltf'), gltf)
            rows.append(dict(id=identifier, kind='trainer', sides=['front'], status='ok', file=f'{identifier}.gltf', pending=False, source=source))
        manifest = os.path.join(folder, 'manifest.json')
        with open(manifest, 'w', encoding='utf-8') as handle:
            json.dump(dict(version=1, models=rows), handle)
        subprocess.run(['node', os.path.join(models.ROOT, 'scripts', 'render-arbol-models.mjs'), '--manifest', manifest, '--output', folder,
                        '--size', str(SIZE), '--pose-fija', '--force'], check=True)
        for identifier, pose in POSES.items():
            body = Image.open(os.path.join(folder, f'{identifier}-front', '0000.png')).convert('RGBA')
            body = body.crop(body.getbbox())
            scale = (HEIGHT - 6) / (body.height * pose['visible'])
            # Reducción con alfa premultiplicado: sin él, el borde coge un halo oscuro.
            body = body.convert('RGBa').resize((round(body.width * scale), round(body.height * scale)), Image.LANCZOS).convert('RGBA')
            art = Image.new('RGBA', (WIDTH, HEIGHT))
            art.paste(body, ((WIDTH - body.width) // 2, 6))
            art.save(os.path.join(OUT, f'{identifier}.png'), optimize=True)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
