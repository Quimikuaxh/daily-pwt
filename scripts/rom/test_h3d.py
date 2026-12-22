"""Pruebas del lector de modelos de ROZA: sintéticas y, si están las dos ROM en la caché, de los tres entrenadores."""
import glob
import math
import os
import unittest

import numpy as np

import gfanim
import h3d
import usum_models as models

CACHE = os.path.join(models.ROOT, 'scripts', '.cache', 'arbol')
USUM, ROZA = (next(iter(glob.glob(os.path.join(CACHE, folder, '*.3ds'))), None) for folder in ('rom', 'rom-roza'))


class RotationTest(unittest.TestCase):
    def test_rotation_vector_stores_half_the_angle(self):
        half = math.pi / 6
        vector = h3d.rotation_vector([0, math.sin(half), 0, math.cos(half)])
        np.testing.assert_allclose(vector, [0, half, 0], atol=1e-9)
        self.assertEqual(h3d.rotation_vector([0, 0, 0, 1]), [0, 0, 0])

    def test_quaternion_product_adds_turns_on_one_axis(self):
        def turn(angle):
            return [0, 0, math.sin(angle / 2), math.cos(angle / 2)]
        np.testing.assert_allclose(h3d.quaternion_product(turn(0.4), turn(0.7)), turn(1.1), atol=1e-9)


@unittest.skipUnless(USUM and ROZA, 'Faltan las ROM de USUM o ROZA en la caché')
class RozaRomTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.archive = models.Archive(models.Rom(ROZA), models.ROZA_GARC)
        cls.usum = models.Archive(models.Rom(USUM), models.TRAINER_GARC)

    def test_trainers_have_a_closed_loop_with_feet_still(self):
        pack, breath, _ = models.trainer_sources(self.usum, models.ROZA_BREATH)
        from gfmodel import pack_entries
        breath_bones = gfanim.skeleton(pack[next(a for kind, _, a in pack_entries(pack) if kind == 'model'):])
        for identifier, row in models.ROZA_TRAINERS.items():
            with self.subTest(trainer=identifier):
                bones = h3d.read_model(self.archive.read(row['entry']))[0]
                names, slots = h3d.motion_pack(self.archive.read(row['entry'] + 2))
                presentation = h3d.motion(slots[models.ROZA_PRESENTATION_SLOT - 1], names)
                idle = h3d.standing(bones, presentation, row['frame'], row['yaw'], breath_bones, breath)
                self.assertTrue(idle['loop'])
                first, middle, last = (gfanim.pose_at(bones, idle, f) for f in (0, idle['frames'] // 2, idle['frames']))
                for name in first:
                    np.testing.assert_allclose(np.abs(np.dot(first[name][1], last[name][1])), 1, atol=1e-3, err_msg=name)
                    if name not in h3d.BREATHING:
                        np.testing.assert_allclose(first[name][1], middle[name][1], atol=1e-6, err_msg=name)

    def test_every_surface_gets_the_same_outline(self):
        for identifier in models.ROZA_TRAINERS:
            with self.subTest(trainer=identifier):
                gltf, _ = models.roza_sources(self.archive, self.usum, models.trainer_source(identifier))
                self.assertEqual({m['extras']['gfSilhouetteOutline'] for m in gltf['materials']}, {h3d.SILHOUETTE})


if __name__ == '__main__':
    unittest.main()
