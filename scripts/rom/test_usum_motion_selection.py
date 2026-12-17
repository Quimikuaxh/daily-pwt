"""Selección semántica y contraste opcional con ROM/caché, sin navegador."""
import csv
import json
import os
from pathlib import Path
import unittest

from audit_usum_motions import pose_metrics
from model_catalog import load_catalog, pool_data
from usum_models import (OUT, Archive, POKEMON_GARC, Rom, TRAINERS,
                         plan_manifest, pokemon_sources, reusable_model)

ROM = os.environ.get('USUM_ROM', '/home/quimi/Escritorio/github/daily-pwt/scripts/.cache/arbol/rom/Pokemon Ultra Moon (Europe) (En,Ja,Fr,De,Es,It,Zh,Ko).3ds')


class MotionMetricsTest(unittest.TestCase):
    def test_rom_inventory_distinguishes_standing_from_other_loops(self):
        path = Path(__file__).resolve().parents[2] / 'data/arbol/model-motion-audit.csv'
        with path.open(encoding='utf-8') as handle:
            rows = list(csv.DictReader(handle))
        # El inventario fijado contiene solo los modelos originales; los nuevos siguen pendientes de auditoría.
        recorded = {r['id'] for r in rows}
        for identifier in set(TRAINERS) & recorded:
            slots = {int(r['slot']): r for r in rows if r['id'] == identifier}
            with self.subTest(trainer=identifier):
                self.assertEqual(slots[3]['loop'], 'True')
                self.assertEqual(slots[4]['loop'], 'True')
                self.assertEqual(slots[4]['frames'], '40')
                self.assertGreater(float(slots[4]['travelRms']), 0)
                self.assertNotEqual(slots[3]['sha256'], slots[4]['sha256'])
        # Menor recorrido/distancia al reposo no identifica el standing.
        guzman = {int(r['slot']): r for r in rows if r['id'] == 'guzman'}
        self.assertLess(float(guzman[3]['travelRms']), float(guzman[4]['travelRms']))
        self.assertLess(float(guzman[3]['restRms']), float(guzman[4]['restRms']))

    def test_static_pose_can_be_far_from_bind_pose(self):
        bones = [dict(name='root', parent=-1, flags=0, translation=[0, 0, 0],
                      rotation=[0, 0, 0], scale=[1, 1, 1]),
                 dict(name='tip', parent=0, flags=0, translation=[0, 1, 0],
                      rotation=[0, 0, 0], scale=[1, 1, 1])]
        curves = [None] * 9
        curves[6] = [(0, 1, 0)]
        animation = dict(frames=40, tracks={'root': dict(axis_angle=False, curves=curves)})
        metrics = pose_metrics(bones, animation)
        self.assertEqual(metrics['restRms'], 1)
        self.assertEqual(metrics['travelRms'], 0)

    @unittest.skipUnless((Path(OUT) / 'cintia.gltf').is_file(), 'Caché de modelos ausente')
    def test_cached_trainer_requires_standing_and_current_policy(self):
        rows = {r['id']: r for r in plan_manifest(pool_data(), load_catalog())['models']}
        for identifier in TRAINERS:
            path = Path(OUT) / (identifier + '.gltf')
            if not path.is_file():
                continue
            model = json.loads(path.read_text())
            # La caché anterior puede existir; debe rechazarse, no darse por migrada.
            if model['extras']['source']['motion_slot'] != 4:
                with self.subTest(trainer=identifier):
                    self.assertFalse(reusable_model(path, rows[identifier]['source']))


@unittest.skipUnless(Path(ROM).is_file(), 'ROM ausente; configura USUM_ROM')
class PokemonIdleRomTest(unittest.TestCase):
    def test_catalogued_idle_including_static_pose_and_independent_effect(self):
        rom = Rom(ROM)
        try:
            archive = Archive(rom, POKEMON_GARC)
            for species, form, frames in [(727, 0, 40), (445, 0, 60), (795, 0, 45), (555, 1, 1), (110, 0, 400)]:
                with self.subTest(species=species, form=form):
                    _, animation, source = pokemon_sources(archive, species, form)
                    self.assertEqual(source['motion_slot'], 0)
                    self.assertEqual(source['motion_entry'] - source['entry'], 4)
                    self.assertEqual(animation['frames'], frames)
                    self.assertTrue(animation['loop'])
                    if species == 555:
                        self.assertFalse(animation['tracks'])
                    if species == 110:
                        self.assertEqual(source['effect_motion_slot'], 25)
        finally:
            rom.file.close()
