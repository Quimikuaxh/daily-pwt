"""Layouts de interfaz de 3DS (BFLYT, versión 7) y su composición en una imagen (Daily Battle Tree, DEC-114).

Lee el árbol de paneles de un layout (paneles, imágenes, partes que incrustan otros layouts, ventanas y textos) y lo compone con Pillow
en su estado por defecto, sin animaciones: cada imagen con su recorte de textura (coordenadas del panel), su tamaño, su posición respecto
al padre y su transparencia. Los textos no se pintan: los pone la interfaz en español. Sirve para las maquetas y para recortar las
piezas que se versionan con su tamaño y posición reales.
"""
import struct

ORIGIN_X = {0: 'center', 1: 'left', 2: 'right'}
ORIGIN_Y = {0: 'center', 1: 'top', 2: 'bottom'}


def _string(data, offset):
    end = data.index(b'\0', offset)
    return data[offset:end].decode('utf-8', errors='replace')


class Pane:
    def __init__(self, kind, data, offset):
        body = offset + 8
        self.kind = kind
        self.flags, origin, self.alpha, _scale = data[body:body + 4]
        self.visible = bool(self.flags & 1)
        self.origin = origin
        self.name = data[body + 4:body + 28].split(b'\0')[0].decode(errors='replace')
        self.translate = struct.unpack('<3f', data[body + 36:body + 48])
        self.rotate = struct.unpack('<3f', data[body + 48:body + 60])
        self.scale = struct.unpack('<2f', data[body + 60:body + 68])
        self.size = struct.unpack('<2f', data[body + 68:body + 76])
        self.children = []
        self.material = None
        self.texcoords = None
        self.vertex_colors = None
        self.part = None
        rest = body + 76
        if kind == 'pic1':
            self.vertex_colors = [tuple(data[rest + i * 4:rest + i * 4 + 4]) for i in range(4)]
            self.material, count = struct.unpack('<HB', data[rest + 16:rest + 19])
            self.texcoords = [struct.unpack('<8f', data[rest + 20 + i * 32:rest + 52 + i * 32]) for i in range(count)]
        elif kind == 'wnd1':
            self.material = None  # las ventanas se componen con sus materiales de marco; no hacen falta en las maquetas
        elif kind == 'prt1':
            prop_count = struct.unpack('<I', data[rest:rest + 4])[0]
            # Nombre del layout de la parte: cadena tras las propiedades (cada una de 0x28 bytes) y la escala de la parte.
            name_offset = rest + 4 + 8 + prop_count * 0x28
            self.part = _string(data, name_offset)

    @property
    def origin_x(self):
        return ORIGIN_X.get(self.origin & 3, 'center')

    @property
    def origin_y(self):
        return ORIGIN_Y.get((self.origin >> 2) & 3, 'center')


class Layout:
    def __init__(self, data):
        if data[:4] != b'FLYT':
            raise ValueError('No es un BFLYT')
        header_size = struct.unpack('<H', data[6:8])[0]
        self.textures, self.materials, self.root = [], [], None
        stack, last, pos = [], None, header_size
        while pos + 8 <= len(data):
            kind = data[pos:pos + 4].decode(errors='replace')
            size = struct.unpack('<I', data[pos + 4:pos + 8])[0]
            if size == 0:
                break
            if kind == 'lyt1':
                self.width, self.height = struct.unpack('<2f', data[pos + 12:pos + 20])
            elif kind == 'txl1':
                count = struct.unpack('<H', data[pos + 8:pos + 10])[0]
                offsets = struct.unpack(f'<{count}I', data[pos + 12:pos + 12 + 4 * count])
                self.textures = [_string(data, pos + 12 + o) for o in offsets]
            elif kind == 'mat1':
                count = struct.unpack('<H', data[pos + 8:pos + 10])[0]
                offsets = struct.unpack(f'<{count}I', data[pos + 12:pos + 12 + 4 * count])
                self.materials = [self._material(data, pos + o) for o in offsets]
            elif kind in ('pan1', 'pic1', 'prt1', 'wnd1', 'txt1', 'bnd1'):
                pane = Pane(kind, data, pos)
                if stack:
                    stack[-1].children.append(pane)
                else:
                    self.root = pane
                last = pane
            elif kind == 'pas1':
                stack.append(last)
            elif kind == 'pae1':
                stack.pop()
            pos += size

    def _material(self, data, offset):
        """Nombre, texturas (índice en `txl1`) y transformaciones de coordenadas (traslación, rotación, escala) de un material.

        Versión 7 de 3DS: nombre de 0x1C bytes, color negro y blanco (RGBA), opciones en +0x24 (bits 0-1 número de texturas, 2-3 número
        de transformaciones) y desde +0x28 las texturas (índice u16 y dos bytes de repetición) y las transformaciones (5 floats).
        """
        name = data[offset:offset + 0x1c].split(b'\0')[0].decode(errors='replace')
        flags = struct.unpack('<I', data[offset + 0x24:offset + 0x28])[0]
        texmaps, srts = flags & 3, (flags >> 2) & 3
        pos = offset + 0x28
        textures = []
        for _ in range(texmaps):
            index = struct.unpack('<H', data[pos:pos + 2])[0]
            textures.append(self.textures[index] if index < len(self.textures) else None)
            pos += 4
        transforms = []
        for _ in range(srts):
            tx, ty, rotate, sx, sy = struct.unpack('<5f', data[pos:pos + 20])
            transforms.append({'translate': (tx, ty), 'rotate': rotate, 'scale': (sx, sy)})
            pos += 20
        return {'name': name, 'textures': textures, 'transforms': transforms}

    def walk(self, pane=None, depth=0):
        pane = pane or self.root
        yield depth, pane
        for child in pane.children:
            yield from self.walk(child, depth + 1)
