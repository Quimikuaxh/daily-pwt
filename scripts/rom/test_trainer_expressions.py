"""Expression identity, UV defaults and ROM coverage, independent of WebGL."""
from copy import deepcopy
from pathlib import Path
import unittest

import gfanim
from audit_trainer_expressions import audit_trainer
from test_gfanim import ROM
from usum_models import Archive, Rom, TRAINER_GARC, TRAINERS, trainer_sources


class TrainerExpressionTest(unittest.TestCase):
    def test_motion_identifies_renamed_face_and_preserves_nonunit_defaults(self):
        def material(name, texture):
            # Unit order need not match hardware unit indices.
            return dict(name=name, pbrMetallicRoughness={'baseColorTexture': {'extensions': {}}}, extras={
                'textureUnits': [dict(unit=1, name='Chara_Rim_Black.tga'),
                                 dict(unit=0, name=texture, scale=[0.5, 0.25], rotation=0,
                                      translation=[0.1, 0.2])]})
        face = material('RenamedFace', 'tr0004_00_BodyB.tga')
        body = material('Body', 'tr0004_00_BodyA.tga')
        blasco = material('NoTrackMouth', 'tr0050_00_Eye.tga')
        effect = material('Effect', 'pm0824_00_Body.tga')
        animation = dict(material_tracks={'RenamedFace': [dict(unit=0, curves=[None] * 5)],
                                          'Effect': [dict(unit=0, curves=[None] * 5)]})
        gltf = {'materials': [face, body, blasco, effect]}
        gfanim.apply_material_motion(gltf, animation)
        self.assertTrue(face['extras']['gfExpressionSurface'])
        self.assertTrue(blasco['extras']['gfExpressionSurface'])
        self.assertNotIn('gfExpressionSurface', body['extras'])
        self.assertNotIn('gfExpressionSurface', effect['extras'])
        unit = face['extras']['textureUnits'][1]
        self.assertEqual(unit['scale'], [0.5, 0.25])
        self.assertEqual(unit['matrix'], [0.5, 0, -0.05, 0, 0.25, -0.05])
        self.assertEqual(face['pbrMetallicRoughness']['baseColorTexture']['extensions']['KHR_texture_transform'],
                         dict(scale=[0.5, 0.25], offset=[-0.05, -0.05], rotation=0))

    def test_frame_zero_curve_overrides_default_cell_without_changing_scale(self):
        unit = dict(unit=0, name='tr0004_00_BodyB.tga', scale=[1, 1], rotation=0, translation=[0, 0])
        gltf = {'materials': [dict(name='Face', extras={'textureUnits': [unit]}, pbrMetallicRoughness={})]}
        original = deepcopy(unit)
        gfanim.apply_material_motion(gltf, dict(material_tracks={
            'Face': [dict(unit=0, curves=[None, None, None, [(0, 0.5, 0)], None])]}))
        self.assertEqual(unit['scale'], original['scale'])
        self.assertEqual(unit['matrix'], [1, 0, -0.5, 0, 1, 0])


@unittest.skipUnless(Path(ROM).is_file(), 'ROM ausente; configura USUM_ROM')
class TrainerExpressionRomTest(unittest.TestCase):
    def test_all_trainer_expression_surfaces_keep_rom_uv_and_sampler(self):
        rom = Rom(ROM)
        try:
            archive = Archive(rom, TRAINER_GARC)
            self.assertEqual(len(TRAINERS), 19)
            for identifier in TRAINERS:
                with self.subTest(trainer=identifier):
                    pack, animation, _ = trainer_sources(archive, identifier)
                    rows = audit_trainer(pack, animation)
                    # Giovanni y Lylia llevan la boca en el mismo material que los ojos.
                    mouth = {'kukui': {'BodyB'}, 'giovanni': set(), 'lylia': set()}.get(identifier, {'Mouth'})
                    self.assertEqual({row['material'] for row in rows}, {'Eye'} | mouth)
                    for row in rows:
                        self.assertEqual(row['matrix'], [1, 0, 0, 0, 1, 0])
                        self.assertEqual(row['frameZeroScale'], row['materialScale'])
                        self.assertEqual(row['frameZeroTranslation'], row['materialTranslation'])
                        self.assertEqual(row['sampler'], dict(wrapS=10497, wrapT=10497, magFilter=9728, minFilter=9728))
                        self.assertEqual(row['uvSource'], 0)
                        self.assertEqual(row['materialTrack'], identifier != 'blasco')
        finally:
            rom.file.close()
