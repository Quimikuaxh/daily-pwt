"""Read-only ROM evidence for glasses; does not assert WebGL visual fidelity."""
import io
import base64
from pathlib import Path
import unittest

import numpy as np
from PIL import Image

import gfmodel
from test_gfanim import accessor, ROM
from usum_models import Archive, Rom, TRAINER_GARC, trainer_sources


@unittest.skipUnless(Path(ROM).is_file(), 'ROM ausente; configura USUM_ROM')
class TrainerGlassesRomTest(unittest.TestCase):
    def test_kukui_lenses_sample_amber_rgba_without_missing_textures(self):
        rom = Rom(ROM)
        try:
            pack, _, _ = trainer_sources(Archive(rom, TRAINER_GARC), 'kukui')
            gltf = gfmodel.to_gltf(pack)
            raw_images = dict(gfmodel.texture(pack, addr)
                              for kind, _, addr in gfmodel.pack_entries(pack)
                              if kind == 'texture')
            lenses = set()
            for mesh in gltf['meshes']:
                for primitive in mesh['primitives']:
                    material = gltf['materials'][primitive['material']]
                    if material['name'] not in ('BodyD', 'BodyE'):
                        continue
                    lenses.add(material['name'])
                    extras = material['extras']
                    state, gf = extras['gfState'], extras['gfMaterial']
                    self.assertEqual(state['blendFactors'], [6, 7, 6, 7])
                    self.assertEqual(state['alphaTest'], 97)
                    self.assertEqual(state['logicOperation'], 6)
                    self.assertFalse(state['depthColorMask'] & 0x1000)
                    self.assertEqual(state['bufferAccess']['0x115'], 0)
                    unit = extras['textureUnits'][0]
                    self.assertEqual(unit['matrix'], [1, 0, 0, 0, 1, 0])
                    self.assertEqual(gf['textureSources'][0], 0)
                    image = gltf['images'][gltf['textures'][unit['texture']]['source']]
                    decoded = Image.open(io.BytesIO(base64.b64decode(image['uri'].split(',')[1])))
                    self.assertEqual(decoded.tobytes(), raw_images[unit['name']].tobytes())
                    uv = accessor(gltf, primitive['attributes']['TEXCOORD_0'])
                    pixels = [decoded.getpixel((int(float(u % 1) * decoded.width),
                                                int(float(v % 1) * decoded.height))) for u, v in uv]
                    self.assertEqual({p[:3] for p in pixels}, {(84, 59, 39), (102, 75, 51)})
                    self.assertGreaterEqual(min(p[3] for p in pixels), 127)
                    self.assertLessEqual(max(p[3] for p in pixels), 130)
                    # The same atlas contains the green frame: it is not absent
                    # from the extraction or supplied by a missing extra texture.
                    atlas = np.asarray(decoded)
                    self.assertTrue(np.any((atlas[:, :, 1] > 100) &
                                           (atlas[:, :, 0] < 40) & (atlas[:, :, 2] < 90)))
                    green_lut = next(l['table'] for l in gf['luts'] if l['hash'] == gf['lutHashes'][1])
                    self.assertLess(max(green_lut), 0.047)
                    self.assertEqual(gf['tev']['stages'][2]['colorSources'], [2, 15, 15])
                    self.assertEqual(gf['tev']['stages'][2]['colorOperands'], [8, 0, 0])
            self.assertEqual(lenses, {'BodyD', 'BodyE'})
        finally:
            rom.file.close()

    def test_other_glasses_trainers_do_not_share_kukui_blend_surfaces(self):
        rom = Rom(ROM)
        try:
            archive = Archive(rom, TRAINER_GARC)
            for identifier in ('guzman', 'acromo', 'dexio'):
                with self.subTest(trainer=identifier):
                    pack, _, _ = trainer_sources(archive, identifier)
                    gltf = gfmodel.to_gltf(pack)
                    for material in gltf['materials']:
                        extras = material['extras']
                        self.assertNotEqual(extras['gfState']['alphaMode'], 'BLEND')
                        self.assertNotEqual(extras['gfMaterial']['fragmentShader'], 'CDC_ba_Body_TraGRE')
                        self.assertTrue(all(u['texture'] is not None for u in extras['textureUnits']))
        finally:
            rom.file.close()
