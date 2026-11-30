"""Synthetic TEV reader regressions and optional read-only ROM contract."""
import os
from pathlib import Path
import struct
import unittest

import gftev

ROM = os.environ.get('USUM_ROM', '/home/quimi/Escritorio/github/daily-pwt/scripts/.cache/arbol/rom/Pokemon Ultra Moon (Europe) (En,Ja,Fr,De,Es,It,Zh,Ko).3ds')


def register_fixture():
    regs = {0xe0: 0x2100, 0xfd: 0x44332211}
    for base in gftev.STAGE_BASES:
        regs.update({base: 0x05320ed3, base+1: 0x006420c8, base+2: 0x00040001,
                     base+3: 0xddccbbaa, base+4: 0x10002})
    return regs


class TevReaderTest(unittest.TestCase):
    def test_stages_operands_scales_and_split_register_ranges(self):
        tev = gftev.stages(register_fixture())
        self.assertEqual(tev['bufferColor'], [17,34,51,68])
        self.assertEqual(len(tev['stages']), 6)
        s = tev['stages'][4]
        self.assertEqual(s['colorSources'], [3,13,14])
        self.assertEqual(s['alphaSources'], [2,3,5])
        self.assertEqual(s['colorOperands'], [8,12,0])
        self.assertEqual(s['alphaOperands'], [2,4,6])
        self.assertEqual((s['colorOperation'],s['alphaOperation']), (1,4))
        self.assertEqual((s['colorScale'],s['alphaScale']), (4,2))
        self.assertEqual(s['constant'], [170,187,204,221])
        self.assertTrue(tev['stages'][1]['updateColorBuffer'])
        self.assertTrue(tev['stages'][2]['updateAlphaBuffer'])
        self.assertFalse(tev['stages'][0]['updateColorBuffer'])

    def test_uv_selection_uses_reversed_float32_uniform(self):
        writes = [(0x2c0,0x80000000), (0x2c1,0), (0x2c2,0x40000000),
                  (0x2c3,0x3f800000), (0x2c4,0)]
        self.assertEqual(gftev.texture_sources(writes), [0,1,2,0])
        writes[2] = (0x2c2, 0x40800000)
        self.assertEqual(gftev.texture_sources(writes), [0,1,4,0])

    def test_byte_masks_and_consecutive_writes(self):
        data = struct.pack('<8I', 0xaabbccdd, 0xf00c0, 0x11223344, 0x200c0,
                           5, 0x801f00c1, 6, 0)
        regs, writes = gftev.commands(data)
        self.assertEqual(regs[0xc0], 0xaabb33dd)
        self.assertEqual(writes[-2:], [(0xc1,5),(0xc2,6)])
        with self.assertRaises(ValueError):
            gftev.commands(data[:-8])
        with self.assertRaises(ValueError):
            gftev.stages({})

    def test_shader_section_bounds_and_palette_assignment(self):
        commands = b''.join(struct.pack('<II', v, 0xf0000 | r) for r,v in register_fixture().items())
        data = bytearray(0xc0 + len(commands))
        data[0x10:0x16] = b'shader'
        struct.pack_into('<I', data, 0x18, len(data)-0x20)
        data[0x20:0x24] = b'Test'
        struct.pack_into('<I', data, 0x70, len(commands))
        data[0xc0:] = commands
        shader = gftev.shader(data)
        meta = dict(constantAssignments=[5,4,3,2,1,0], constantColors=[[i]*4 for i in range(6)])
        self.assertEqual(gftev.material_tev(shader,meta)['stages'][0]['constant'], [5]*4)
        struct.pack_into('<I', data, 0x70, len(commands)+8)
        with self.assertRaises(ValueError):
            gftev.shader(data)


@unittest.skipUnless(Path(ROM).is_file(), 'USUM_ROM no disponible')
class RomTevTest(unittest.TestCase):
    def test_cell_program_uses_vertex_blue_alpha_and_secondary_green_as_controls(self):
        from n3ds import Rom
        from usum_models import Archive, POKEMON_GARC, pokemon_sources
        from gfmodel import to_gltf
        from test_gfanim import accessor
        rom = Rom(ROM)
        try:
            pack, _, _ = pokemon_sources(Archive(rom, POKEMON_GARC), 579)
            gltf = to_gltf(pack)
            cells = {m['name']: m['extras'] for m in gltf['materials']
                     if m['extras']['gfMaterial']['fragmentShader'] == 'PDC_pm_uniran_CellGRE'}
            self.assertEqual(len(cells), 2)
            for name, mat in cells.items():
                with self.subTest(material=name):
                    self.assertEqual(mat['gfMaterial']['vertexShader'], 'Poke')
                    self.assertEqual(mat['gfState']['blendFactors'], [6, 7, 6, 7])
                    self.assertFalse(mat['gfState']['depthColorMask'] & 0x1000)
                    stages = mat['gfMaterial']['tev']['stages']
                    self.assertEqual(stages[2]['alphaSources'][:2], [0, 0])
                    self.assertEqual(stages[2]['alphaOperands'][:2], [6, 0])
                    self.assertEqual(stages[2]['alphaOperation'], 2)
                    self.assertEqual((stages[2]['colorSources'][0], stages[2]['colorOperands'][0]), (2, 8))
                    self.assertEqual((stages[4]['alphaSources'][1], stages[4]['alphaOperands'][1]), (2, 4))
                    # Both layer geometries have white RGB; their alpha strengths
                    # differ and must survive export, rather than being copied.
                    index = next(i for i, m in enumerate(gltf['materials']) if m['name'] == name)
                    for mesh in gltf['meshes']:
                        for primitive in mesh['primitives']:
                            if primitive['material'] == index:
                                values = accessor(gltf, primitive['attributes']['COLOR_0'])
                                self.assertTrue((values[:, :3] == 1).all())
                                strength = 0.5 if name.endswith('_Front') else 1.0
                                self.assertTrue((values[:, 3] == strength).all())
        finally:
            rom.file.close()

    def test_body_lut_inputs_and_additive_vertex_alpha_are_not_species_palettes(self):
        from n3ds import Rom
        from usum_models import Archive, POKEMON_GARC, pokemon_sources
        from gfmodel import to_gltf
        rom = Rom(ROM)
        try:
            archive = Archive(rom, POKEMON_GARC)
            for species in (370, 454, 224, 706):
                with self.subTest(species=species):
                    pack, _, _ = pokemon_sources(archive, species)
                    materials = [m['extras'] for m in to_gltf(pack)['materials']]
                    additive = [m for m in materials if any(
                        stage['colorOperation'] == 8 and stage['colorSources'][2] == 15 and
                        any(stage['colorSources'][i] == 0 and stage['colorOperands'][i] == 2
                            for i in (0, 1)) for stage in m['gfMaterial']['tev']['stages'])]
                    self.assertTrue(additive)
                    for m in additive:
                        self.assertEqual(m['gfMaterial']['vertexShader'], 'PokeNormal')
                        self.assertEqual(m['gfState']['lutInput'],
                                         {'0x1d0': 0x02222222, '0x1d1': 0x02220000, '0x1d2': 0})
                        # Reflection channels are independent LUTs; the common
                        # ramp stores positive NV in the FIRST half of its table.
                        gf = m['gfMaterial']
                        ramp = next(lut['table'] for lut in gf['luts'] if lut['hash'] == gf['lutHashes'][2])
                        self.assertGreater(ramp[127], ramp[0])
                        self.assertLess(ramp[128], ramp[0])
        finally:
            rom.file.close()

    def test_dogars_smoke_palette_and_intermediate_coverage(self):
        from n3ds import Rom
        from usum_models import Archive, POKEMON_GARC, pokemon_sources
        from gfmodel import to_gltf
        rom = Rom(ROM)
        try:
            pack, _, _ = pokemon_sources(Archive(rom, POKEMON_GARC), 110, 0)
            gltf = to_gltf(pack)
            smoke = [m['extras'] for m in gltf['materials']
                     if m['extras']['gfMaterial']['fragmentShader'] == 'FireSten_dogarsGRE']
            self.assertEqual(len(smoke), 3)
            for m in smoke:
                # These are beige/olive in the ROM, not purple: do not swap RGBA
                # or corrupt extraction to compensate for missing scene inputs.
                self.assertEqual(m['gfMaterial']['constantColors'][3:5],
                                 [[189, 182, 133, 255], [117, 107, 46, 127]])
                stages = m['gfMaterial']['tev']['stages']
                self.assertEqual(stages[0]['alphaSources'], [3, 4, 5])
                self.assertEqual(stages[0]['alphaOperands'], [2, 2, 1])
                self.assertEqual(stages[0]['alphaOperation'], 9)
                self.assertEqual(stages[1]['alphaSources'], [15, 5, 15])
                self.assertEqual(stages[1]['alphaOperands'], [0, 2, 0])
                self.assertEqual(stages[1]['alphaOperation'], 2)
                self.assertEqual(stages[4]['alphaSources'][0], 14)
                self.assertEqual(stages[4]['constant'][3], 255)
                self.assertEqual(m['gfState']['alphaMode'], 'MASK')
                self.assertEqual(m['gfState']['blendFactors'], [1, 0, 1, 0])
                self.assertEqual(m['gfState']['alphaTest'], 0x61)
                self.assertEqual((m['gfState']['stencilTest'] >> 4) & 7, 2)
                self.assertTrue(m['textureUnits'][2]['name'].endswith('FireStenMask.tga'))
        finally:
            rom.file.close()

    def test_fire_samplers_keep_zero_alpha_at_the_repeated_mask_edge(self):
        import math
        from n3ds import Rom
        from usum_models import Archive, POKEMON_GARC, pokemon_sources
        from gfmodel import pack_entries, texture, to_gltf
        rom = Rom(ROM)
        try:
            archive = Archive(rom, POKEMON_GARC)
            for species, form, texture_name, second_name, u in (
                (146, 0, 'pm0146_00_FireCoreBC1.tga', 'pm0146_00_FireCoreBC2.tga', 1 - 0.25 / 32),
                (105, 1, 'pm0105_61_FireCoreA1.tga', 'pm0105_61_FireCoreA2.tga', 0.9945440292358398),
            ):
                with self.subTest(species=species):
                    pack, _, _ = pokemon_sources(archive, species, form)
                    gltf = to_gltf(pack)
                    fire = [m['extras'] for m in gltf['materials']
                            if m['extras']['gfMaterial']['fragmentShader'].startswith('Fire')]
                    self.assertTrue(fire)
                    for material in fire:
                        for unit in material['textureUnits']:
                            self.assertEqual((unit['magFilter'], unit['minFilter']), (0, 2))
                            sampler = gltf['samplers'][gltf['textures'][unit['texture']]['sampler']]
                            self.assertEqual((sampler['magFilter'], sampler['minFilter']), (9728, 9728))
                        if material['gfMaterial']['fragmentShader'].startswith('FireCore_FireWing'):
                            self.assertEqual(material['gfState']['alphaTest'], 0x61)
                            stages = material['gfMaterial']['tev']['stages']
                            self.assertEqual((stages[0]['alphaSources'], stages[0]['alphaOperands'], stages[0]['alphaOperation']),
                                             ([3, 4, 3], [2, 2, 0], 2))
                            self.assertEqual(stages[1]['alphaOperation'], 1)
                    images = dict(texture(pack, p) for k, _, p in pack_entries(pack) if k == 'texture')
                    image = images[texture_name]
                    y = image.height // 2
                    # Real mask: last texel is black, repeated first texel white.
                    # NEAREST returns exact zero; default LINEAR invents positive
                    # alpha and passes FireCore's GREATER-than-zero alpha test.
                    self.assertEqual(image.getpixel((int(u * image.width), y))[0], 0)
                    second = images[second_name]
                    self.assertEqual(second.getpixel((int(u * second.width), second.height // 2))[0], 0)
                    x = u * image.width - 0.5
                    left = math.floor(x)
                    weight = x - left
                    linear = ((1 - weight) * image.getpixel((left % image.width, y))[0] +
                              weight * image.getpixel(((left + 1) % image.width, y))[0]) / 255
                    self.assertGreater(linear, 0)
        finally:
            rom.file.close()

    def test_fixed_colors_survive_export_including_fractional_and_zero_alpha(self):
        import base64
        from n3ds import Rom
        from usum_models import Archive, POKEMON_GARC, pokemon_sources
        from gfmodel import pack_entries, mesh, pica, fixed_attributes, to_gltf, COLOR
        from gfanim import sections
        rom = Rom(ROM)
        try:
            archive = Archive(rom, POKEMON_GARC)
            for species in (78, 563, 799):
                pack, _, _ = pokemon_sources(archive, species)
                gltf = to_gltf(pack)
                model = next(p for kind, _, p in pack_entries(pack) if kind == 'model')
                sources = [mesh(pack, model + p) for kind, p in sections(pack[model:]) if kind == b'mesh']
                blob = base64.b64decode(gltf['buffers'][0]['uri'].split(',')[1])
                found = []
                for source, exported in zip(sources, gltf['meshes']):
                    for sub, primitive in zip(source['submeshes'], exported['primitives']):
                        color = fixed_attributes(pica(sub['enable'])).get(COLOR)
                        if color is None:
                            continue
                        acc = gltf['accessors'][primitive['attributes']['COLOR_0']]
                        self.assertEqual(acc['componentType'], 5126)
                        self.assertEqual(acc['count'], sub['vertices'])
                        view = gltf['bufferViews'][acc['bufferView']]
                        values = struct.unpack_from('<4f', blob, view.get('byteOffset', 0))
                        for actual, expected in zip(values, color):
                            self.assertAlmostEqual(actual, expected / 255, places=6)
                        found.append(color[3] / 255)
                self.assertTrue(found)
                if species == 78:
                    self.assertIn(0, found)  # Rapidash has a black fixed-color CoreC submesh.
                if species == 563:
                    self.assertIn(0.7, found)  # Solid arm pass, not exported sprite opacity.
                    self.assertIn(0.05, found)
        finally:
            rom.file.close()

    def test_incineroar_belt_and_normal_pokemon(self):
        from n3ds import Rom
        from usum_models import Archive, POKEMON_GARC, pokemon_sources
        from gfmodel import pack_entries, material_metadata, material
        from gfanim import sections
        rom = Rom(ROM)
        try:
            archive = Archive(rom,POKEMON_GARC)
            for species in (727,445):
                pack, _, _ = pokemon_sources(archive,species)
                shaders = {gftev.shader(pack,p)['name']: gftev.shader(pack,p)
                           for k,_,p in pack_entries(pack) if k=='fsh'}
                model = next(p for k,_,p in pack_entries(pack) if k=='model')
                luts = gftev.model_luts(pack,model)
                self.assertTrue(luts)
                self.assertTrue(all(len(l['table'])==256 for l in luts))
                materials = {}
                for k,p in sections(pack[model:]):
                    if k != b'material':
                        continue
                    p += model
                    meta = material_metadata(pack,p)
                    materials[material(pack,p)[0]] = gftev.material_tev(shaders[meta['fragmentShader']],meta)
                self.assertTrue(materials)
                if species == 727:
                    belt = materials['BodyC']['stages']
                    self.assertEqual([s['colorOperation'] for s in belt], [8,8,4,2,1,0])
                    self.assertEqual([s['constantIndex'] for s in belt], [3,4,0,2,2,5])
                    self.assertTrue(belt[1]['updateColorBuffer'])
                else:
                    self.assertEqual(materials['BodyA']['stages'][0]['colorOperation'],4)
        finally:
            rom.file.close()
