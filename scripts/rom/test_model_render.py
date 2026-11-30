"""Regresiones sintéticas de materiales/UV y salida animada, sin assets de ROM."""
import json
from pathlib import Path
import struct
import tempfile
import unittest

from PIL import Image, features

import gfanim
import gfmodel
from pack_model_sprites import frame_delays, pack


class MaterialRenderTest(unittest.TestCase):
    def test_texture_unit_filters_are_decoded_after_wrap(self):
        section = bytearray(128)
        struct.pack_into('<I', section, 8, 112)
        section[0x14:0x16] = b'\x01M'
        section[0x20:0x26] = b'\x05a.tga'
        struct.pack_into('<BB5f4If', section, 0x26, 1, 0, 1, 2, 0, 0, 0, 2, 3, 0, 2, 0)
        name, units = gfmodel.material(section, 0)
        self.assertEqual(name, 'M')
        self.assertEqual(units[0]['wrap'], (2, 3))
        self.assertEqual((units[0]['magFilter'], units[0]['minFilter'], units[0]['minLod']), (0, 2, 0))
        self.assertEqual(gfmodel.texture_sampler(units[0]),
                         dict(wrapS=10497, wrapT=33648, magFilter=9728, minFilter=9728))

    def test_exported_base_level_has_explicit_filters_without_generated_mipmaps(self):
        unit = dict(wrap=(2, 2), magFilter=0)
        for minimum in range(6):
            with self.subTest(minimum=minimum):
                sampler = gfmodel.texture_sampler(dict(unit, minFilter=minimum))
                self.assertEqual(sampler['minFilter'], 9728 if minimum in (0, 2, 3) else 9729)
                self.assertEqual(sampler['magFilter'], 9728)
        self.assertEqual(gfmodel.texture_sampler(dict(unit, magFilter=1, minFilter=1))['magFilter'], 9729)
        with self.assertRaises(ValueError):
            gfmodel.texture_sampler(dict(unit, minFilter=6))

    def test_culling_is_independent_of_opacity_and_texture_alpha(self):
        registers = {0x100: 0xe40100, 0x101: 0x01010000, 0x104: 0x10}
        for mode in (0, 1, 2):
            with self.subTest(mode=mode):
                state = gfmodel.render_state({**registers, 0x40: mode})
                self.assertEqual(state['cullMode'], mode)
                self.assertEqual(state['alphaMode'], 'OPAQUE')
        self.assertIsNone(gfmodel.render_state(registers)['cullMode'])

    def test_opaque_is_decided_by_registers_not_texture_alpha(self):
        state = gfmodel.render_state({0x100: 0xe40100, 0x101: 0x01010000, 0x104: 0x10})
        self.assertEqual(state['alphaMode'], 'OPAQUE')
        self.assertIsNone(state['alphaCutoff'])

    def test_iris_blending_and_fire_cutoff(self):
        iris = gfmodel.render_state({0x100: 0xe40100, 0x101: 0x76760000, 0x104: 0x61})
        fire = gfmodel.render_state({0x100: 0xe40100, 0x101: 0x01010000, 0x104: 0x61})
        self.assertEqual(iris['alphaMode'], 'BLEND')
        self.assertEqual(iris['blendFactors'], [6, 7, 6, 7])
        self.assertEqual(fire['alphaMode'], 'MASK')
        self.assertEqual(fire['alphaCutoff'], 1 / 255)
        with self.assertRaises(ValueError):
            gfmodel.render_state({})
        self.assertEqual(gfmodel.render_state({0x100: 0x100, 0x101: 0x01010000, 0x104: 0x21})['alphaTest'], 0x21)

    def test_additive_blending_is_preserved(self):
        state = gfmodel.render_state({0x100: 0x100, 0x101: 0x16160000, 0x104: 0x61})
        self.assertEqual(state['alphaMode'], 'BLEND')
        self.assertEqual(state['blendFactors'], [6, 1, 6, 1])

    def test_material_command_header_after_texture_units(self):
        section = bytearray(0x100)
        section[:8] = b'material'
        section[0x20:0x26] = b'\x05a.tga'
        header = (0x26 + 42 + 15) & ~15
        commands = b''.join(struct.pack('<II', value, 0xf0000 | reg) for reg, value in
                            [(0x40, 2), (0x100, 0xe40100), (0x101, 0x01010000), (0x104, 0x10)])
        struct.pack_into('<I', section, 8, len(section) - 16)
        struct.pack_into('<I', section, header, len(commands))
        section[header + 32:header + 32 + len(commands)] = commands
        self.assertEqual(gfmodel.material_state(section, 0)['alphaMode'], 'OPAQUE')
        self.assertEqual(gfmodel.material_state(section, 0)['cullMode'], 2)
        struct.pack_into('<I', section, header, 0x1000)
        with self.assertRaises(ValueError):
            gfmodel.material_state(section, 0)

    def test_textureless_stencil_material_commands(self):
        section = bytearray(0x100)
        section[:8] = b'material'
        header = 0x40
        commands = b''.join(struct.pack('<II', value, 0xf0000 | reg) for reg, value in
                            [(0x100, 0xe40100), (0x101, 0x01010000), (0x104, 0x10)])
        struct.pack_into('<I', section, 8, len(section) - 16)
        struct.pack_into('<I', section, header, len(commands))
        section[header + 32:header + 32 + len(commands)] = commands
        self.assertEqual(gfmodel.material_state(section, 0)['alphaMode'], 'OPAQUE')

    def test_shader_identity_and_palette_are_not_texture_names(self):
        section = bytearray(256)
        struct.pack_into('<I', section, 8, 240)
        pos = 16
        for name in ('LFireStenA', 'FireSten_lizardonGRE', 'Poke', 'FireSten_lizardonGRE'):
            raw = name.encode()
            section[pos:pos + 5 + len(raw)] = bytes(4) + bytes([len(raw)]) + raw
            pos += 5 + len(raw)
        section[pos + 36:pos + 40] = bytes([22, 229, 133, 95])
        result = gfmodel.material_metadata(section, 0)
        self.assertEqual(result['fragmentShader'], 'FireSten_lizardonGRE')
        self.assertEqual(result['constantColors'][3], [22, 229, 133, 95])

    def test_visibility_and_static_idle_without_skeleton(self):
        name = b'\x05Shell'
        visibility = struct.pack('<2I', 1, len(name) + 2) + name + bytes(2) + bytes([0b101, 255, 255, 255])
        sections = [(0, struct.pack('<2I', 2, 0x10001)), (6, visibility)]
        offset = 8 + 12 * len(sections)
        table, payload = [], b''
        for kind, data in sections:
            table.append(struct.pack('<3I', kind, len(data), offset))
            offset += len(data)
            payload += data
        result = gfanim.motion(struct.pack('<2I', 0x60000, 2) + b''.join(table) + payload)
        self.assertEqual(result['tracks'], {})
        self.assertEqual(result['visibility']['Shell'], [True, False, True])
        broken = bytearray(struct.pack('<2I', 0x60000, 2) + b''.join(table) + payload)
        struct.pack_into('<I', broken, 8 + 24 + 4, 1)  # Sin marca de pose estática.
        with self.assertRaises(ValueError):
            gfanim.motion(broken)

    def test_material_uv_motion_decodes_first_neutral_frame(self):
        name = b'\x04REye'
        bits = sum(3 << (3 * i) for i in range(5))
        uv = (struct.pack('<3I', 1, len(name), 1) + name +
              struct.pack('<3I5f', 0, bits, 20, 2, 1, 0, 1, 0))
        sections = [(0, struct.pack('<2I', 40, 1)), (1, struct.pack('<2I', 0, 0)), (3, uv)]
        offset = 8 + 12 * len(sections)
        table, payload = [], b''
        for kind, data in sections:
            table.append(struct.pack('<3I', kind, len(data), offset))
            offset += len(data)
            payload += data
        motion = gfanim.motion(struct.pack('<2I', 0x60000, 3) + b''.join(table) + payload)
        track = motion['material_tracks']['REye'][0]
        values = [gfanim.sample(c, 0, -99) for c in track['curves']]
        self.assertEqual(values, [2, 1, 0, 1, 0])
        self.assertEqual(gfmodel.uv_transform(dict(scale=values[:2], rotation=values[2], translation=values[3:])),
                         [2, 0, -2, 0, 1, 0])


class SpritePackTest(unittest.TestCase):
    def test_delays_do_not_accumulate_rounding_error(self):
        times = [i / 30 for i in range(40)]
        delays = frame_delays(times, 40 / 30)
        self.assertEqual(sum(delays), 1333)
        self.assertEqual(set(delays), {33, 34})

    def test_refuses_clipped_animation_even_if_first_frame_fits(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            folder = root / 'test-front'
            folder.mkdir()
            for i, x in enumerate((8, 0)):
                frame = Image.new('RGBA', (16, 16))
                frame.putpixel((x, 8), (255, 0, 0, 255))
                frame.save(folder / f'{i}.png')
            (folder / 'frames.json').write_text(json.dumps(dict(frames=['0.png', '1.png'], times=[0, 0.1], duration=0.2,
                                                               framing=dict(spriteScale=0.5))))
            with self.assertRaisesRegex(ValueError, 'fotograma 1 toca el borde'):
                pack(root, ['test-front'])
            self.assertFalse((root / 'test-front.webp').exists())

    @unittest.skipUnless(features.check('webp_anim'), 'Pillow sin WebP animado')
    def test_webp_keeps_transparency_motion_loop_and_contact_sheet(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            folder = root / 'test-front'
            folder.mkdir()
            for i in range(2):
                frame = Image.new('RGBA', (16, 16))
                frame.putpixel((5 + i, 5), (255, 0, 0, 255))
                frame.save(folder / f'{i}.png')
            (folder / 'frames.json').write_text(json.dumps(dict(name='test-front', frames=['0.png', '1.png'],
                                                               times=[0, 0.1], duration=0.2,
                                                               spriteScale=0.5, framing=dict(worldUnitsPerPixel=1.5625))))
            pack(root, ['test-front'])
            with Image.open(root / 'test-front.webp') as result:
                self.assertEqual(result.n_frames, 2)
                self.assertEqual(result.info['loop'], 0)
                self.assertEqual(result.convert('RGBA').getpixel((0, 0))[3], 0)
                result.seek(1)
                self.assertEqual(result.convert('RGBA').getpixel((6, 5)), (255, 0, 0, 255))
            with Image.open(root / 'hoja.png') as sheet:
                self.assertEqual(sheet.size, (64, 44))
            report = json.loads((root / 'sprites.json').read_text())
            self.assertGreater(report[0]['webpBytes'], 0)
            self.assertEqual(report[0]['spriteScale'], 0.5)
            self.assertEqual(report[0]['framing']['worldUnitsPerPixel'], 1.5625)


if __name__ == '__main__':
    unittest.main()


class DespeckleTest(unittest.TestCase):
    def test_quita_puntos_sueltos_y_conserva_bordes(self):
        from PIL import Image
        from pack_model_sprites import despeckle
        frame = Image.new('RGBA', (20, 20), (0, 0, 0, 0))
        frame.putpixel((2, 2), (255, 50, 26, 128))          # punto suelto: se quita
        for x in range(10, 15):
            frame.putpixel((x, 10), (255, 50, 26, 255))      # llama maciza
        frame.putpixel((15, 10), (255, 50, 26, 100))         # borde suavizado pegado: se queda
        out = despeckle(frame)
        self.assertEqual(out.getpixel((2, 2))[3], 0)
        self.assertEqual(out.getpixel((15, 10))[3], 100)
        self.assertEqual(out.getpixel((12, 10))[3], 255)
