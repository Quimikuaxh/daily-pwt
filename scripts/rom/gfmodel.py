"""Modelos 3D de Game Freak de 7.ª generación (GFModelPack) a glTF 2.0 (Daily Battle Tree, DEC-113).

Solo lo que hace falta para el escenario de combate del Árbol de Combate: geometría, colores de vértice, dos juegos de UV y las texturas
de cada material. No lee huesos ni animaciones, ni reproduce los combinadores de textura del shader del juego (`BattleFieldShader`):
la página de render (`scripts/rom/field-render.html`) los aproxima (DEC-113).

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
import re
import struct

from n3ds import _decode

GF_TEXTURE_FORMATS = {0x2: 'RGB565', 0x3: 'RGB8', 0x4: 'RGBA8', 0x16: 'RGBA4', 0x17: 'RGBA5551', 0x23: 'LA8', 0x24: 'HILO8', 0x25: 'L8',
                      0x26: 'A8', 0x27: 'LA4', 0x28: 'L4', 0x29: 'A4', 0x2a: 'ETC1', 0x2b: 'ETC1A4'}
# Registros de entrada del shader de vértices de los modelos de Game Freak.
POSITION, NORMAL, COLOR, TEXCOORD0, TEXCOORD1 = 0, 1, 3, 4, 5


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
        wrap_u, wrap_v = struct.unpack('<2I', section[p + 22:p + 30])
        units.append({'name': match.group(1).decode(), 'wrap': (wrap_u, wrap_v), 'scale': (sx, sy), 'rotation': rotation, 'translation': (tx, ty)})
    return name, units


def pica(buffer):
    """Escrituras de registro de una lista de comandos PICA200: [(registro, valor)]."""
    words = struct.unpack(f'<{len(buffer) // 4}I', buffer)
    writes, i = [], 0
    while i + 1 < len(words):
        param, header = words[i], words[i + 1]
        i += 2
        register, extra, consecutive = header & 0xffff, (header >> 20) & 0x7ff, header >> 31
        values = [param, *words[i:i + extra]]
        i += extra + (extra & 1)  # cada comando ocupa un número par de palabras
        writes.extend((register + k if consecutive else register, value) for k, value in enumerate(values))
    return writes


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
    if offset != stride:
        raise ValueError(f'Los atributos ocupan {offset} bytes y el paso es {stride}')
    return attributes, stride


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
        pos += 8 + name_length + 1 + 0x1f  # nombre, número de huesos y sus índices
        vertex_count, index_count, vertex_length, index_length = struct.unpack('<4I', data[pos:pos + 16])
        pos += 16
        submeshes.append({'material': material_name, 'vertices': vertex_count, 'indices': index_count, 'vlen': vertex_length, 'ilen': index_length})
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
    model = next(address for kind, _, address in entries if kind == 'model')
    if data[model:model + 4] != b'\x17\x21\x12\x15':
        raise ValueError('No es un GFModel')
    images = dict(texture(data, address) for kind, _, address in entries if kind == 'texture')
    section_count = struct.unpack('<I', data[model + 4:model + 8])[0]
    materials, meshes, pos = {}, [], model + 0x10
    for _ in range(section_count):
        magic = data[pos:pos + 8].rstrip(b'\0')
        length = struct.unpack('<I', data[pos + 8:pos + 12])[0]
        if magic == b'material':
            name, textures = material(data, pos)
            materials[name] = textures
        elif magic == b'mesh':
            meshes.append(mesh(data, pos))
        pos += 0x10 + length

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
        wrap = tuple(GF_WRAP.get(w, 10497) for w in unit['wrap'])
        if wrap not in sampler_index:
            gltf['samplers'].append({'wrapS': wrap[0], 'wrapT': wrap[1]})
            sampler_index[wrap] = len(gltf['samplers']) - 1
        key = (name, wrap)
        if key not in texture_index:
            gltf['textures'].append({'source': image_index[name], 'sampler': sampler_index[wrap]})
            texture_index[key] = len(gltf['textures']) - 1
        return texture_index[key]

    material_index = {}
    for source in meshes:
        if any(part in source['name'] for part in skip):
            continue
        primitives = []
        for submesh in source['submeshes']:
            attributes, stride = vertex_attributes(pica(submesh['enable']))
            short_indices = dict(pica(submesh['index_commands'])).get(0x227, 0) >> 31
            n = submesh['vertices']
            columns = {attribute['register']: [struct.unpack_from(f"<{attribute['components']}{attribute['kind']}", submesh['vbuf'], i * stride + attribute['offset'])
                                               for i in range(n)] for attribute in attributes}
            positions = columns[POSITION]
            prim = {'POSITION': accessor(struct.pack(f'<{n * 3}f', *(c for v in positions for c in v)), 5126, n, 'VEC3', 34962,
                                         [min(v[k] for v in positions) for k in range(3)], [max(v[k] for v in positions) for k in range(3)])}
            # La V se copia tal cual: PICA la cuenta desde abajo, pero las texturas se decodifican con la fila 0 abajo (no se voltean), así que ya
            # casan. *Descartado:* `1 - v` (voltear la V): con repetición normal no se notaba, pero con la de espejo desplaza medio periodo y las
            # runas del suelo no formaban el círculo central del juego.
            for register, key in ((TEXCOORD0, 'TEXCOORD_0'), (TEXCOORD1, 'TEXCOORD_1')):
                if register in columns:
                    prim[key] = accessor(struct.pack(f'<{n * 2}f', *(c for v in columns[register] for c in v[:2])), 5126, n, 'VEC2', 34962)
            if COLOR in columns:
                prim['COLOR_0'] = accessor(bytes(c for v in columns[COLOR] for c in v), 5121, n, 'VEC4', 34962, normalized=True)
            count = submesh['indices']
            indices = struct.unpack(f"<{count}{'H' if short_indices else 'B'}", submesh['ibuf'][:count * (2 if short_indices else 1)])
            index_accessor = accessor(struct.pack(f'<{count}H', *indices), 5123, count, 'SCALAR', 34963)
            name = submesh['material']
            if name not in material_index:
                textures = materials.get(name, [])
                entry = {'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 1},
                         'extras': {'textures': [unit['name'] for unit in textures]}}
                if textures and texture_of(textures[0]) is not None:
                    entry['pbrMetallicRoughness']['baseColorTexture'] = {'index': texture_of(textures[0]), 'texCoord': 0}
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
