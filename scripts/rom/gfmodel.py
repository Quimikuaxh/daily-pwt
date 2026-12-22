"""Modelos 3D de Game Freak de 7.ª generación (GFModelPack) a glTF 2.0 (Daily Battle Tree, DEC-113).

Exporta geometría, colores de vértice, tres juegos de UV, texturas, referencias
GFMaterial y la cadena TEV de los shaders de fragmento. gfanim añade skinning y
espera; model-render.html aproxima la iluminación de fragmento y los programas
especiales de vértice/geometría (véase docs/ARBOL-MODELOS.md).

Estructura (comprobada con la ROM de Ultraluna europea; coincide con lo que documenta SPICA, el visor de modelos de 3DS):
- Paquete: `00 00 01 00`, cinco contadores (modelos, texturas, shaders de vértice, otros, shaders de fragmento) y una tabla de punteros a
  entradas `<longitud><nombre><dirección>`.
- Textura: cabecera `13 12 04 15`, sección `texture`, longitud de datos en +0x18, nombre en +0x28 (0x40 bytes), ancho, alto, formato y
  mipmaps en +0x68 y los datos PICA (en teselas) desde +0x80.
- Modelo: cabecera `17 21 12 15`, sección `gfmodel` (tablas de nombres de shaders, texturas, materiales y mallas), secciones `material` y
  secciones `mesh`. Cada malla trae listas de comandos PICA200 por submalla (formato y orden de los atributos de vértice, formato de los
  índices) y los buffers de vértices e índices.
"""
import base64
import io
import math
import re
import struct

import gftev

from n3ds import _decode

GF_TEXTURE_FORMATS = {0x2: 'RGB565', 0x3: 'RGB8', 0x4: 'RGBA8', 0x16: 'RGBA4', 0x17: 'RGBA5551', 0x23: 'LA8', 0x24: 'HILO8', 0x25: 'L8',
                      0x26: 'A8', 0x27: 'LA4', 0x28: 'L4', 0x29: 'A4', 0x2a: 'ETC1', 0x2b: 'ETC1A4'}
# Registros de entrada del shader de vértices de los modelos de Game Freak.
POSITION, NORMAL, COLOR, TEXCOORD0, TEXCOORD1, TEXCOORD2 = 0, 1, 3, 4, 5, 6


def pack_entries(data):
    """Entradas del paquete: [(tipo, nombre, dirección)] con tipo `model`, `texture`, `vsh`, `other` o `fsh`."""
    if data[:4] != b'\x00\x00\x01\x00':
        raise ValueError('No es un GFModelPack')
    counts = struct.unpack('<5I', data[4:24])
    pointers = struct.unpack(f'<{sum(counts)}I', data[24:24 + 4 * sum(counts)])
    kinds = [kind for kind, count in zip(('model', 'texture', 'vsh', 'other', 'fsh'), counts) for _ in range(count)]
    entries = []
    for kind, pointer in zip(kinds, pointers):
        length = data[pointer]
        name = data[pointer + 1:pointer + 1 + length].decode()
        entries.append((kind, name, struct.unpack('<I', data[pointer + 1 + length:pointer + 5 + length])[0]))
    return entries


def texture(data, address):
    """(nombre, imagen RGBA de Pillow) del primer nivel de una textura."""
    from PIL import Image
    if data[address + 8:address + 15] != b'texture':
        raise ValueError('No es una textura de Game Freak')
    length = struct.unpack('<I', data[address + 0x18:address + 0x1c])[0]
    name = data[address + 0x28:address + 0x68].split(b'\0')[0].decode()
    width, height, fmt, _mipmaps = struct.unpack('<HHHH', data[address + 0x68:address + 0x70])
    pixels = _decode(data[address + 0x80:address + 0x80 + length], GF_TEXTURE_FORMATS[fmt], width, height)
    return name, Image.frombytes('RGBA', (width, height), bytes(pixels))


# Repetición de textura de Game Freak (`GFTextureWrap`) → glTF. El espejo importa: las runas del suelo del Árbol (`grd01`) se repiten en
# espejo, y repetidas sin él las piezas no casan entre sí.
GF_WRAP = {0: 33071, 1: 33071, 2: 10497, 3: 33648}  # borde, borde (sin color de borde en glTF), repetir, espejo


def texture_sampler(unit):
    """Filtros GF del nivel exportado; no inventar mipmaps de una máscara TEV.

    GF agrupa los filtros de minificación por texel: nearest (0, 2, 3),
    linear (1, 4, 5). Solo se exporta el primer nivel de la textura, por lo
    que las variantes con mipmaps se reducen a su filtro dentro del nivel.
    """
    mag, minimum = unit['magFilter'], unit['minFilter']
    if mag not in (0, 1) or minimum not in range(6):
        raise ValueError('Filtro GF desconocido')
    return {'wrapS': GF_WRAP[unit['wrap'][0]], 'wrapT': GF_WRAP[unit['wrap'][1]],
            'magFilter': 9728 if mag == 0 else 9729,
            'minFilter': 9728 if minimum in (0, 2, 3) else 9729}


def uv_transform(unit):
    """Matriz Maya de GF: escala/rotación alrededor de 0,5 y traslación inversa.

    glTF rota después de escalar; para escalas no uniformes se conserva la matriz
    completa en extras. Los materiales exportados aquí solo usan rotación cero.
    """
    sx, sy = unit['scale']
    tx, ty = unit['translation']
    angle = unit['rotation']
    c, s = math.cos(angle), math.sin(angle)
    return [sx*c, sx*s, sx*(0.5-0.5*c-0.5*s-tx),
            -sy*s, sy*c, sy*(0.5+0.5*s-0.5*c-ty)]


def material(data, address):
    """(nombre, [unidades de textura en orden]) de una sección `material`.

    Cada unidad (`GFTextureCoord`, como la documenta SPICA) va tras el nombre de su textura: índice de unidad, tipo de proyección, escala
    (2 floats), rotación, traslación (2 floats) y repetición en U y en V. Se devuelve `{'name', 'wrap': (u, v), 'scale', 'rotation',
    'translation'}`; el escenario del Árbol solo usa escala 1, sin rotación ni traslación.
    """
    length = struct.unpack('<I', data[address + 8:address + 12])[0]
    section = data[address:address + 0x10 + length]
    name = section[0x15:0x15 + section[0x14]].decode()
    units = []
    for match in re.finditer(rb'[\x05-\x40]([A-Za-z0-9_]+\.tga)', section):
        p = match.end()
        sx, sy, rotation, tx, ty = struct.unpack('<5f', section[p + 2:p + 22])
        wrap_u, wrap_v, mag, minimum, min_lod = struct.unpack_from('<4If', section, p + 22)
        units.append({'unit': section[p], 'mappingType': section[p + 1], 'name': match.group(1).decode(), 'wrap': (wrap_u, wrap_v),
                      'magFilter': mag, 'minFilter': minimum, 'minLod': min_lod,
                      'scale': (sx, sy), 'rotation': rotation, 'translation': (tx, ty)})
    return name, units



def material_metadata(data, address):
    """Nombres hash+cadena de GFMaterial y seis colores RGBA, sin buscar ASCII."""
    length, = struct.unpack_from('<I', data, address + 8)
    section = data[address:address + 16 + length]
    pos, names = 16, []
    for _ in range(4):
        pos += 4  # hash del nombre
        count = section[pos]
        pos += 1
        names.append(section[pos:pos + count].decode())
        pos += count
    if pos + 48 > len(section):
        raise ValueError('Cabecera GFMaterial truncada')
    return dict(shader=names[1], vertexShader=names[2], fragmentShader=names[3],
                constantColors=[list(section[pos + 24 + i * 4:pos + 28 + i * 4]) for i in range(6)],
                constantAssignments=list(section[pos + 17:pos + 23]),
                lutHashes=list(struct.unpack_from('<3I', section, pos)),
                lightingColors={key: list(section[pos + 48 + i*4:pos + 52 + i*4])
                                for i, key in enumerate(('specular0', 'specular1', 'blend', 'emission', 'ambient', 'diffuse'))},
                edgeType=struct.unpack_from('<i', section, pos+72)[0] if pos+76 <= len(section) else 0)


def material_registers(data, address, with_writes=False):
    """Lee comandos incluso en materiales de stencil sin texturas (Mega Gengar)."""
    length, = struct.unpack_from('<I', data, address + 8)
    section = data[address:address + 16 + length]
    matches = list(re.finditer(rb'[\x05-\x40]([A-Za-z0-9_]+\.tga)', section))
    if matches:
        headers = [(matches[-1].end() + 42 + 15) & ~15]
    else:
        # La cabecera está alineada; exigir tamaño y registros evita aceptar
        # un entero casual de los parámetros como longitud de comandos.
        headers = range(16, len(section) - 32, 16)
    candidates = []
    for header in headers:
        size, = struct.unpack_from('<I', section, header)
        start = header + 32
        if not size or size % 8 or start + size > len(section):
            continue
        writes = pica(section[start:start + size])
        registers = dict(writes)
        if all(reg in registers for reg in (0x100, 0x101, 0x104)):
            candidates.append((registers, writes) if with_writes else registers)
    if len(candidates) != 1:
        raise ValueError('Comandos GFMaterial fuera de sección o ambiguos')
    return candidates[0]


def material_state(data, address):
    return render_state(material_registers(data, address))


def render_state(registers):
    """PICA: alpha test 0x104; factores de mezcla 0x101 (ONE/ZERO es opaco)."""
    if any(reg not in registers for reg in (0x100, 0x101, 0x104)):
        raise ValueError('GFMaterial sin estado alfa completo')
    alpha, blend = registers[0x104], registers[0x101]
    enabled, function, reference = bool(alpha & 1), (alpha >> 4) & 7, (alpha >> 8) & 255
    factors = [(blend >> shift) & 15 for shift in (16, 20, 24, 28)]
    blending = bool(registers[0x100] & 0x100) and (factors != [1, 0, 1, 0] or bool(blend & 0x707))
    cutoff = (reference + (function == 6)) / 255 if enabled and function in (6, 7) else None
    return {'alphaMode': 'BLEND' if blending else 'MASK' if enabled and function != 1 else 'OPAQUE',
            'cullMode': registers.get(0x40),
            'alphaCutoff': cutoff, 'alphaTest': alpha, 'blendFunction': blend,
            'logicOperation': registers.get(0x102, 3),
            'bufferAccess': {hex(r): registers[r] for r in (0x112, 0x113, 0x114, 0x115) if r in registers},
            'colorOperation': registers[0x100], 'blendFactors': factors,
            'blendColor': gftev.rgba(registers.get(0x103, 0)),
            'depthColorMask': registers.get(0x107, 0x1f41),
            'stencilTest': registers.get(0x105, 0), 'stencilOperation': registers.get(0x106, 0),
            'lutInput': {hex(r): registers[r] for r in (0x1d0, 0x1d1, 0x1d2) if r in registers}}


def pica(buffer):
    """Escrituras de registro de una lista de comandos PICA200: [(registro, valor)]."""
    return gftev.commands(buffer)[1]


def vertex_attributes(writes):
    """Atributos del buffer de vértices (registro del shader, tipo, componentes, desplazamiento) y su paso, de los registros 0x201-0x205 y 0x2BB-0x2BC."""
    registers = dict(writes)
    low, high = registers[0x201], registers[0x202]
    count, fixed = (high >> 28) + 1, (high >> 16) & 0xfff
    formats = low | ((high & 0xffff) << 32)
    permutation = registers.get(0x2bb, 0) | (registers.get(0x2bc, 0) << 32)
    stride = (registers[0x205] >> 16) & 0xff
    attributes, offset = [], 0
    for i in range(count):
        if fixed >> i & 1:
            continue
        code = (formats >> (i * 4)) & 0xf
        kind, components = 'bBhf'[code & 3], (code >> 2) + 1
        if kind == 'h':
            offset += offset & 1
        attributes.append({'register': (permutation >> (i * 4)) & 0xf, 'kind': kind, 'components': components, 'offset': offset})
        offset += struct.calcsize(kind) * components
    # H3D (6.ª generación) rellena el paso hasta múltiplo de cuatro; Game Freak no deja relleno mayor.
    if offset != stride and (offset + 3) & ~3 != stride:
        raise ValueError(f'Los atributos ocupan {offset} bytes y el paso es {stride}')
    return attributes, stride


def float24(value):
    """Float PICA: signo, exponente de 7 bits (sesgo 63), mantisa de 16."""
    sign = -1 if value & 0x800000 else 1
    exponent, fraction = value >> 16 & 0x7f, value & 0xffff
    if exponent == 0:
        return sign * math.ldexp(fraction / 65536, -62)
    if exponent == 127:
        raise ValueError('Atributo PICA no finito')
    return sign * math.ldexp(1 + fraction / 65536, exponent - 63)


def fixed_attributes(writes):
    """Atributos constantes PICA 0x232–0x235, remapeados al registro del shader."""
    registers = dict(writes)
    permutation = registers.get(0x2bb, 0) | registers.get(0x2bc, 0) << 32
    mask = registers[0x202] >> 16 & 0xfff
    index, words, result = 0, {}, {}
    for reg, value in writes:
        if reg == 0x232:
            index, words = value & 15, {}
        elif 0x233 <= reg <= 0x235:
            words[reg] = value
            if len(words) == 3 and mask >> index & 1:
                a, b, c = (words[r] for r in (0x233, 0x234, 0x235))
                values = [c & 0xffffff, (c >> 24) | (b & 0xffff) << 8,
                          (b >> 16) | (a & 0xff) << 16, a >> 8]
                result[permutation >> (index * 4) & 15] = [float24(v) for v in values]
    return result



def mesh(data, address):
    """Una sección `mesh`: nombre y submallas (material, vértices, índices y sus comandos PICA)."""
    if data[address:address + 4] != b'mesh':
        raise ValueError('No es una malla de Game Freak')
    name = data[address + 0x14:address + 0x54].split(b'\0')[0].decode()
    pos = address + 0x58 + 32  # caja envolvente (dos Vector4)
    submesh_count = struct.unpack('<I', data[pos:pos + 4])[0]
    pos += 8 + 0x10
    commands = []
    while True:
        length, index, count, _ = struct.unpack('<4I', data[pos:pos + 16])
        commands.append(data[pos + 16:pos + 16 + length])
        pos += 16 + length
        if index >= count - 1:
            break
    submeshes = []
    for _ in range(submesh_count):
        name_length = struct.unpack('<I', data[pos + 4:pos + 8])[0]
        material_name = data[pos + 8:pos + 8 + name_length].split(b'\0')[0].decode()
        bone_pos = pos + 8 + name_length
        bone_count = data[bone_pos]
        if bone_count > 31:
            raise ValueError('Una submalla no puede referenciar más de 31 huesos')
        bones = list(data[bone_pos + 1:bone_pos + 1 + bone_count])
        pos += 8 + name_length + 1 + 0x1f  # nombre, número de huesos y sus índices
        vertex_count, index_count, vertex_length, index_length = struct.unpack('<4I', data[pos:pos + 16])
        pos += 16
        submeshes.append({'material': material_name, 'bones': bones, 'vertices': vertex_count, 'indices': index_count, 'vlen': vertex_length, 'ilen': index_length})
    for i, submesh in enumerate(submeshes):
        submesh['vbuf'] = data[pos:pos + submesh['vlen']]
        pos += submesh['vlen']
        submesh['ibuf'] = data[pos:pos + submesh['ilen']]
        pos += submesh['ilen']
        submesh['enable'], submesh['index_commands'] = commands[i * 3], commands[i * 3 + 2]
    return {'name': name, 'submeshes': submeshes}


def to_gltf(data, skip=()):
    """glTF 2.0 (un solo JSON con buffers e imágenes incrustados) del primer modelo del paquete. `skip`: trozos de nombre de malla a omitir."""
    entries = pack_entries(data)
    shaders = {}
    for kind, _, address in entries:
        if kind == 'fsh':
            fragment = gftev.shader(data, address)
            shaders[fragment['name']] = fragment
    model = next(address for kind, _, address in entries if kind == 'model')
    if data[model:model + 4] != b'\x17\x21\x12\x15':
        raise ValueError('No es un GFModel')
    luts = gftev.model_luts(data, model) if shaders else []
    images = dict(texture(data, address) for kind, _, address in entries if kind == 'texture')
    section_count = struct.unpack('<I', data[model + 4:model + 8])[0]
    materials, states, metadata, meshes, pos = {}, {}, {}, [], model + 0x10
    for _ in range(section_count):
        magic = data[pos:pos + 8].rstrip(b'\0')
        length = struct.unpack('<I', data[pos + 8:pos + 12])[0]
        if magic == b'material':
            name, textures = material(data, pos)
            materials[name] = textures
            states[name] = material_state(data, pos)
            metadata[name] = material_metadata(data, pos)
            _, writes = material_registers(data, pos, with_writes=True)
            metadata[name]['textureSources'] = gftev.texture_sources(writes)
            metadata[name]['luts'] = [lut for lut in luts if lut['hash'] in metadata[name]['lutHashes']]
            fragment = shaders.get(metadata[name]['fragmentShader'])
            if fragment is not None:
                metadata[name]['tev'] = gftev.material_tev(fragment, metadata[name])
            elif shaders:
                raise ValueError(f'Shader GF ausente: {metadata[name]["fragmentShader"]}')
        elif magic == b'mesh':
            meshes.append(mesh(data, pos))
        pos += 0x10 + length
    return build_gltf(meshes, materials, states, metadata, images, skip)


def submesh_vertices(submesh):
    """Atributos y atributos constantes de una submalla, por registro. H3D (`h3d.py`) los trae ya decodificados en `columns` y `fixed`."""
    if 'columns' in submesh:
        return submesh['columns'], submesh['fixed']
    writes = pica(submesh['enable'])
    attributes, stride = vertex_attributes(writes)
    columns = {attribute['register']: [struct.unpack_from(f"<{attribute['components']}{attribute['kind']}", submesh['vbuf'], i * stride + attribute['offset'])
                                       for i in range(submesh['vertices'])] for attribute in attributes}
    return columns, fixed_attributes(writes)


def submesh_indices(submesh):
    """Índices de triángulo de una submalla de Game Freak o de H3D (`triangles`)."""
    if 'triangles' in submesh:
        return submesh['triangles']
    short_indices, count = dict(pica(submesh['index_commands'])).get(0x227, 0) >> 31, submesh['indices']
    return struct.unpack(f"<{count}{'H' if short_indices else 'B'}", submesh['ibuf'][:count * (2 if short_indices else 1)])


def build_gltf(meshes, materials, states, metadata, images, skip=()):
    """glTF estático a partir de mallas y materiales ya leídos; lo comparten GFModel (7.ª generación) y H3D (6.ª, `h3d.py`)."""
    gltf = {'asset': {'version': '2.0', 'generator': 'daily-pwt scripts/rom/gfmodel.py'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [],
            'meshes': [], 'buffers': [], 'bufferViews': [], 'accessors': [], 'materials': [], 'textures': [], 'images': [],
            'samplers': []}
    blob = bytearray()

    def accessor(payload, component, count, kind, target, minimum=None, maximum=None, normalized=False):
        blob.extend(b'\0' * (-len(blob) % 4))
        gltf['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(payload), 'target': target})
        blob.extend(payload)
        entry = {'bufferView': len(gltf['bufferViews']) - 1, 'componentType': component, 'count': count, 'type': kind}
        if minimum is not None:
            entry['min'], entry['max'] = minimum, maximum
        if normalized:
            entry['normalized'] = True
        gltf['accessors'].append(entry)
        return len(gltf['accessors']) - 1

    image_index, sampler_index, texture_index = {}, {}, {}

    def texture_of(unit):
        """Índice de la textura glTF de una unidad: la misma imagen con distinta repetición es otra textura con otro sampler."""
        name = unit['name']
        if name not in images:
            return None
        if name not in image_index:
            png = io.BytesIO()
            images[name].save(png, 'PNG', optimize=True)
            gltf['images'].append({'name': name, 'uri': 'data:image/png;base64,' + base64.b64encode(png.getvalue()).decode()})
            image_index[name] = len(gltf['images']) - 1
        sampler = texture_sampler(unit)
        sampler_key = tuple(sampler.items())
        if sampler_key not in sampler_index:
            gltf['samplers'].append(sampler)
            sampler_index[sampler_key] = len(gltf['samplers']) - 1
        key = (name, sampler_key)
        if key not in texture_index:
            gltf['textures'].append({'source': image_index[name], 'sampler': sampler_index[sampler_key]})
            texture_index[key] = len(gltf['textures']) - 1
        return texture_index[key]

    material_index = {}
    for source in meshes:
        if any(part in source['name'] for part in skip):
            continue
        primitives = []
        for submesh in source['submeshes']:
            (columns, fixed), indices = submesh_vertices(submesh), submesh_indices(submesh)
            n = submesh['vertices']
            positions = columns[POSITION]
            prim = {'POSITION': accessor(struct.pack(f'<{n * 3}f', *(c for v in positions for c in v)), 5126, n, 'VEC3', 34962,
                                         [min(v[k] for v in positions) for k in range(3)], [max(v[k] for v in positions) for k in range(3)])}
            if NORMAL in columns:
                normals = columns[NORMAL]
                prim['NORMAL'] = accessor(struct.pack(f'<{n * 3}f', *(c for v in normals for c in v[:3])), 5126, n, 'VEC3', 34962)
            # La V se copia tal cual: PICA la cuenta desde abajo, pero las texturas se decodifican con la fila 0 abajo (no se voltean), así que ya
            # casan. *Descartado:* `1 - v` (voltear la V): con repetición normal no se notaba, pero con la de espejo desplaza medio periodo y las
            # runas del suelo no formaban el círculo central del juego.
            for register, key in ((TEXCOORD0, 'TEXCOORD_0'), (TEXCOORD1, 'TEXCOORD_1'), (TEXCOORD2, 'TEXCOORD_2')):
                if register in columns:
                    prim[key] = accessor(struct.pack(f'<{n * 2}f', *(c for v in columns[register] for c in v[:2])), 5126, n, 'VEC2', 34962)
            if COLOR in columns:
                prim['COLOR_0'] = accessor(bytes(c for v in columns[COLOR] for c in v), 5121, n, 'VEC4', 34962, normalized=True)
            elif COLOR in fixed:
                # Fixed colors are float24 in the same 0..255 units as byte colors;
                # preserve fractional alpha (12.75, 127.5), including exact zero.
                color = fixed[COLOR]
                prim['COLOR_0'] = accessor(struct.pack(f'<{n * 4}f',
                    *(c / 255 for _ in range(n) for c in color)), 5126, n, 'VEC4', 34962)
            count = len(indices)
            index_accessor = accessor(struct.pack(f'<{count}H', *indices), 5123, count, 'SCALAR', 34963)
            name = submesh['material']
            if name not in material_index:
                textures = materials.get(name, [])
                entry = {'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 1},
                         'alphaMode': states[name]['alphaMode'],
                         'extras': {'gfState': states[name], 'gfMaterial': metadata[name], 'textures': [unit['name'] for unit in textures],
                                    'textureUnits': [dict(unit, matrix=uv_transform(unit), texture=texture_of(unit)) for unit in textures]}}
                if textures and texture_of(textures[0]) is not None:
                    unit = textures[0]
                    matrix = uv_transform(unit)
                    entry['pbrMetallicRoughness']['baseColorTexture'] = {
                        'index': texture_of(unit), 'texCoord': 0,
                        'extensions': {'KHR_texture_transform': {'scale': list(unit['scale']), 'offset': [matrix[2], matrix[5]], 'rotation': -unit['rotation']}}}
                    gltf['extensionsUsed'] = ['KHR_texture_transform']
                if states[name]['alphaCutoff'] is not None:
                    entry['alphaCutoff'] = states[name]['alphaCutoff']
                if len(textures) > 1 and texture_of(textures[1]) is not None:
                    entry['extras']['secondTexture'] = texture_of(textures[1])
                gltf['materials'].append(entry)
                material_index[name] = len(gltf['materials']) - 1
            primitives.append({'attributes': prim, 'indices': index_accessor, 'material': material_index[name], 'mode': 4})
        gltf['meshes'].append({'name': source['name'], 'primitives': primitives})
        gltf['nodes'].append({'name': source['name'], 'mesh': len(gltf['meshes']) - 1})
        gltf['scenes'][0]['nodes'].append(len(gltf['nodes']) - 1)
    gltf['buffers'].append({'byteLength': len(blob), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(blob)).decode()})
    return gltf
