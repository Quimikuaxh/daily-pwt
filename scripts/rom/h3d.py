"""Modelos de combate de 6.ª generación (H3D/BCH y GF1Motion de Rubí Omega y Zafiro Alfa) a glTF (docs/ARBOL-MODELOS.md).

Entrega lo mismo que `gfmodel` + `gfanim` para la 7.ª generación, para que el render del Árbol no distinga de qué juego viene un modelo.
Todo formato sin comprobar detiene la extracción: una pose o un material plausible pero erróneo cuesta más que un error.
"""
import math
import struct

import numpy as np

import gfanim
import gfmodel
import gftev
from n3ds import _decode

TEXTURE_FORMATS = ('RGBA8', 'RGB8', 'RGBA5551', 'RGB565', 'RGBA4', 'LA8', 'HILO8', 'L8', 'A8', 'LA4', 'L4', 'A4', 'ETC1', 'ETC1A4')
INDICES, WEIGHTS = 7, 8
# Tipos de relocalización de los índices de una submalla: el ancho no está en el comando 0x227, que se completa al cargar.
INDEX_16, INDEX_8 = 0x27, 0x28
SPHERE_MAP = 2
MODELS, TEXTURES, LUTS = 0, 3, 4  # posición de cada diccionario en la sección principal


class Bch:
    """Secciones de un BCH: principal, cadenas, comandos de GPU y datos. Los punteros son relativos a su sección."""
    def __init__(self, data):
        if data[:4] != b'BCH\0':
            raise ValueError('No es un BCH')
        self.data = data
        self.main, self.strings, self.gpu, self.raw, _, relocation = struct.unpack_from('<6I', data, 8)
        count = struct.unpack_from('<I', data, 0x34)[0] // 4
        if relocation + count * 4 > len(data):
            raise ValueError('Tabla de relocalización fuera del BCH')
        words = struct.unpack_from(f'<{count}I', data, relocation)
        self.index_kinds = {word & 0x1ffffff: word >> 25 for word in words if word >> 25 in (INDEX_16, INDEX_8)}

    def u32(self, address):
        return struct.unpack_from('<I', self.data, address)[0]

    def pointer(self, address):
        return self.main + self.u32(address)

    def string(self, address):
        start = self.strings + self.u32(address)
        return self.data[start:self.data.index(b'\0', start)].decode()

    def commands(self, address):
        """(registros, escrituras) de la lista de comandos cuyo puntero y número de palabras están en `address`."""
        start, words = self.gpu + self.u32(address), self.u32(address + 4)
        return gftev.commands(self.data[start:start + 4 * words])

    def table(self, index):
        """Direcciones de los elementos de un diccionario de la sección principal."""
        entry = self.main + 12 * index
        base = self.pointer(entry)
        return [self.pointer(base + 4 * i) for i in range(self.u32(entry + 4))]


def texture(bch, address):
    from PIL import Image
    registers, _ = bch.commands(address)
    height, width = registers[0x82] & 0x7ff, registers[0x82] >> 16 & 0x7ff
    # El nombre es el último puntero de la entrada, tras las tres listas de comandos y el formato.
    pixels = _decode(bch.data[bch.raw + registers[0x85]:], TEXTURE_FORMATS[registers[0x8e] & 15], width, height)
    return bch.string(address + 28), Image.frombytes('RGBA', (width, height), bytes(pixels))


def lookup_tables(bch):
    """{nombre: 256 valores} de las tablas de iluminación."""
    result = {}
    for group in bch.table(LUTS):
        samplers = bch.pointer(group)
        for i in range(bch.u32(group + 4)):
            address = samplers + 16 * i
            _, writes = bch.commands(address + 4)
            table = [(value & 0xfff) / 4095 for register, value in writes if 0x1c8 <= register <= 0x1cf]
            if len(table) != 256:
                raise ValueError('Tabla de iluminación H3D incompleta')
            result[bch.string(address + 12)] = table
    return result


def metadata(bch, address):
    """Metadatos {nombre: valores} (enteros y flotantes) de un material."""
    result = {}
    values = bch.pointer(address)
    for i in range(bch.u32(address + 4)):
        entry = values + 12 * i
        kind, count = struct.unpack_from('<2H', bch.data, entry + 4)
        if kind in (0, 1):
            result[bch.string(entry)] = struct.unpack_from(f"<{count}{'if'[kind]}", bch.data, bch.pointer(entry + 8))
    return result


def material(bch, address, tables):
    """(nombre, unidades de textura, estado, metadatos) con las claves de los GFMaterial."""
    params, data = bch.pointer(address), bch.data
    name = bch.string(address + 40)
    registers, _ = bch.commands(params + 0xc8)
    fields = metadata(bch, bch.pointer(params + 0x10c))
    # Tres comandos PICA sueltos (valor, registro) con las entradas de las tablas de iluminación.
    lighting = struct.unpack_from('<6I', data, params + 0xa8)
    if [header & 0xffff for header in lighting[1::2]] != [0x1d0, 0x1d1, 0x1d2]:
        raise ValueError(f'Entradas de iluminación H3D desconocidas en {name}')
    registers = {**registers, 0x1d0: lighting[0], 0x1d1: lighting[2], 0x1d2: lighting[4]}
    units, samplers = [], bch.pointer(address + 24)
    for unit in range(3):
        pointer = bch.u32(address + 28 + 4 * unit)
        if not pointer:
            continue
        _, transform, mapping, _, sx, sy, rotation, tx, ty = struct.unpack_from('<4B5f', data, params + 12 + 24 * unit)
        sampler, wrap_u, wrap_v, mag, minimum = struct.unpack_from('<5B', data, samplers + 16 * unit)
        if transform != 0 or sampler != unit:
            raise ValueError(f'Transformación o muestreador H3D sin comprobar en {name}')
        units.append({'unit': unit, 'mappingType': mapping, 'name': bch.string(address + 28 + 4 * unit), 'wrap': (wrap_u, wrap_v),
                      'magFilter': mag, 'minFilter': minimum, 'minLod': 0.0, 'scale': (sx, sy), 'rotation': rotation, 'translation': (tx, ty)})
    # Reflexión R, G y B: los nombres de sus tablas van tras los de las dos distribuciones y Fresnel.
    names = [bch.string(params + 0xf8 + 4 * i) for i in range(3)]
    colors = [list(data[params + 0x58 + 4 * i:params + 0x5c + 4 * i]) for i in range(12)]
    meta = {'shader': name, 'vertexShader': 'BattleChara', 'fragmentShader': bch.string(params + 0x104),
            'constantColors': colors[5:11], 'constantAssignments': [0] * 6,
            'lutHashes': names, 'luts': [{'hash': key, 'table': tables[key]} for key in dict.fromkeys(names)],
            'lightingColors': {key: colors[i] for i, key in enumerate(('emission', 'ambient', 'diffuse', 'specular0', 'specular1'))},
            'edgeType': fields['$EdgeType'][0],
            'textureSources': [4 if any(u['unit'] == i and u['mappingType'] == SPHERE_MAP for u in units) else 0 for i in range(4)],
            # Las constantes TEV ya vienen resueltas en los registros de cada etapa.
            'tev': gftev.stages(registers)}
    return name, units, gfmodel.render_state(registers), meta


def uniform_scales(writes):
    """Escalas con que el shader de vértices multiplica cada atributo: constantes flotantes c7 (posición, normal, tangente, color)
    y c8 (tres UV y pesos), escritas en orden WZYX."""
    index, words = None, []
    for register, value in writes:
        if register == 0x2c0:
            index, words = value, []
        elif 0x2c1 <= register <= 0x2c8 and index == 0x80000007:
            words.append(value)
    if len(words) != 8:
        raise ValueError('Malla H3D sin escalas de atributo')
    values = struct.unpack('<8f', struct.pack('<8I', *words))
    return {'position': values[3], 'normal': values[2], 'color': values[0], 'uv': values[7], 'weights': values[4]}


def mesh_submeshes(bch, address, materials):
    """Submallas en el formato de `gfmodel.build_gltf`: solo sus vértices, con atributos en las unidades de Game Freak (color 0–255)."""
    material_index = struct.unpack_from('<H', bch.data, address)[0]
    registers, writes = bch.commands(address + 8)
    attributes, stride = gfmodel.vertex_attributes(writes)
    fixed = gfmodel.fixed_attributes(writes)
    scales = uniform_scales(writes)
    if scales['position'] != 1 or scales['normal'] != 1 or scales['uv'] != 1:
        raise ValueError('Escala de atributo H3D sin comprobar')
    vertices = bch.raw + registers[0x203]
    submeshes = []
    for i in range(bch.u32(address + 20)):
        sub = bch.pointer(address + 16) + 52 * i
        bone_count = struct.unpack_from('<H', bch.data, sub + 2)[0]
        bones = list(struct.unpack_from(f'<{bone_count}H', bch.data, sub + 4))
        commands, _ = bch.commands(sub + 44)
        first = bch.u32(sub + 44) // 4
        kinds = {kind for word, kind in bch.index_kinds.items() if first <= word < first + bch.u32(sub + 48)}
        if len(kinds) != 1:
            raise ValueError('Submalla H3D sin ancho de índice')
        count, wide = commands[0x228], kinds == {INDEX_16}
        source = np.frombuffer(bch.data, '<u2' if wide else 'u1', count, bch.raw + (commands[0x227] & 0x7fffffff))
        used, triangles = np.unique(source, return_inverse=True)
        columns = {}
        for attribute in attributes:
            fmt = f"<{attribute['components']}{attribute['kind']}"
            columns[attribute['register']] = [struct.unpack_from(fmt, bch.data, vertices + int(v) * stride + attribute['offset']) for v in used]
        if gfmodel.COLOR in columns:
            factor = scales['color'] * 255
            columns[gfmodel.COLOR] = [tuple(min(255, max(0, round(c * factor))) for c in v) for v in columns[gfmodel.COLOR]]
        constants = {}
        if gfmodel.COLOR in fixed:
            constants[gfmodel.COLOR] = [c * 255 for c in fixed[gfmodel.COLOR]]
        if INDICES not in columns:
            # Pieza rígida: un solo hueso para toda la submalla.
            if bone_count != 1:
                raise ValueError('Submalla H3D rígida con varios huesos')
            columns[INDICES] = [(0,)] * len(used)
            columns[WEIGHTS] = [(1,)] * len(used)
        elif WEIGHTS not in columns:
            raise ValueError('Submalla H3D sin pesos')
        submeshes.append({'material': materials[material_index], 'bones': bones, 'vertices': len(used), 'columns': columns, 'fixed': constants,
                          'triangles': tuple(int(v) for v in triangles)})
    return submeshes


def skeleton(bch, model):
    bones, base = [], bch.pointer(model + 0x70)
    for i in range(bch.u32(model + 0x74)):
        address = base + 100 * i
        flags, parent = struct.unpack_from('<Ih', bch.data, address)
        values = struct.unpack_from('<21f', bch.data, address + 8)
        if values[:3] != (1, 1, 1):
            raise ValueError('Hueso H3D con escala de reposo: compensación sin comprobar')
        bones.append({'name': bch.string(address + 92), 'parent': parent, 'parent_name': bones[parent]['name'] if parent >= 0 else '', 'flags': 0,
                      'scale': values[:3], 'rotation': values[3:6], 'translation': values[6:9], 'inverse': values[9:21]})
    world = gfanim.world_matrices(bones)
    for matrix, bone in zip(world, bones):
        if np.abs(np.linalg.inv(matrix)[:3] - np.reshape(bone['inverse'], (3, 4))).max() > 0.2:
            raise ValueError(f"El reposo de {bone['name']} no casa con su matriz inversa")
    return bones


def read_model(data):
    """(huesos, mallas, materiales, estados, metadatos, imágenes) del único modelo de un BCH de personaje."""
    bch = Bch(data)
    model, = bch.table(MODELS)
    tables = lookup_tables(bch)
    images = dict(texture(bch, address) for address in bch.table(TEXTURES))
    base, order = bch.pointer(model + 0x34), []
    units, states, metas = {}, {}, {}
    for i in range(bch.u32(model + 0x38)):
        name, units[name], states[name], metas[name] = material(bch, base + 44 * i, tables)
        order.append(name)
        # Casi todos los materiales piden prueba de alfa (mayor que 0) aunque su textura sea opaca: sin huecos que recortar son opacos,
        # y el render les dibuja el contorno como a los demás.
        base_image = images[units[name][0]['name']]
        if states[name]['alphaMode'] == 'MASK' and base_image.getextrema()[3][0] == 255:
            states[name].update(alphaMode='OPAQUE', alphaCutoff=None)
        # La consola mezcla sobre una escena opaca y su alfa final no importa; en un sprite, los cristales sobre la cara dejarían ver el
        # fondo. Con ONE en el alfa de origen, lo translúcido sobre algo opaco sigue siendo opaco.
        if states[name]['alphaMode'] == 'BLEND' and states[name]['blendFactors'] == [6, 7, 6, 7]:
            states[name]['blendFactors'] = [6, 7, 1, 7]
    nodes = bch.pointer(model + 0x8c)
    node_names = [bch.string(nodes + 12 * (i + 1) + 8) for i in range(bch.u32(model + 0x88))]
    meshes, base = [], bch.pointer(model + 0x40)
    for i in range(bch.u32(model + 0x44)):
        address = base + 56 * i
        node = struct.unpack_from('<H', bch.data, address + 4)[0]
        meshes.append({'name': node_names[node], 'submeshes': mesh_submeshes(bch, address, order)})
    return skeleton(bch, model), meshes, units, states, metas, images


def motion_pack(data):
    """(nombres de hueso, [datos GF1Motion o vacío por ranura]) del primer bloque de un contenedor `BS`."""
    if data[:2] != b'BS':
        raise ValueError('No es un paquete de animaciones de 6.ª generación')
    start, end = struct.unpack_from('<2I', data, 4)
    pack = data[start:end]
    count, = struct.unpack_from('<I', pack)
    offsets = struct.unpack_from(f'<{count}I', pack, 4)
    present = sorted(offset for offset in offsets if offset)
    ends = dict(zip(present, present[1:] + [len(pack)]))
    slots = [pack[offset:ends[offset]] if offset else b'' for offset in offsets]
    bones = slots[0]
    total, = struct.unpack_from('<I', bones)
    # El hueso 0 es el origen y no tiene nombre; los demás van en orden, terminados en cero, a partir de la cadera.
    names, pos = ['Origin'], bones.index(b'Waist\0')
    while len(names) < total:
        stop = bones.index(b'\0', pos)
        names.append(bones[pos:stop].decode())
        pos = stop + 1
    return names, slots[1:]


CONSTANTS = {0: 0.0, 2: math.pi / 2, 3: math.pi, 4: -math.pi / 2}


def motion(data, names):
    """GF1Motion: nueve curvas por hueso (traslación, rotación Euler y escala) descritas con códigos de tres bits.

    Códigos: 0 cero, 1 grupo xyz sin animar, 2/3/4 π/2, π y −π/2, 5 constante, 6 claves lineales y 7 claves Hermite. Los fotogramas de
    las curvas con claves van antes que los valores, sin el primero (0) ni el último.
    """
    r = gfanim.Reader(data)
    count, frames = r.read('2H')
    codes = []
    while len(codes) < count:
        a, b, c = r.read('3B')
        word = a | b << 8 | c << 16
        codes += [word >> 3 * i & 7 for i in range(8)]
    codes = codes[:count]
    wide = 'H' if frames > 255 else 'B'
    if wide == 'H':
        r.pos += r.pos & 1
    times = []
    for _ in range(sum(code > 5 for code in codes)):
        keys = [0, *(r.read(wide) for _ in range(r.read(wide))), frames]
        if keys != sorted(set(keys)):
            raise ValueError('Fotogramas GF1Motion desordenados')
        times.append(keys)
    r.align()
    if codes[:2] != [0, 0]:
        raise ValueError('Cabecera GF1Motion desconocida')
    curves, keyed = [], iter(times)
    for code in codes[2:]:
        if code == 1:
            if len(curves) % 3:
                raise ValueError('Salto GF1Motion a mitad de un grupo')
            curves += [None] * 3
        elif code in CONSTANTS:
            curves.append([(0, CONSTANTS[code], 0)])
        elif code == 5:
            curves.append([(0, r.read('f'), 0)])
        else:
            keys = next(keyed)
            if code == 6:
                values = [r.read('f') for _ in keys]
                # Una recta entre claves es la Hermite con la pendiente del tramo; se muestrea aquí para no tocar `gfanim.sample`.
                curves.append([(f, float(np.interp(f, keys, values)), 0) for f in range(frames + 1)])
            else:
                # Las pendientes vienen por segundo; `gfanim.sample` las espera por fotograma (30 Hz).
                curves.append([(key, value, slope / 30) for key, (value, slope) in ((key, r.read('2f')) for key in keys)])
    if len(curves) != 9 * len(names):
        raise ValueError(f'GF1Motion describe {len(curves) / 9} huesos y el esqueleto tiene {len(names)}')
    if any(data[r.pos:]) and len(data) - r.pos >= 128:
        raise ValueError('Sobran datos en GF1Motion')
    tracks = {}
    for i, name in enumerate(names):
        translation, rotation, scale = (curves[9 * i + 3 * k:9 * i + 3 * k + 3] for k in range(3))
        tracks[name] = {'curves': [*scale, *rotation, *translation], 'axis_angle': False}
    return {'frames': frames, 'loop': False, 'tracks': tracks, 'material_tracks': {}, 'visibility': {}}


# Huesos que mueve la respiración: solo tronco y cabeza, para que los pies y las manos apoyadas sigan en su sitio.
BREATHING = ('Spine2', 'Spine3', 'Neck', 'Head', 'LShoulder', 'RShoulder')


def quaternion_product(a, b):
    x, y, z, w = a
    X, Y, Z, W = b
    return [w*X + x*W + y*Z - z*Y, w*Y - x*Z + y*W + z*X, w*Z + x*Y - y*X + z*W, w*W - x*X - y*Y - z*Z]


def rotation_vector(q):
    """Eje por medio ángulo, como guarda Game Freak los giros `axis_angle` (`gfanim.quaternion`)."""
    q = np.array(q) if q[3] >= 0 else -np.array(q)
    sine = float(np.linalg.norm(q[:3]))
    return (q[:3] / sine * math.atan2(sine, q[3])).tolist() if sine > 1e-9 else [0.0, 0.0, 0.0]


def standing(bones, presentation, frame, yaw, breath_bones, breath):
    """Espera en bucle: la postura de ROZA en `frame`, girada `yaw` radianes, con la respiración de una espera de USUM.

    ROZA no trae espera de entrenador en combate (solo presentación, lanzamiento y derrota). Los dos esqueletos comparten nombres y ejes
    de tronco y cabeza: se copia el giro de cada hueso respecto al primer fotograma, no su postura.
    """
    if not breath['loop']:
        raise ValueError('La respiración debe ser un bucle')
    pose = gfanim.pose_at(bones, presentation, frame)
    turn = [0, math.sin(yaw / 2), 0, math.cos(yaw / 2)]
    translation, rotation, scale = pose['Origin']
    c, s = math.cos(yaw), math.sin(yaw)
    x, y, z = translation
    pose['Origin'] = ([c * x + s * z, y, c * z - s * x], quaternion_product(turn, rotation), scale)
    frames = breath['frames']
    samples = [gfanim.pose_at(breath_bones, breath, f) for f in range(frames + 1)]
    tracks = {}
    for name, (translation, rotation, scale) in pose.items():
        curves = [[(0, v, 0)] for v in (*scale, *rotation_vector(rotation), *translation)]
        if name in BREATHING:
            x, y, z, w = samples[0][name][1]
            turns = [rotation_vector(quaternion_product(rotation, quaternion_product([-x, -y, -z, w], sample[name][1]))) for sample in samples]
            for axis in range(3):
                curves[3 + axis] = [(f, turn[axis], 0) for f, turn in enumerate(turns)]
        tracks[name] = {'curves': curves, 'axis_angle': True}
    return {'frames': frames, 'loop': True, 'tracks': tracks, 'material_tracks': {}, 'visibility': {}}


SILHOUETTE = 0.6  # grosor del contorno, en unidades del modelo: el mismo que el casco de los de USUM


def animated_gltf(model, motions, slot, frame, yaw, breath_bones, breath):
    """glTF de un entrenador de ROZA en espera, con la postura del `frame` de la ranura `slot` (la 0 del paquete es el esqueleto)."""
    bones, meshes, units, states, metas, images = read_model(model)
    names, slots = motion_pack(motions)
    if not slots[slot - 1]:
        raise ValueError(f'Animación ausente en la ranura {slot}')
    animation = standing(bones, motion(slots[slot - 1], names), frame, yaw, breath_bones, breath)
    gltf = gfmodel.build_gltf(meshes, units, states, metas, images)
    for entry in gltf['materials']:
        # Contorno solo de silueta, igual en toda la figura. Con el casco normal, que `EdgeType` quita del pelo y hay que quitar de la
        # cara (asoma por los labios), la mano de Magno quedaba enmarcada en negro sobre una cabeza sin contorno.
        entry['extras']['gfSilhouetteOutline'] = SILHOUETTE
    return gfanim.animate_gltf(gltf, bones, meshes, animation)
