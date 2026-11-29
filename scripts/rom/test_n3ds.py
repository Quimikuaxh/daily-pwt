"""Pruebas del lector de ROM de 3DS (`n3ds.py`) con datos sintéticos; las lanza `scripts/rom-n3ds.test.ts` desde vitest."""
import os
import struct
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import n3ds  # noqa: E402
import gfmodel  # noqa: E402


def make_sarc(files):
    names = b''
    name_offsets = []
    for name in files:
        name_offsets.append(len(names))
        encoded = name.encode() + b'\x00'
        names += encoded + b'\x00' * (-len(encoded) % 4)
    data = b''
    nodes = b''
    for (name, content), offset in zip(files.items(), name_offsets):
        start = len(data)
        data += content + b'\x00' * (-len(content) % 4)
        nodes += struct.pack('<IIII', 0, 0x01000000 | (offset // 4), start, start + len(content))
    sfat = b'SFAT' + struct.pack('<HHI', 12, len(files), 0x65) + nodes
    sfnt = b'SFNT' + struct.pack('<HH', 8, 0) + names
    data_offset = 0x14 + len(sfat) + len(sfnt)
    return b'SARC' + struct.pack('<HHII', 0x14, 0xFEFF, data_offset + len(data), data_offset) + b'\x00\x01\x00\x00' + sfat + sfnt + data


class N3dsTest(unittest.TestCase):
    def test_lz11_literal_and_backreference(self):
        # «ABAB» + copia de 4 bytes a distancia 2 → «ABABABAB».
        payload = bytes([0x11, 8, 0, 0, 0b00001000, ord('A'), ord('B'), ord('A'), ord('B'), 0x30, 0x01])
        self.assertEqual(n3ds.lz11(payload), b'ABABABAB')

    def test_maybe_lz_leaves_other_data(self):
        self.assertEqual(n3ds.maybe_lz(b'ALYT....'), b'ALYT....')

    def test_sarc_and_alyt(self):
        archive = make_sarc({'timg/a.bflim': b'uno', 'blyt/b.bflyt': b'dos!'})
        self.assertEqual(n3ds.sarc(archive), {'timg/a.bflim': b'uno', 'blyt/b.bflyt': b'dos!'})
        self.assertEqual(n3ds.alyt(b'ALYT' + b'\x00' * 12 + archive)['blyt/b.bflyt'], b'dos!')

    def test_rgba8_texture_is_read_in_tile_order(self):
        # Una tesela de 8x8 RGBA8 sin girar: el píxel 0 de la GPU es la esquina inferior izquierda de la textura.
        pixels = bytearray(n3ds._decode(bytes([255, 0, 0, 255]) + bytes(4 * 63), 'RGBA8', 8, 8))
        bottom_left = (7 * 8 + 0) * 4
        self.assertEqual(tuple(pixels[bottom_left:bottom_left + 4]), (255, 0, 0, 255))

    def test_rejects_data_that_is_not_a_bflim(self):
        with self.assertRaises(ValueError):
            n3ds.bflim(b'no es una textura' * 4)


class GfModelTest(unittest.TestCase):
    def test_pica_commands_with_consecutive_registers_and_padding(self):
        # 0x201 = 0xB (un atributo float x3); 0x202..0x205 consecutivos (3 parámetros extra + relleno).
        words = [0x0000000B, 0x000F0201, 0x80000000, 0x803F0202, 0x0, 0x0, 0x000C0000, 0x0]
        writes = gfmodel.pica(struct.pack(f'<{len(words)}I', *words))
        self.assertEqual(writes, [(0x201, 0xB), (0x202, 0x80000000), (0x203, 0), (0x204, 0), (0x205, 0x000C0000)])

    def test_vertex_attributes_follow_permutation_and_stride(self):
        # Posición (float x3) y color (ubyte x4), paso 16; el segundo atributo va al registro 3 del shader.
        regs = [(0x201, 0xDB), (0x202, 0x10000000), (0x205, 0x00100000), (0x2BB, 0x30), (0x2BC, 0)]
        attributes, stride = gfmodel.vertex_attributes(regs)
        self.assertEqual(stride, 16)
        self.assertEqual([(a['register'], a['kind'], a['components'], a['offset']) for a in attributes], [(0, 'f', 3, 0), (3, 'B', 4, 12)])

    def test_vertex_attributes_reject_a_wrong_stride(self):
        with self.assertRaises(ValueError):
            gfmodel.vertex_attributes([(0x201, 0xB), (0x202, 0), (0x205, 0x00200000)])


if __name__ == '__main__':
    unittest.main()
