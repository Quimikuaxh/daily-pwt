"""Offline audit of all trainer expression UVs; writes metadata, never ROM assets."""
import argparse
import base64
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image

import gfanim
import gfmodel
from usum_models import Archive, Rom, TRAINER_GARC, TRAINERS, trainer_sources


def audit_trainer(pack, animation):
    gltf = gfmodel.to_gltf(pack)
    initial = {m['name']: [dict(u) for u in m['extras']['textureUnits']]
               for m in gltf['materials']}
    gfanim.apply_material_motion(gltf, animation)
    blob = base64.b64decode(gltf['buffers'][0]['uri'].split(',')[1])
    rows = []
    for material in gltf['materials']:
        extras = material['extras']
        if not extras.get('gfExpressionSurface'):
            continue
        unit = next(u for u in extras['textureUnits'] if u['unit'] == 0)
        default = next(u for u in initial[material['name']] if u['unit'] == 0)
        uv = []
        for mesh in gltf['meshes']:
            for primitive in mesh['primitives']:
                if gltf['materials'][primitive['material']]['name'] != material['name']:
                    continue
                acc = gltf['accessors'][primitive['attributes']['TEXCOORD_0']]
                view = gltf['bufferViews'][acc['bufferView']]
                uv.append(np.frombuffer(blob, '<f4', acc['count'] * 2,
                                        view.get('byteOffset', 0) + acc.get('byteOffset', 0)).reshape(-1, 2))
        uv = np.concatenate(uv)
        image = gltf['images'][gltf['textures'][unit['texture']]['source']]
        atlas = Image.open(io.BytesIO(base64.b64decode(image['uri'].split(',')[1])))
        rows.append(dict(material=material['name'], texture=unit['name'], atlasSize=list(atlas.size),
                         uvBounds=[uv.min(0).tolist(), uv.max(0).tolist()],
                         wrappedUvBounds=[(uv % 1).min(0).tolist(), (uv % 1).max(0).tolist()],
                         materialScale=list(default['scale']), frameZeroScale=list(unit['scale']),
                         materialTranslation=list(default['translation']), frameZeroTranslation=list(unit['translation']),
                         matrix=unit['matrix'], sampler=gfmodel.texture_sampler(unit),
                         uvSource=extras['gfMaterial']['textureSources'][0],
                         materialTrack=material['name'] in animation.get('material_tracks', {}),
                         syntheticOutline=False))
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('rom')
    parser.add_argument('--out', default='scripts/.cache/arbol/trainer-expression-audit.json')
    args = parser.parse_args()
    rom = Rom(args.rom)
    try:
        archive = Archive(rom, TRAINER_GARC)
        result = {}
        for identifier in TRAINERS:
            pack, animation, source = trainer_sources(archive, identifier)
            result[identifier] = dict(source=source, surfaces=audit_trainer(pack, animation))
        destination = Path(args.out)
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n')
        print(f'{len(result)} entrenadores; informe: {destination}')
    finally:
        rom.file.close()


if __name__ == '__main__':
    main()
