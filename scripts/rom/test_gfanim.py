"""Pruebas sintéticas y contraste opcional con la ROM local (no se distribuyen assets)."""
import base64
import os
from pathlib import Path
import struct
import unittest

import numpy as np

import gfanim
import gfmodel
from n3ds import Rom
from usum_models import Archive, POKEMON_GARC, TRAINER_GARC, pokemon_entry, pokemon_sources, trainer_sources, parts

ROM = os.environ.get('USUM_ROM', '/home/quimi/Escritorio/github/daily-pwt/scripts/.cache/arbol/rom/Pokemon Ultra Moon (Europe) (En,Ja,Fr,De,Es,It,Zh,Ko).3ds')


def string(value):
    data = value.encode()
    return bytes([len(data)]) + data


def bone(name, parent='', translation=(0, 0, 0), rotation=(0, 0, 0)):
    return dict(name=name, parent_name=parent, parent=-1, flags=0, translation=translation, rotation=rotation, scale=(1, 1, 1))


def accessor(gltf, index):
    a = gltf['accessors'][index]
    view = gltf['bufferViews'][a['bufferView']]
    blob = base64.b64decode(gltf['buffers'][view['buffer']]['uri'].split(',')[1])
    components = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dtype = {5121: '<u1', 5123: '<u2', 5126: '<f4'}[a['componentType']]
    offset = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    result = np.frombuffer(blob, dtype, a['count'] * components, offset).reshape(a['count'], components)
    if result.nbytes + a.get('byteOffset', 0) > view['byteLength']:
        raise AssertionError('Accessor fuera del bufferView')
    return result


class GfAnimTest(unittest.TestCase):
    def test_gas_overlay_keeps_idle_and_effect_periods_and_only_adds_missing_bones(self):
        def track(end):
            return dict(axis_angle=True, curves=[[(0, 0, 0), (2, end, 0)]] + [None] * 8)
        idle = dict(frames=4, loop=True, tracks={'body': track(1)}, material_tracks={}, visibility={'body': [True] * 5})
        effect = dict(frames=6, loop=True, tracks={'body': track(99), 'gas': track(2)},
                      material_tracks={'mask': [dict(unit=0, curves=[None] * 3 + [[(0, 0, 0), (3, 1, 0)], None])]},
                      visibility={'mask': [False, True, True, False, False, False, False]})
        result = gfanim.dogars_effect_loop(idle, effect)
        self.assertEqual(result['frames'], 12)
        self.assertEqual(gfanim.sample(result['tracks']['body']['curves'][0], 2, 0), 1)
        self.assertEqual(gfanim.sample(result['tracks']['gas']['curves'][0], 2, 0), 2)
        self.assertEqual(result['visibility']['mask'][1], result['visibility']['mask'][7])
        self.assertEqual(result['animated_materials'], ['mask'])
        self.assertEqual(idle['frames'], 4)

    def test_skeleton_reads_names_parent_and_trs(self):
        b = bone('hijo', 'raiz', (2, 3, 4), (0, 0, 0.5))
        entries = [bone('raiz'), b]
        header = bytes(16) + bytes(32) + struct.pack('<16f', *np.eye(4).flatten()) + bytes(32)
        payload = header + struct.pack('<I', 2) + bytes(12)
        for item in entries:
            payload += string(item['name']) + string(item['parent_name']) + bytes([item['flags']])
            payload += struct.pack('<9f', *item['scale'], *item['rotation'], *item['translation'])
        model = struct.pack('<4I', 0x15122117, 1, 0, 0) + b'gfmodel\0' + struct.pack('<II', len(payload), 0) + payload
        parsed = gfanim.skeleton(model)
        self.assertEqual(parsed[1]['parent'], 0)
        self.assertEqual(parsed[1]['translation'], (2, 3, 4))
        self.assertEqual(parsed[1]['rotation'], (0, 0, 0.5))

    def test_quaternion_log_matches_euler_and_zero_is_identity(self):
        np.testing.assert_allclose(gfanim.quaternion((0, 0, np.pi / 2)), gfanim.quaternion((0, 0, np.pi / 4), True))
        self.assertEqual(gfanim.quaternion((0, 0, 0), True), [0, 0, 0, 1])

    def test_absent_log_rotation_preserves_bind_rotation(self):
        b = bone('raiz', rotation=(0.2, -0.5, 1))
        animation = {'tracks': {'raiz': {'curves': [None] * 9, 'axis_angle': True}}}
        result = gfanim.pose_at([b], animation, 0)['raiz'][1]
        np.testing.assert_allclose(result, gfanim.quaternion(b['rotation']))

    def test_hierarchy_and_inverse_bind(self):
        bones = [bone('raiz', translation=(2, 0, 0)), bone('hijo', 'raiz', (0, 3, 0))]
        bones[1]['parent'] = 0
        world = gfanim.world_matrices(bones)
        np.testing.assert_allclose(world[1][:3, 3], [2, 3, 0])
        np.testing.assert_allclose(world @ np.linalg.inv(world), np.tile(np.eye(4), (2, 1, 1)))
        bones[0]['parent'] = 1
        with self.assertRaisesRegex(ValueError, 'Ciclo'):
            gfanim.world_matrices(bones)

    def test_hermite_values_tangents_and_clamping(self):
        keys = [(0, 0, 1), (10, 10, 1)]
        self.assertEqual(gfanim.sample(keys, 5, 0), 5)
        self.assertEqual(gfanim.sample(keys, -5, 0), 0)
        self.assertEqual(gfanim.sample(keys, 15, 0), 10)
        self.assertEqual(gfanim.sample(None, 1, 7), 7)
        self.assertAlmostEqual(gfanim.sample([(0, 0, 0), (10, 1, 0)], 2.5, 0), 0.15625)

    def test_segment_scale_compensation_preserves_translation(self):
        bones = [bone('padre'), bone('hijo', 'padre', (2, 0, 0))]
        bones[0]['scale'] = (2, 3, 4)
        bones[1].update(parent=0, flags=1)
        world = gfanim.world_matrices(bones)
        np.testing.assert_allclose(world[1][:3, :3], np.eye(3))
        np.testing.assert_allclose(world[1][:3, 3], [4, 0, 0])

    def test_quantized_and_float_curves(self):
        prefix = struct.pack('<I', 2) + bytes([0, 10, 255, 255])
        packed = prefix + struct.pack('<4f4H', 10, -2, 2, -1, 0, 0, 65535, 65535)
        self.assertEqual(gfanim.curve(gfanim.Reader(packed), 4, 10), [(0, -2, -1), (10, 8, 1)])
        self.assertEqual(gfanim.curve(gfanim.Reader(prefix + struct.pack('<4f', 1, 0, 2, 0)), 5, 10), [(0, 1, 0), (10, 2, 0)])
        for code in (6, 7):
            with self.assertRaises(ValueError):
                gfanim.curve(gfanim.Reader(b''), code, 10)
        with self.assertRaises(ValueError):
            gfanim.curve(gfanim.Reader(struct.pack('<I', 2) + bytes([10, 0, 0, 0]) + bytes(32)), 4, 10)

    def test_motion_section_offsets_and_record_lengths(self):
        names = string('raiz') + bytes([255, 255, 255])
        skeleton = struct.pack('<II', 1, len(names)) + names
        skeleton += struct.pack('<II', 3 << 18, 4) + struct.pack('<f', 12)
        header = struct.pack('<II6I', 0x60000, 2, 0, 8, 32, 1, len(skeleton), 40)
        animation = gfanim.motion(header + struct.pack('<II', 10, 1) + skeleton)
        self.assertEqual(animation['frames'], 10)
        self.assertTrue(animation['loop'])
        self.assertEqual(animation['tracks']['raiz']['curves'][6], [(0, 12, 0)])
        with self.assertRaises(ValueError):
            gfanim.motion(b'\0' * 64)

    def test_fixed_attributes_decode_float24_and_permutation(self):
        writes = [(0x202, 3 << 16), (0x2bb, 0x78), (0x232, 0), (0x233, 0), (0x234, 0), (0x235, 0x46fe00),
                  (0x232, 1), (0x233, 0xbf0000bf), (0x234, 0xbf00), (0x235, 0)]
        self.assertEqual(gfanim.fixed_attributes(writes), {8: [255, 0, 0, 0], 7: [0, -1, -1, -1]})
        self.assertEqual(gfanim.float24(0x3f0000), 1)

    def test_vertex_skin_maps_palette_and_normalizes_weights(self):
        writes = [(0x201, 0xddb), (0x202, 2 << 28), (0x205, 20 << 16), (0x2bb, 0x870)]
        command = b''.join(struct.pack('<II', value, 0xf0000 | register) for register, value in writes)
        sub = {'vertices': 1, 'bones': [4, 2], 'enable': command,
               'vbuf': struct.pack('<3f8B', 1, 2, 3, 0, 1, 255, 255, 128, 126, 0, 0)}
        positions, joints, weights = gfanim.vertex_skin(sub, 5)
        np.testing.assert_array_equal(joints, [[4, 2, 0, 0]])
        self.assertAlmostEqual(weights.sum(), 1)
        np.testing.assert_allclose(positions, [[1, 2, 3]])
        sub['bones'] = [9, 2]
        with self.assertRaisesRegex(ValueError, 'esqueleto'):
            gfanim.vertex_skin(sub, 5)

    def test_container_and_species_mapping(self):
        table = struct.pack('<HBBHBB', 0, 1, 1, 1, 2, 3)
        self.assertEqual(pokemon_entry(table, 1), 1)
        self.assertEqual(pokemon_entry(table, 2, 1), 19)
        with self.assertRaises(ValueError):
            pokemon_entry(table, 1, 1)
        self.assertEqual(parts(b'PC' + struct.pack('<H3I', 2, 16, 19, 19) + b'abc', b'PC'), [b'abc', b''])
        with self.assertRaises(ValueError):
            parts(b'PC' + struct.pack('<H2I', 1, 16, 8), b'PC')


@unittest.skipUnless(Path(ROM).is_file(), 'ROM USUM local ausente; configura USUM_ROM para contrastar')
class GfAnimRomTest(unittest.TestCase):
    def test_spiritomb_keeps_a_visible_face_through_the_idle_loop(self):
        rom = Rom(ROM)
        try:
            pack, animation, _ = pokemon_sources(Archive(rom, POKEMON_GARC), 442)
            gltf, _ = gfanim.animated_gltf(pack, animation)
            faces = [node for node in gltf['nodes'] if 'mesh' in node and node['name'].startswith('pm0442_00_Eye')]
            self.assertEqual(len(faces), 3)
            tracks = [node['extras']['gfVisibility'] for node in faces]
            self.assertTrue(all(len(track) == animation['frames'] + 1 for track in tracks))
            self.assertTrue(all(sum(frame) == 1 for frame in zip(*tracks)))
            for node in faces:
                for primitive in gltf['meshes'][node['mesh']]['primitives']:
                    mat = gltf['materials'][primitive['material']]['extras']
                    self.assertEqual(mat['gfMaterial']['fragmentShader'], 'PDC_pm_rotom_BodyALW')
                    self.assertEqual(mat['gfState']['blendFactors'], [1, 0, 1, 0])
        finally:
            rom.file.close()

    def test_dogars_exports_secondary_gas_loop_and_uv_frames(self):
        rom = Rom(ROM)
        try:
            pack, animation, source = pokemon_sources(Archive(rom, POKEMON_GARC), 110)
            self.assertEqual(source['effect_motion_slot'], 25)
            self.assertEqual(animation['frames'], 400)
            self.assertIn('FeelerX', animation['tracks'])
            self.assertEqual(set(animation['visibility']['pm0110_00_FireGeomB1Skin']), {False, True})
            gltf, _ = gfanim.animated_gltf(pack, animation)
            mask = next(m for m in gltf['materials'] if m['name'] == 'FireGeomB1')
            frames = mask['extras']['textureUnits'][0]['gfUvAnimation']
            self.assertEqual(len(frames), 401)
            self.assertNotEqual(frames[0], frames[40])
            np.testing.assert_allclose(frames[0], frames[100])
            self.assertEqual(gltf['extras']['validation']['duration'], 400 / 30)
        finally:
            rom.file.close()

    def test_three_models_have_valid_skins_buffers_and_animations(self):
        rom = Rom(ROM)
        try:
            pokes = Archive(rom, POKEMON_GARC)
            trainers = Archive(rom, TRAINER_GARC)
            for identifier, loader, archive, expected in [(727, pokemon_sources, pokes, (116, 8148)),
                                                         (445, pokemon_sources, pokes, (41, 4449)),
                                                         ('cintia', trainer_sources, trainers, (77, 4072))]:
                with self.subTest(model=identifier):
                    pack, animation, source = loader(archive, identifier)
                    gltf, report = gfanim.animated_gltf(pack, animation)
                    self.assertEqual((report['bones'], report['vertices']), expected)
                    self.assertLess(report['weight_error'], 1e-6)
                    self.assertGreater(report['keys'], 0)
                    self.assertEqual(gltf['asset']['version'], '2.0')
                    for i in range(len(gltf['accessors'])):
                        self.assertTrue(np.isfinite(accessor(gltf, i)).all())
                    skin = gltf['skins'][0]
                    self.assertEqual(accessor(gltf, skin['inverseBindMatrices']).shape, (expected[0], 16))
                    for mesh in gltf['meshes']:
                        for prim in mesh['primitives']:
                            joints = accessor(gltf, prim['attributes']['JOINTS_0'])
                            weights = accessor(gltf, prim['attributes']['WEIGHTS_0'])
                            self.assertLess(int(joints.max()), expected[0])
                            np.testing.assert_allclose(weights.sum(axis=1), 1, atol=1e-6)
                    for anim in gltf['animations']:
                        self.assertTrue(anim['extras']['loop'])
                        for channel in anim['channels']:
                            sampler = anim['samplers'][channel['sampler']]
                            times = accessor(gltf, sampler['input'])[:, 0]
                            values = accessor(gltf, sampler['output'])
                            self.assertEqual(len(times), len(values))
                            self.assertTrue(np.all(np.diff(times) > 0))
                            if channel['target']['path'] == 'rotation':
                                np.testing.assert_allclose(np.linalg.norm(values, axis=1), 1, atol=1e-6)
                    # Comprueba el recorrido glTF de los nodos auxiliares, además del cálculo del lector.
                    transforms = [{k: node.get(k, default) for k, default in
                                   [('translation', [0, 0, 0]), ('rotation', [0, 0, 0, 1]), ('scale', [1, 1, 1])]}
                                  for node in gltf['nodes']]
                    for channel in gltf['animations'][0]['channels']:
                        sampler = gltf['animations'][0]['samplers'][channel['sampler']]
                        transforms[channel['target']['node']][channel['target']['path']] = accessor(gltf, sampler['output'])[0]
                    worlds = {}
                    def visit(index, parent):
                        trs = transforms[index]
                        worlds[index] = parent @ gfanim.matrix(trs['translation'], trs['rotation'], trs['scale'])
                        for child in gltf['nodes'][index].get('children', []):
                            visit(child, worlds[index])
                    for root in gltf['scenes'][0]['nodes']:
                        visit(root, np.eye(4))
                    model_address = next(ad for k, _, ad in gfmodel.pack_entries(pack) if k == 'model')
                    bones = gfanim.skeleton(pack[model_address:])
                    expected_worlds = gfanim.world_matrices(bones, gfanim.pose_at(bones, animation, 0))
                    np.testing.assert_allclose([worlds[joint] for joint in skin['joints']], expected_worlds, atol=5e-5)
        finally:
            rom.file.close()


if __name__ == '__main__':
    unittest.main()
