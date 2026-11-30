"""Esqueleto y curvas de Game Freak; offsets y límites en docs/ARBOL-MODELOS.md.

No aproxima curvas desconocidas: un formato sin comprobar debe detener la extracción.
"""
import base64
import math
import struct

import numpy as np

import gfmodel


class Reader:
    """Cursor acotado para que un desplazamiento erróneo no produzca una pose plausible."""
    def __init__(self, data, pos=0):
        self.data, self.pos = data, pos

    def read(self, fmt):
        size = struct.calcsize('<' + fmt)
        if self.pos + size > len(self.data):
            raise ValueError('Lectura fuera de la sección de Game Freak')
        values = struct.unpack_from('<' + fmt, self.data, self.pos)
        self.pos += size
        return values[0] if len(values) == 1 else values

    def string(self):
        length = self.read('B')
        return bytes(self.read(f'{length}s')).decode('utf-8')

    def align(self):
        self.pos = (self.pos + 3) & ~3


def sections(model):
    """Secciones del GFModel, con sus direcciones respecto al modelo."""
    if model[:4] != b'\x17\x21\x12\x15':
        raise ValueError('No es un GFModel')
    pos = 16
    for _ in range(struct.unpack_from('<I', model, 4)[0]):
        length = struct.unpack_from('<I', model, pos + 8)[0]
        if pos + 16 + length > len(model):
            raise ValueError('Sección GFModel truncada')
        yield model[pos:pos + 8].rstrip(b'\0'), pos
        pos += 16 + length


def skeleton(model):
    """Huesos: nombre, padre, flags y S/R/T de reposo (Euler XYZ en radianes)."""
    start = next(pos for name, pos in sections(model) if name == b'gfmodel')
    r = Reader(model, start + 16)
    for _ in range(4):
        count = r.read('I')
        r.pos += count * 68
    transform = np.array(struct.unpack_from('<16f', model, r.pos + 32)).reshape(4, 4)
    if not np.allclose(transform, np.eye(4), atol=1e-6):
        raise ValueError('La transformación global del modelo no es identidad')
    # Dos Vector4, matriz 4x4 y bloque de parámetros antes del contador de huesos.
    r.pos += 0x80
    count = r.read('I')
    r.pos += 12
    bones = []
    for _ in range(count):
        name, parent, flags = r.string(), r.string(), r.read('B')
        scale, rotation, translation = r.read('3f'), r.read('3f'), r.read('3f')
        bones.append(dict(name=name, parent_name=parent, flags=flags, scale=scale, rotation=rotation, translation=translation))
    names = {bone['name']: i for i, bone in enumerate(bones)}
    if len(names) != len(bones):
        raise ValueError('Nombres de hueso duplicados')
    for bone in bones:
        parent = bone['parent_name']
        if parent and parent not in names:
            raise ValueError(f'Padre desconocido: {parent}')
        bone['parent'] = names.get(parent, -1)
    return bones


def quaternion(euler, axis_angle=False):
    """Euler XYZ (Rz·Ry·Rx) o vector logarítmico de cuaternión de GFMotion."""
    if axis_angle:
        angle = math.sqrt(sum(v * v for v in euler))
        factor = math.sin(angle) / angle if angle else 1
        return [*(v * factor for v in euler), math.cos(angle)]
    x, y, z = (v / 2 for v in euler)
    sx, sy, sz, cx, cy, cz = math.sin(x), math.sin(y), math.sin(z), math.cos(x), math.cos(y), math.cos(z)
    return [sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz,
            cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz]


def matrix(translation, rotation, scale):
    """Matriz TRS con vectores columna, como glTF."""
    x, y, z, w = rotation
    m = np.eye(4)
    m[:3, :3] = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                          [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                          [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]) @ np.diag(scale)
    m[:3, 3] = translation
    return m


def world_matrices(bones, poses=None):
    """Resuelve padres con detección de ciclos; no presupone el orden del fichero."""
    result, visiting = {}, set()
    def visit(i):
        if i in visiting:
            raise ValueError('Ciclo en el esqueleto')
        if i not in result:
            visiting.add(i)
            b = bones[i]
            pose = poses.get(b['name']) if poses else None
            local = matrix(*pose) if pose else matrix(b['translation'], quaternion(b['rotation']), b['scale'])
            if b['flags'] & 1 and b['parent'] >= 0:
                parent = bones[b['parent']]
                parent_pose = poses.get(parent['name']) if poses else None
                parent_scale = np.array(parent_pose[2] if parent_pose else parent['scale'])
                if np.any(np.abs(parent_scale) < 1e-8):
                    raise ValueError('Escala cero en el padre de un hueso compensado')
                local[:3, :3] = np.diag(1 / parent_scale) @ local[:3, :3]
            result[i] = visit(b['parent']) @ local if b['parent'] >= 0 else local
            visiting.remove(i)
        return result[i]
    return np.array([visit(i) for i in range(len(bones))])


def curve(r, kind, frames):
    """Claves (fotograma, valor, tangente); 0 conserva reposo y 1/2 son 0/1."""
    if kind == 0:
        return None
    if kind in (1, 2, 3):
        return [(0, r.read('f') if kind == 3 else float(kind - 1), 0)]
    if kind not in (4, 5):
        raise ValueError(f'Tipo de curva desconocido: {kind}')
    count = r.read('I')
    times = [r.read('H' if frames > 255 else 'B') for _ in range(count)]
    r.align()
    if kind == 4:
        vs, vo, ss, so = r.read('4f')
        values = [(r.read('H') / 65535 * vs + vo, r.read('H') / 65535 * ss + so) for _ in times]
    else:
        values = [r.read('2f') for _ in times]
    if not times or times != sorted(set(times)) or times[-1] > frames:
        raise ValueError('Tiempos de curva inválidos')
    return [(t, v, s) for t, (v, s) in zip(times, values)]


def motion(data):
    """GFMotion v6: metadatos (sección 0) y curvas esqueléticas (sección 1)."""
    r = Reader(data)
    if r.read('I') != 0x60000:
        raise ValueError('No es GFMotion v6')
    count = r.read('I')
    table = [r.read('3I') for _ in range(count)]
    entries = {kind: (offset, length) for kind, length, offset in table}
    if 0 not in entries:
        raise ValueError('Animación sin metadatos')
    r.pos = entries[0][0]
    frames, flags = r.read('2I')
    if 1 not in entries and not (flags & 0x10000 and 6 in entries):
        raise ValueError('Animación sin esqueleto ni marca de pose estática')
    r.pos = entries[1][0] if 1 in entries else 0
    bone_count, names_length = r.read('2I') if 1 in entries else (0, 0)
    end_names = r.pos + names_length
    names = [r.string() for _ in range(bone_count)]
    r.pos = end_names
    tracks = {}
    for name in names:
        bits, length = r.read('2I')
        end = r.pos + length
        curves = [curve(r, bits >> (i * 3) & 7, frames) for i in range(9)]
        if r.pos != end:
            raise ValueError(f'Longitud de curvas incorrecta en {name}: {r.pos:#x} != {end:#x}')
        tracks[name] = {'curves': curves, 'axis_angle': not bool(bits & 0x80000000)}
    material_tracks = {}
    if 3 in entries:
        offset, length = entries[3]
        r.pos = offset
        count, names_length = r.read('2I')
        units_per_material = [r.read('I') for _ in range(count)]
        end_names = r.pos + names_length
        names = [r.string() for _ in range(count)]
        r.pos = end_names
        for name, units in zip(names, units_per_material):
            material_tracks[name] = []
            for _ in range(units):
                unit, bits, payload_length = r.read('3I')
                end = r.pos + payload_length
                curves = [curve(r, bits >> (i * 3) & 7, frames) for i in range(5)]
                if r.pos != end:
                    raise ValueError(f'Longitud UV incorrecta en {name}')
                material_tracks[name].append(dict(unit=unit, curves=curves))
        if r.pos != offset + length:
            raise ValueError('Longitud de sección UV incorrecta')
    visibility = {}
    if 6 in entries:
        offset, length = entries[6]
        r.pos = offset
        count, names_length = r.read('2I')
        end_names = r.pos + names_length
        names = [r.string() for _ in range(count)]
        if r.pos > end_names:
            raise ValueError('Nombres de visibilidad fuera de sección')
        r.pos = end_names
        stride = (frames + 1 + 7) // 8
        if (r.pos + count * stride + 3) & ~3 != offset + length:
            raise ValueError('Longitud de visibilidad incorrecta')
        for name in names:
            bits = r.read(f'{stride}s')
            visibility[name] = [bool(bits[f // 8] & (1 << (f % 8))) for f in range(frames + 1)]
    return dict(frames=frames, loop=bool(flags & 1), tracks=tracks, material_tracks=material_tracks,
                visibility=visibility)


def sample(keys, frame, default):
    """Interpolación Hermite con tangentes expresadas por fotograma."""
    if keys is None:
        return default
    if frame <= keys[0][0]:
        return keys[0][1]
    for (t0, v0, s0), (t1, v1, s1) in zip(keys, keys[1:]):
        if frame <= t1:
            u = (frame - t0) / (t1 - t0)
            return (2*u**3-3*u*u+1)*v0 + (u**3-2*u*u+u)*(t1-t0)*s0 + (-2*u**3+3*u*u)*v1 + (u**3-u*u)*(t1-t0)*s1
    return keys[-1][1]


def pose_at(bones, animation, frame):
    """Pose local completa; los canales ausentes conservan el reposo."""
    poses = {}
    for b in bones:
        track = animation['tracks'].get(b['name'])
        if not track:
            continue
        rotation = b['rotation']
        if track['axis_angle']:
            q = quaternion(rotation)
            angle = math.acos(max(-1, min(1, q[3])))
            sine = math.sin(angle)
            rotation = [v * angle / sine for v in q[:3]] if abs(sine) > 1e-8 else [0, 0, 0]
        defaults = [*b['scale'], *rotation, *b['translation']]
        vals = [sample(c, frame, d) for c, d in zip(track['curves'], defaults)]
        poses[b['name']] = (vals[6:9], quaternion(vals[3:6], track['axis_angle']), vals[:3])
    return poses


def model_pack(model, textures, shaders=()):
    """Envuelve las partes PC en el GFModelPack que ya consume el conversor de escenario."""
    parts = [('model', model), *[('texture', t) for t in textures], *[('fsh', s) for s in shaders]]
    header = bytearray(struct.pack('<6I', 0x10000, 1, len(textures), 0, 0, len(shaders)) + bytes(4 * len(parts)))
    pointers = []
    for i, (_kind, _part) in enumerate(parts):
        pointers.append(len(header))
        name = f'parte{i}'.encode()
        header.extend(bytes([len(name)]) + name + bytes(4))
    for pointer, (_kind, part) in zip(pointers, parts):
        header.extend(bytes(-len(header) % 16))
        struct.pack_into('<I', header, pointer + 1 + header[pointer], len(header))
        header.extend(part)
    struct.pack_into(f'<{len(pointers)}I', header, 24, *pointers)
    return bytes(header)


# Shared PICA attributes: skinning and color extraction must use the same decoder.
float24 = gfmodel.float24
fixed_attributes = gfmodel.fixed_attributes


def vertex_skin(submesh, bone_count):
    """Mapea índices locales de submalla a índices del skin y normaliza pesos PICA."""
    writes = gfmodel.pica(submesh['enable'])
    attrs, stride = gfmodel.vertex_attributes(writes)
    columns = {a['register']: np.array([struct.unpack_from(f"<{a['components']}{a['kind']}", submesh['vbuf'], i * stride + a['offset'])
                                      for i in range(submesh['vertices'])]) for a in attrs}
    for register, value in fixed_attributes(writes).items():
        columns[register] = np.tile(value, (submesh['vertices'], 1))
    if 7 not in columns:
        raise ValueError('Submalla sin índices de hueso')
    local = columns[7].astype(int)
    local[local == -1] = 255
    weights = columns.get(8)
    if weights is None:
        # Las submallas rígidas omiten pesos, pero conservan un único índice válido.
        if np.any(np.sum(local != 255, axis=1) != 1):
            raise ValueError('Faltan pesos en una submalla con varias influencias')
        weights = (local != 255).astype(float)
    else:
        weights = weights.astype(float)
    if local.shape[1] > 4 or weights.shape != local.shape:
        raise ValueError('Formato de influencias no soportado')
    joints = np.zeros((len(local), 4), dtype=np.uint16)
    padded = np.zeros((len(local), 4))
    for i in range(local.shape[1]):
        valid = local[:, i] != 255
        if np.any((~valid) & (weights[:, i] != 0)):
            raise ValueError('Peso no nulo en un índice de relleno')
        indices = local[valid, i]
        if np.any(indices >= len(submesh['bones'])) or np.any(indices < 0):
            raise ValueError('Índice de hueso fuera de la tabla de submalla')
        mapped = np.array(submesh['bones'])[indices]
        if np.any(mapped >= bone_count):
            raise ValueError('Índice de hueso fuera del esqueleto')
        joints[valid, i] = mapped
        padded[valid, i] = weights[valid, i]
    totals = padded.sum(axis=1)
    if np.any(totals <= 0) or np.any(padded < 0):
        raise ValueError('Pesos vacíos o negativos')
    # PICA almacena pesos byte con redondeo: dividir por la suma evita deriva al mezclar matrices.
    padded /= totals[:, None]
    return columns[0], joints, padded


def dogars_effect_loop(idle, effect):
    """Superpone el bucle de gas al reposo; conserva los dos periodos originales."""
    if not idle['loop'] or not effect['loop'] or min(idle['frames'], effect['frames']) <= 0:
        raise ValueError('El gas requiere dos bucles positivos')
    from copy import deepcopy
    result = deepcopy(idle)
    frames = math.lcm(idle['frames'], effect['frames'])
    result['frames'] = frames
    # Only missing bones belong to the effect (FeelerX/Y in the ROM). Keep
    # the ordinary body motion; do not replace it with a secondary expression.
    for name in set(idle['tracks']) | set(effect['tracks']):
        src = idle if name in idle['tracks'] else effect
        track = deepcopy(src['tracks'][name])
        track['curves'] = [None if c is None else
                           [(f, sample(c, f % src['frames'], 0), 0) for f in range(frames + 1)]
                           for c in track['curves']]
        result['tracks'][name] = track
    result['animated_materials'] = list(effect['material_tracks'])
    for name, tracks in effect['material_tracks'].items():
        result['material_tracks'][name] = deepcopy(tracks)
        for track in result['material_tracks'][name]:
            track['curves'] = [None if c is None else
                               [(f, sample(c, f % effect['frames'], 0), 0) for f in range(frames + 1)]
                               for c in track['curves']]
    for name in set(idle['visibility']) | set(effect['visibility']):
        src = effect if name in effect['visibility'] else idle
        result['visibility'][name] = [src['visibility'][name][f % src['frames']] for f in range(frames + 1)]
    return result


def apply_material_motion(gltf, animation):
    """Apply frame-zero UVs and identify trainer expression surfaces from ROM data."""
    for mat in gltf['materials']:
        tracks = animation.get('material_tracks', {}).get(mat['name'], [])
        for track in tracks:
            unit = next(u for u in mat['extras']['textureUnits'] if u['unit'] == track['unit'])
            defaults = [*unit['scale'], unit['rotation'], *unit['translation']]
            values = [sample(c, 0, d) for c, d in zip(track['curves'], defaults)]
            unit.update(scale=values[:2], rotation=values[2], translation=values[3:])
            unit['matrix'] = gfmodel.uv_transform(unit)
            if mat['name'] in animation.get('animated_materials', []):
                matrices = []
                for frame in range(animation['frames'] + 1):
                    v = [sample(c, frame, d) for c, d in zip(track['curves'], defaults)]
                    matrices.append(gfmodel.uv_transform(dict(scale=v[:2], rotation=v[2], translation=v[3:])))
                unit['gfUvAnimation'] = matrices
            if track['unit'] == 0 and 'baseColorTexture' in mat['pbrMetallicRoughness']:
                mat['pbrMetallicRoughness']['baseColorTexture']['extensions']['KHR_texture_transform'] = {
                    'scale': unit['scale'], 'offset': [unit['matrix'][2], unit['matrix'][5]], 'rotation': -unit['rotation']}
        if tracks:
            mat['extras']['expression'] = ('espera: bucle UV de efecto a 30 Hz' if
                                         mat['name'] in animation.get('animated_materials', []) else
                                         'espera: fotograma UV 0 (neutra, sin animar expresiones)')
        # Trainer expressions are not always named Mouth: Kukui animates BodyB.
        # Blasco's standing has no material section; his Eye atlas still identifies
        # both expression surfaces. Do not classify Pokemon effects as faces.
        units = mat['extras']['textureUnits']
        trainer = any(u['name'].startswith('tr') and u['name'][2:6].isdigit() for u in units)
        expression_track = any(t['unit'] == 0 for t in tracks) and mat['name'] not in animation.get('animated_materials', [])
        if trainer and (expression_track or any(u['name'].endswith('_Eye.tga') for u in units)):
            mat['extras']['gfExpressionSurface'] = True


def animated_gltf(pack, animation):
    """glTF incrustado con skin y espera muestreada a 30 Hz; devuelve también la validación."""
    model_address = next(a for k, _, a in gfmodel.pack_entries(pack) if k == 'model')
    model = pack[model_address:]
    bones = skeleton(model)
    names = {b['name'] for b in bones}
    unknown = set(animation['tracks']) - names
    if unknown:
        raise ValueError(f'La animación refiere huesos desconocidos: {sorted(unknown)}')
    if animation['frames'] <= 0 or not animation['loop']:
        raise ValueError('La espera debe tener duración positiva y marca de bucle')
    gltf = gfmodel.to_gltf(pack)
    visibility = animation.get('visibility', {})
    for node in gltf['nodes']:
        name = node['name']
        # La optimización de GF fusiona CoreSkin con el nombre del material.
        if name in ('Body11_OptMesh', 'Body00_OptMesh') and 'pm0824_11_CoreSkin' in visibility:
            name = 'pm0824_11_CoreSkin'
        if name in visibility:
            node.setdefault('extras', {})['gfVisibility'] = visibility[name]
    apply_material_motion(gltf, animation)
    blob = bytearray(base64.b64decode(gltf['buffers'][0]['uri'].split(',')[1]))

    def add(values, kind, component=5126, target=None):
        array = np.asarray(values, dtype='<f4' if component == 5126 else '<u2')
        payload = array.tobytes()
        blob.extend(bytes(-len(blob) % 4))
        view = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(payload)}
        if target:
            view['target'] = target
        gltf['bufferViews'].append(view)
        blob.extend(payload)
        acc = {'bufferView': len(gltf['bufferViews']) - 1, 'componentType': component, 'count': len(array), 'type': kind}
        if kind == 'SCALAR':
            acc.update(min=[float(array.min())], max=[float(array.max())])
        gltf['accessors'].append(acc)
        return len(gltf['accessors']) - 1

    bind = world_matrices(bones)
    inverse = np.linalg.inv(bind)
    first_bone = len(gltf['nodes'])
    mesh_nodes = list(gltf['scenes'][0]['nodes'])
    for b in bones:
        gltf['nodes'].append({'name': b['name'], 'translation': list(b['translation']),
                              'rotation': quaternion(b['rotation']), 'scale': list(b['scale'])})
    translation_nodes = {i: first_bone + i for i in range(len(bones))}
    compensation_nodes = {}
    for i, b in enumerate(bones):
        if b['flags'] & 1 and b['parent'] >= 0:
            # T·inversa(escalaPadre)·R·S necesita nodos auxiliares: un único TRS introduciría cizalla.
            translate_node = len(gltf['nodes'])
            inverse_node = translate_node + 1
            gltf['nodes'].append({'name': b['name'] + '_traslacion', 'translation': list(b['translation']), 'children': [inverse_node]})
            gltf['nodes'].append({'name': b['name'] + '_compensacion', 'scale': (1 / np.array(bones[b['parent']]['scale'])).tolist(),
                                  'children': [first_bone + i]})
            gltf['nodes'][first_bone + i]['translation'] = [0, 0, 0]
            translation_nodes[i] = translate_node
            compensation_nodes[i] = inverse_node
    roots = []
    for i, b in enumerate(bones):
        if b['parent'] >= 0:
            gltf['nodes'][first_bone + b['parent']].setdefault('children', []).append(translation_nodes[i])
        else:
            roots.append(first_bone + i)
    # Un padre común mantiene el árbol de joints válido incluso si el formato trae varias raíces.
    root = len(gltf['nodes'])
    gltf['nodes'].append({'name': 'esqueleto', 'children': roots})
    gltf['scenes'][0]['nodes'].append(root)
    gltf['skins'] = [{'name': 'esqueleto', 'joints': list(range(first_bone, first_bone + len(bones))), 'skeleton': root,
                      'inverseBindMatrices': add(inverse.transpose(0, 2, 1).reshape(-1, 16), 'MAT4')}]
    for i in mesh_nodes:
        gltf['nodes'][i]['skin'] = 0
    geometry = []
    mesh_index = 0
    for kind, address in sections(model):
        if kind != b'mesh':
            continue
        source = gfmodel.mesh(model, address)
        for sub, primitive in zip(source['submeshes'], gltf['meshes'][mesh_index]['primitives']):
            positions, joints, weights = vertex_skin(sub, len(bones))
            primitive['attributes']['JOINTS_0'] = add(joints, 'VEC4', 5123, 34962)
            primitive['attributes']['WEIGHTS_0'] = add(weights, 'VEC4', target=34962)
            geometry.append((positions, joints, weights))
        mesh_index += 1
    frames = animation['frames']
    times = add(np.arange(frames + 1) / 30, 'SCALAR')
    poses = [pose_at(bones, animation, f) for f in range(frames + 1)]
    output = {'name': 'espera', 'samplers': [], 'channels': [], 'extras': {'loop': True, 'fps': 30}}
    for i, b in enumerate(bones):
        if b['name'] not in animation['tracks']:
            continue
        values = [p[b['name']] for p in poses]
        rotations = np.array([v[1] for v in values])
        for f in range(1, len(rotations)):
            if np.dot(rotations[f - 1], rotations[f]) < 0:
                rotations[f] *= -1
        for path, data, kind in [('translation', [v[0] for v in values], 'VEC3'), ('rotation', rotations, 'VEC4'),
                                 ('scale', [v[2] for v in values], 'VEC3')]:
            output['samplers'].append({'input': times, 'output': add(data, kind), 'interpolation': 'LINEAR'})
            node = translation_nodes[i] if path == 'translation' else first_bone + i
            output['channels'].append({'sampler': len(output['samplers']) - 1, 'target': {'node': node, 'path': path}})
    for i, node in compensation_nodes.items():
        parent = bones[bones[i]['parent']]
        if parent['name'] not in animation['tracks']:
            continue
        values = [1 / np.array(p[parent['name']][2]) for p in poses]
        if np.allclose(values, gltf['nodes'][node]['scale'], atol=1e-7, rtol=0):
            continue
        output['samplers'].append({'input': times, 'output': add(values, 'VEC3'), 'interpolation': 'LINEAR'})
        output['channels'].append({'sampler': len(output['samplers']) - 1, 'target': {'node': node, 'path': 'scale'}})
    if not output['channels']:
        # Las esperas estáticas siguen teniendo duración y bucle reales.
        output['samplers'].append({'input': times, 'output': add([[0, 0, 0]] * (frames + 1), 'VEC3'), 'interpolation': 'LINEAR'})
        output['channels'].append({'sampler': 0, 'target': {'node': root, 'path': 'translation'}})
    gltf['animations'] = [output]
    gltf['buffers'][0] = {'byteLength': len(blob), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(blob).decode()}

    def bounds(world):
        skin = world @ inverse
        points = []
        for positions, joints, weights in geometry:
            hom = np.column_stack((positions, np.ones(len(positions))))
            transformed = np.einsum('nvij,nj->nvi', skin[joints], hom)
            points.append((transformed * weights[:, :, None]).sum(axis=1)[:, :3])
        points = np.concatenate(points)
        if not np.isfinite(points).all():
            raise ValueError('Coordenadas no finitas en la pose')
        return [points.min(axis=0).tolist(), points.max(axis=0).tolist()]

    rest = bounds(bind)
    posed = bounds(world_matrices(bones, poses[0]))
    rest_size = np.ptp(rest, axis=0)
    all_bounds = [bounds(world_matrices(bones, pose)) for pose in poses]
    for box in all_bounds:
        size = np.ptp(box, axis=0)
        if np.any(size > max(rest_size) * 5) or max(size) < max(rest_size) * 0.05:
            raise ValueError('La caja animada tiene un tamaño desproporcionado')
    report = {'bones': len(bones), 'vertices': sum(len(p) for p, _, _ in geometry),
              'source_keys': sum(len(c) for t in animation['tracks'].values() for c in t['curves'] if c),
              'keys': len(output['channels']) * (frames + 1), 'duration': frames / 30,
              'rest_bounds': rest, 'frame0_bounds': posed,
              'weight_error': max(float(np.abs(w.astype(np.float32).astype(float).sum(axis=1) - 1).max()) for _, _, w in geometry),
              'validated_frames': len(poses)}
    gltf['extras'] = {'validation': report}
    return gltf, report
