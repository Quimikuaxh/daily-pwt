"""Contrato del catálogo y del lote, sin ROM; integración optativa por USUM_ROM."""
import json
import os
import struct
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from model_catalog import choose_variant, load_catalog, pool_data
from usum_models import plan_manifest, reusable_model, extract_pool, TRAINERS, trainer_idle, trainer_sources


class CatalogTest(unittest.TestCase):
    def test_pool_coverage_and_sides(self):
        pool = pool_data()
        catalog = load_catalog()
        manifest = plan_manifest(pool, catalog)
        rows = {r['id']: r for r in manifest['models']}
        self.assertEqual(len(rows), len(manifest['models']))
        for requirement in pool['requirements']:
            self.assertIsNotNone(rows[requirement['id']]['source'], requirement['id'])
            self.assertEqual(rows[requirement['id']]['sides'], requirement['sides'])
        self.assertEqual(set(pool['trainers']), set(TRAINERS))
        self.assertEqual(len(pool['trainers']), 14)
        self.assertEqual(rows['charizardmegax']['sides'], ['front', 'back'])
        self.assertEqual(rows['meowsticf']['source']['variant'], 1)
        self.assertEqual(rows['raichualola']['source']['variant'], 2)
        self.assertEqual(rows['minior']['source']['variant'], 7)
        self.assertEqual(rows['miniormeteor']['source']['variant'], 0)

    def test_trainer_identity(self):
        # Comprueba la consistencia de las referencias, no la identidad visual.
        # La asignación de Sina está rechazada en data/arbol/model-validation.json.
        expected = {'guzman': (13, 'tr0013_00'), 'kiawe': (20, 'tr0020_00'),
                    'kukui': (5, 'tr0004_00'), 'lulu': (22, 'tr0022_00'),
                    'francine': (15, 'tr0015_00'), 'sina': (73, 'tr0105_00')}
        for name, identity in expected.items():
            self.assertEqual(TRAINERS[name], identity)

    def test_missing_resources_keep_explicit_form_specific_gifs(self):
        from usum_models import GIF_FALLBACKS
        rows = {r['id']: r for r in plan_manifest(pool_data(), load_catalog())['models']}
        self.assertEqual(set(GIF_FALLBACKS), {'gourgeistsmall', 'gourgeistlarge', 'wormadamsandy', 'wormadamtrash'})
        for identifier in GIF_FALLBACKS:
            row = rows[identifier]
            self.assertEqual(row['fallback'], 'gif')
            self.assertFalse(row['pending'])
            self.assertIsNone(row['file'])
        self.assertIn('texturas presentes', rows['wormadamsandy']['reason'])
        self.assertNotIn('fallback', rows['gourgeist'])
        self.assertNotIn('fallback', rows['wormadam'])

    def test_fallback_never_loads_or_reuses_a_model(self):
        source = dict(id='gourgeistsmall', species=711, variant=1, entry=9136, status='dudoso', reason='fixture')
        pool = dict(requirements=[dict(id='gourgeistsmall', kind='pokemon', sides=['front', 'back'])], trainers=[])
        with tempfile.TemporaryDirectory() as tmp, patch('usum_models.Rom'), patch('usum_models.Archive') as archive, \
                patch('usum_models.reusable_model', return_value=True) as reusable:
            result = extract_pool('unused', tmp, pool=pool, catalog=dict(pokemon=[source]))
            row = result['models'][0]
            self.assertEqual(row['fallback'], 'gif')
            self.assertIsNone(row['file'])
            self.assertEqual(json.loads((Path(tmp) / 'manifest.json').read_text())['models'][0], row)
            archive.assert_not_called()
            reusable.assert_not_called()

    def test_idle_uses_present_skeletal_loops_in_pack_order(self):
        # Offsets relativos a +4, con huecos y un bucle secundario posterior.
        for slot, frames in ((0, 40), (1, 40), (3, 40), (4, 120)):
            count = 6
            offsets = [0] * count
            offsets[slot], offsets[5] = 4 * count, 4 * count + 1
            pack = struct.pack('<I6I', count, *offsets) + b'AB'
            idle = dict(loop=True, frames=frames, tracks={'root': {}})
            with patch('usum_models.motion', side_effect=[idle, dict(idle, frames=80)]):
                chosen, animation = trainer_idle(pack)
            self.assertEqual(chosen, slot)
            self.assertEqual(animation['frames'], frames)
        pack = struct.pack('<I3I', 3, 12, 13, 14) + b'ABC'
        with patch('usum_models.motion', side_effect=[
                dict(loop=False, frames=40, tracks={'root': {}}),
                dict(loop=True, frames=40, tracks={}),
                dict(loop=True, frames=40, tracks={'root': {}})]):
            self.assertEqual(trainer_idle(pack)[0], 2)
        with patch('usum_models.motion', return_value=dict(loop=False, frames=40, tracks={'root': {}})):
            with self.assertRaisesRegex(ValueError, 'sin bucle esquelético'):
                trainer_idle(pack)
        for broken in (b'', struct.pack('<I', 6), struct.pack('<2I', 1, 1), struct.pack('<2I', 1, 999)):
            with self.assertRaises(ValueError):
                trainer_idle(broken)

    def test_every_catalog_entry_is_bounded_and_has_evidence(self):
        catalog = load_catalog()
        seen = set()
        self.assertEqual(catalog['unresolved'], [r['id'] for r in catalog['pokemon'] if r['status'] == 'dudoso'])
        for row in catalog['pokemon']:
            self.assertNotIn(row['id'], seen)
            seen.add(row['id'])
            self.assertIn(row['status'], ('ok', 'dudoso'))
            self.assertTrue(row['reason'])
            if row['variant'] is not None:
                self.assertLess(row['variant'], row['variantCount'])
                self.assertEqual((row['entry'] - 1) % 9, 0)
                self.assertEqual(row['garc'], 'a/0/9/4')
            if row['status'] == 'ok':
                self.assertTrue(row['tags'])

    def test_sex_variants_do_not_shift_mega_or_alola(self):
        variants = [dict(variant=i, tags=[tag]) for i, tag in enumerate(
            ['pm0026_00', 'pm0026_00', 'pm0026_61'])]
        species = dict(num=26, forme='Alola')
        self.assertEqual(choose_variant(species, variants)[0], 2)
        self.assertIsNone(choose_variant(species, variants[:2])[0])

    def test_unmapped_species_remains_in_manifest(self):
        pool = dict(requirements=[dict(id='missing', kind='pokemon', sides=['back'])], trainers=[])
        row = plan_manifest(pool, dict(pokemon=[]))['models'][0]
        self.assertEqual(row['status'], 'fallo')
        self.assertIsNone(row['file'])

    def test_resume_rejects_truncation_and_wrong_form(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'model.gltf'
            source = dict(entry=37, variant=2)
            model = dict(asset=dict(version='2.0'), skins=[{}], animations=[dict(channels=[{}])],
                         extras=dict(catalogSource=source),
                         materials=[dict(extras=dict(gfMaterial=dict(tev=dict(version=1))))],
                         buffers=[dict(uri='data:application/octet-stream;base64,AA==', byteLength=1)])
            path.write_text(json.dumps(model))
            self.assertTrue(reusable_model(path, source))
            del model['materials'][0]['extras']['gfMaterial']['tev']
            path.write_text(json.dumps(model))
            self.assertFalse(reusable_model(path, source))
            model['materials'][0]['extras']['gfMaterial']['tev'] = dict(version=1)
            path.write_text(json.dumps(model))
            self.assertFalse(reusable_model(path, dict(entry=19, variant=0)))
            model['buffers'][0]['byteLength'] = 2
            path.write_text(json.dumps(model))
            self.assertFalse(reusable_model(path, source))
            model['buffers'][0]['uri'] = None
            path.write_text(json.dumps(model))
            self.assertFalse(reusable_model(path, source))
            path.write_text('{')
            self.assertFalse(reusable_model(path, source))

    def test_only_preserves_unselected_manifest_and_validates_ids(self):
        source = dict(id='sample', species=1, variant=0, entry=1, garc='a/0/9/4', status='ok', reason='fixture')
        pool = dict(requirements=[dict(id='sample', kind='pokemon', sides=['front'])], trainers=[])
        with tempfile.TemporaryDirectory() as tmp, patch('usum_models.Rom') as rom:
            with self.assertRaisesRegex(ValueError, 'Ids fuera del pool'):
                extract_pool('unused', tmp, pool=pool, catalog=dict(pokemon=[source]), only='typo')
            rom.assert_not_called()
        sources = [source, dict(source, id='kept')]
        pool['requirements'].append(dict(id='kept', kind='pokemon', sides=['back']))
        gltf = dict(extras={})
        with tempfile.TemporaryDirectory() as tmp, patch('usum_models.Rom'), patch('usum_models.Archive'), \
                patch('usum_models.pokemon_entry', return_value=1), \
                patch('usum_models.pokemon_sources', return_value=(b'', {}, {})) as loader, \
                patch('usum_models.animated_gltf', return_value=(gltf, {})):
            original = plan_manifest(pool, dict(pokemon=sources))
            original['models'][1].update(status='ok', pending=False, file='kept.gltf', validation=dict(sentinel=True))
            (Path(tmp) / 'manifest.json').write_text(json.dumps(original))
            result = extract_pool('unused', tmp, force=True, pool=pool, catalog=dict(pokemon=sources), only='sample')
            self.assertEqual(loader.call_count, 1)
            self.assertEqual(result['models'][1], original['models'][1])

    def test_batch_continues_after_failure_and_resumes(self):
        source = dict(id='sample', species=1, variant=0, entry=1, garc='a/0/9/4', status='ok', reason='fixture')
        pool = dict(requirements=[dict(id='sample', kind='pokemon', sides=['front']),
                                  dict(id='missing', kind='pokemon', sides=['back'])], trainers=[])
        gltf = dict(asset=dict(version='2.0'), skins=[{}], animations=[dict(channels=[{}])], extras={},
                    materials=[dict(extras=dict(gfMaterial=dict(tev=dict(version=1))))],
                    buffers=[dict(uri='data:application/octet-stream;base64,AA==', byteLength=1)])
        with tempfile.TemporaryDirectory() as tmp, patch('usum_models.Rom') as rom, \
                patch('usum_models.Archive'), patch('usum_models.pokemon_entry', return_value=1), \
                patch('usum_models.pokemon_sources', return_value=(b'', {}, {})) as loader, \
                patch('usum_models.animated_gltf', return_value=(gltf, {})):
            result = extract_pool('unused', tmp, pool=pool, catalog=dict(pokemon=[source]))
            self.assertEqual(result['summary']['ok'], 1)
            self.assertEqual(result['summary']['fallo'], 1)
            self.assertEqual(json.loads((Path(tmp) / 'manifest.json').read_text()), result)
            result = extract_pool('unused', tmp, pool=pool, catalog=dict(pokemon=[source]))
            self.assertEqual(result['summary']['skipped'], 1)
            self.assertEqual(loader.call_count, 1)
            extract_pool('unused', tmp, force=True, pool=pool, catalog=dict(pokemon=[source]))
            self.assertEqual(loader.call_count, 2)
            self.assertEqual(rom.return_value.file.close.call_count, 3)


@unittest.skipUnless(Path(os.environ.get('USUM_ROM', 'missing.3ds')).is_file(), 'USUM_ROM no disponible')
class CatalogRomTest(unittest.TestCase):
    def test_all_fourteen_trainer_requirements_and_variable_idle_slots(self):
        from usum_models import Rom, Archive, TRAINER_GARC, parts
        rom = Rom(os.environ['USUM_ROM'])
        try:
            archive = Archive(rom, TRAINER_GARC)
            for name, (entry, _) in TRAINERS.items():
                with self.subTest(trainer=name):
                    if entry is None:
                        with self.assertRaisesRegex(ValueError, 'sin identidad verificable'):
                            trainer_sources(archive, name)
                        continue
                    _, animation, source = trainer_sources(archive, name)
                    self.assertEqual(source['motion_slot'], 3)
                    self.assertEqual(animation['frames'], 40)
                    self.assertTrue(animation['loop'])
                    self.assertTrue(animation['tracks'])
            for entry, expected in ((3, 4), (6, 4), (7, 4), (32, 4), (29, 1), (8, 0)):
                with self.subTest(entry=entry):
                    self.assertEqual(trainer_idle(parts(archive.read(entry), b'CM')[1])[0], expected)
        finally:
            rom.file.close()

    def test_regional_and_mega_table(self):
        from usum_models import Rom, Archive, POKEMON_GARC, pokemon_entry
        rom = Rom(os.environ['USUM_ROM'])
        try:
            archive = Archive(rom, POKEMON_GARC)
            table = archive.read(0)
            rows = {r['id']: r for r in load_catalog()['pokemon']}
            for identifier in ('raichualola', 'garchompmega', 'charizardmegay', 'meowsticf'):
                row = rows[identifier]
                self.assertEqual(pokemon_entry(table, row['species'], row['variant']), row['entry'])
        finally:
            rom.file.close()
