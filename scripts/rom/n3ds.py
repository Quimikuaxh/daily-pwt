"""Lectura de una ROM de 3DS descifrada (`NoCrypto`) para sacar gráficos de la interfaz (Daily Battle Tree, docs/ARBOL-BATALLA.md).

Solo lee: no modifica la ROM ni la copia. Si la partición está cifrada, se detiene (no se descifra nada).

- `Rom(path)`: abre el `.3ds` (NCSD), localiza la partición 0 (NCCH) y su RomFS (IVFC, nivel 3) y lista sus ficheros.
- `garc(data)`: ficheros de un archivo GARC (los `a/x/y/z` de los juegos de 7.ª generación).
- `lz11(data)`: descomprime LZ11 (cabecera 0x11).
- `darc(data)`: ficheros de un archivo DARC (nombre → bytes), donde van los layouts y texturas de la interfaz.
- `bflim(data)`: decodifica una textura BFLIM a una imagen RGBA de Pillow.

Uso suelto: `python3 scripts/rom/n3ds.py ROM.3ds --extraer sound/pista.bcstm DESTINO` copia un fichero de la RomFS.
"""
import struct
import sys

MEDIA_UNIT = 0x200


class Rom:
    def __init__(self, path):
        self.file = open(path, 'rb')
        header = self._read(0, 0x200)
        if header[0x100:0x104] != b'NCSD':
            raise ValueError('No es una imagen .3ds (NCSD)')
        offset, _size = struct.unpack('<II', header[0x120:0x128])
        self.ncch = offset * MEDIA_UNIT
        ncch = self._read(self.ncch, 0x200)
        if ncch[0x100:0x104] != b'NCCH':
            raise ValueError('Partición 0 sin cabecera NCCH')
        if not ncch[0x18F] & 0x4:
            raise ValueError('La partición está cifrada: hace falta una ROM descifrada (NoCrypto); no se descifra')
        romfs_offset, romfs_size = struct.unpack('<II', ncch[0x1B0:0x1B8])
        self.romfs = self.ncch + romfs_offset * MEDIA_UNIT
        self._parse_romfs()

    def _read(self, offset, size):
        self.file.seek(offset)
        return self.file.read(size)

    def _parse_romfs(self):
        ivfc = self._read(self.romfs, 0x5C)
        if ivfc[:4] != b'IVFC':
            raise ValueError('RomFS sin cabecera IVFC')
        # Nivel 3: tras la cabecera IVFC (0x60 alineada a la tabla de hashes maestra) empieza en un bloque alineado.
        master_hash_size = struct.unpack('<I', ivfc[0x08:0x0C])[0]
        level3_block = 1 << struct.unpack('<I', ivfc[0x4C:0x50])[0]
        level3 = self.romfs + _align(0x60 + master_hash_size, level3_block)
        header = self._read(level3, 0x28)
        (_hsize, _dh_off, _dh_size, dir_off, dir_size, _fh_off, _fh_size, file_off, file_size, data_off) = struct.unpack('<IIIIIIIIII', header)
        self.dirs = self._read(level3 + dir_off, dir_size)
        self.files_meta = self._read(level3 + file_off, file_size)
        self.data = level3 + data_off
        self.files = {}
        self._walk_dir(0, '')

    def _walk_dir(self, offset, path):
        parent, sibling, child, first_file, _next_hash, name_len = struct.unpack('<IIIIII', self.dirs[offset:offset + 24])
        name = self.dirs[offset + 24:offset + 24 + name_len].decode('utf-16-le')
        here = f'{path}/{name}' if offset else ''
        file = first_file
        while file != 0xFFFFFFFF:
            fparent, fsibling, data_offset, data_size, _fhash, fname_len = struct.unpack('<IIQQII', self.files_meta[file:file + 32])
            fname = self.files_meta[file + 32:file + 32 + fname_len].decode('utf-16-le')
            self.files[f'{here}/{fname}'.lstrip('/')] = (self.data + data_offset, data_size)
            file = fsibling
        sub = child
        while sub != 0xFFFFFFFF:
            self._walk_dir(sub, here)
            sub = struct.unpack('<I', self.dirs[sub + 4:sub + 8])[0]

    def read(self, path):
        offset, size = self.files[path]
        return self._read(offset, size)


def _align(value, alignment):
    return (value + alignment - 1) // alignment * alignment


def garc(data):
    """Ficheros de un GARC (versión 4 o 6), en orden; un fichero con varios subficheros devuelve el primero."""
    if data[:4] != b'CRAG':
        raise ValueError('No es un GARC')
    header_size = struct.unpack('<I', data[4:8])[0]
    data_offset = struct.unpack('<I', data[0x10:0x14])[0]
    pos = header_size
    # FATO
    assert data[pos:pos + 4] == b'OTAF', 'GARC sin FATO'
    fato_size, count = struct.unpack('<IH', data[pos + 4:pos + 10])
    pos += fato_size
    assert data[pos:pos + 4] == b'BTAF', 'GARC sin FATB'
    fatb_size = struct.unpack('<I', data[pos + 4:pos + 8])[0]
    entries = []
    cursor = pos + 12
    for _ in range(count):
        bits = struct.unpack('<I', data[cursor:cursor + 4])[0]
        cursor += 4
        subs = []
        for bit in range(32):
            if bits & (1 << bit):
                start, end, _length = struct.unpack('<III', data[cursor:cursor + 12])
                cursor += 12
                subs.append(data[data_offset + start:data_offset + end])
        entries.append(subs)
    return entries


def lz11(data):
    if data[0] != 0x11:
        raise ValueError('No es LZ11')
    size = data[1] | data[2] << 8 | data[3] << 16
    pos = 4
    if size == 0:
        size = struct.unpack('<I', data[4:8])[0]
        pos = 8
    out = bytearray()
    while len(out) < size:
        flags = data[pos]
        pos += 1
        for bit in range(8):
            if len(out) >= size:
                break
            if not flags & (0x80 >> bit):
                out.append(data[pos])
                pos += 1
                continue
            b = data[pos]
            indicator = b >> 4
            if indicator == 0:
                length = (((b & 0xF) << 4) | (data[pos + 1] >> 4)) + 0x11
                disp = (((data[pos + 1] & 0xF) << 8) | data[pos + 2]) + 1
                pos += 3
            elif indicator == 1:
                length = (((b & 0xF) << 12) | (data[pos + 1] << 4) | (data[pos + 2] >> 4)) + 0x111
                disp = (((data[pos + 2] & 0xF) << 8) | data[pos + 3]) + 1
                pos += 4
            else:
                length = indicator + 1
                disp = (((b & 0xF) << 8) | data[pos + 1]) + 1
                pos += 2
            for _ in range(length):
                out.append(out[-disp])
    return bytes(out)


def maybe_lz(data):
    if data[:1] == b'\x11':
        try:
            return lz11(data)
        except Exception:
            return data
    return data


def darc(data):
    """Ficheros de un DARC: ruta → bytes."""
    if data[:4] != b'darc':
        raise ValueError('No es un DARC')
    table_offset, table_size, _data_offset = struct.unpack('<III', data[0x14:0x20])
    root_end = struct.unpack('<I', data[table_offset + 8:table_offset + 12])[0]
    names_offset = table_offset + root_end * 12
    entries = [struct.unpack('<III', data[table_offset + i * 12:table_offset + i * 12 + 12]) for i in range(root_end)]

    def name_at(offset):
        start = names_offset + offset
        end = start
        while data[end:end + 2] != b'\x00\x00':
            end += 2
        return data[start:end].decode('utf-16-le')

    files = {}
    stack = []
    for index, (name_info, offset, size) in enumerate(entries):
        is_dir = name_info & 0x01000000
        name = name_at(name_info & 0x00FFFFFF)
        while stack and index >= stack[-1][1]:
            stack.pop()
        if is_dir:
            stack.append((name, size))
        else:
            path = '/'.join([part for part, _ in stack if part not in ('', '.')] + [name])
            files[path] = data[offset:offset + size]
    return files


# Formatos de textura de BFLIM (3DS).
_FORMATS = {0: 'L8', 1: 'A8', 2: 'LA4', 3: 'LA8', 4: 'HILO8', 5: 'RGB565', 6: 'RGB8', 7: 'RGBA5551', 8: 'RGBA4', 9: 'RGBA8', 10: 'ETC1', 11: 'ETC1A4', 12: 'L4', 13: 'A4'}


def bflim(data):
    """Decodifica una BFLIM (cabecera al final) a una imagen RGBA de Pillow, ya orientada."""
    imag = data.rfind(b'imag')
    if data[-0x28:-0x24] != b'FLIM' or imag < 0:
        raise ValueError('No es una BFLIM')
    from PIL import Image  # tras validar: el rechazo no necesita Pillow (la CI no lo instala)
    width, height, _align_, fmt = struct.unpack('<HHHB', data[imag + 8:imag + 15])
    swizzle = data[imag + 15]
    name = _FORMATS.get(fmt)
    if swizzle not in (4, 8):
        raise ValueError(f'Orientación de BFLIM no comprobada: {swizzle}')
    # Las texturas de interfaz de 3DS se guardan giradas (la pantalla de la consola va de lado): se leen con las dimensiones
    # intercambiadas y se enderezan. 4 y 8 son los dos modos que usa USUM, comprobados contra los rótulos legibles («Fight», «Pokémon»).
    pw, ph = _pow2(height), _pow2(width)
    image = Image.frombytes('RGBA', (pw, ph), bytes(_decode(data, name, pw, ph)))
    image = image.transpose(Image.Transpose.TRANSVERSE if swizzle == 4 else Image.Transpose.ROTATE_270)
    return image.crop((0, 0, width, height))


def _pow2(value):
    size = 8
    while size < value:
        size *= 2
    return size


def _morton(x, y):
    """Índice dentro de una tesela de 8x8 en el orden Z de la GPU de 3DS."""
    result = 0
    for bit in range(3):
        result |= ((x >> bit) & 1) << (2 * bit) | ((y >> bit) & 1) << (2 * bit + 1)
    return result


def _decode(data, name, width, height):
    out = bytearray(width * height * 4)
    if name in ('ETC1', 'ETC1A4'):
        _decode_etc(data, name == 'ETC1A4', width, height, out)
        return out
    bpp = {'L8': 1, 'A8': 1, 'LA4': 1, 'LA8': 2, 'HILO8': 2, 'RGB565': 2, 'RGB8': 3, 'RGBA5551': 2, 'RGBA4': 2, 'RGBA8': 4, 'L4': 0.5, 'A4': 0.5}[name]
    pos = 0
    for ty in range(0, height, 8):
        for tx in range(0, width, 8):
            for i in range(64):
                x = tx + (i & 1) + ((i >> 1) & 2) + ((i >> 2) & 4)
                y = ty + ((i >> 1) & 1) + ((i >> 2) & 2) + ((i >> 3) & 4)
                if bpp == 0.5:
                    byte = data[pos >> 1]
                    value = (byte >> 4) if pos & 1 else (byte & 0xF)
                    pos += 1
                    rgba = (value * 17,) * 3 + (255,) if name == 'L4' else (255, 255, 255, value * 17)
                else:
                    chunk = data[int(pos):int(pos + bpp)]
                    pos += bpp
                    rgba = _pixel(name, chunk)
                o = ((height - 1 - y) * width + x) * 4
                out[o:o + 4] = bytes(rgba)
    return out


def _pixel(name, c):
    if name == 'RGBA8':
        return (c[3], c[2], c[1], c[0])
    if name == 'RGB8':
        return (c[2], c[1], c[0], 255)
    if name == 'RGBA4':
        v = c[0] | c[1] << 8
        return (((v >> 12) & 0xF) * 17, ((v >> 8) & 0xF) * 17, ((v >> 4) & 0xF) * 17, (v & 0xF) * 17)
    if name == 'RGBA5551':
        v = c[0] | c[1] << 8
        return (((v >> 11) & 0x1F) * 255 // 31, ((v >> 6) & 0x1F) * 255 // 31, ((v >> 1) & 0x1F) * 255 // 31, 255 if v & 1 else 0)
    if name == 'RGB565':
        v = c[0] | c[1] << 8
        return (((v >> 11) & 0x1F) * 255 // 31, ((v >> 5) & 0x3F) * 255 // 63, (v & 0x1F) * 255 // 31, 255)
    if name == 'LA8':
        return (c[1], c[1], c[1], c[0])
    if name == 'HILO8':
        return (c[1], c[0], 0, 255)
    if name == 'L8':
        return (c[0], c[0], c[0], 255)
    if name == 'A8':
        return (255, 255, 255, c[0])
    if name == 'LA4':
        return ((c[0] >> 4) * 17,) * 3 + ((c[0] & 0xF) * 17,)
    raise ValueError(f'Formato no soportado: {name}')


_ETC_MODIFIERS = [(2, 8), (5, 17), (9, 29), (13, 42), (18, 60), (24, 80), (33, 106), (47, 183)]


def _decode_etc(data, with_alpha, width, height, out):
    pos = 0
    for ty in range(0, height, 8):
        for tx in range(0, width, 8):
            for block in range(4):
                bx = tx + (block & 1) * 4
                by = ty + (block >> 1) * 4
                alpha = struct.unpack('<Q', data[pos:pos + 8])[0] if with_alpha else 0xFFFFFFFFFFFFFFFF
                if with_alpha:
                    pos += 8
                word = struct.unpack('<Q', data[pos:pos + 8])[0]
                pos += 8
                colors = _etc_block(word)
                for px in range(4):
                    for py in range(4):
                        index = px * 4 + py
                        r, g, b = colors[index]
                        a = ((alpha >> (index * 4)) & 0xF) * 17
                        x, y = bx + px, by + py
                        o = ((height - 1 - y) * width + x) * 4
                        out[o:o + 4] = bytes((r, g, b, a))


def _etc_block(word):
    high = word >> 32
    low = word & 0xFFFFFFFF
    flip = high & 1
    diff = (high >> 1) & 1
    if diff:
        def channel(shift):
            base = (high >> shift) & 0x1F
            delta = (high >> (shift - 3)) & 0x7
            if delta >= 4:
                delta -= 8
            second = max(0, min(31, base + delta))
            return (base << 3) | (base >> 2), (second << 3) | (second >> 2)
        r1, r2 = channel(27)
        g1, g2 = channel(19)
        b1, b2 = channel(11)
    else:
        def channel4(shift):
            a = (high >> (shift + 4)) & 0xF
            b = (high >> shift) & 0xF
            return a * 17, b * 17
        r1, r2 = channel4(24)
        g1, g2 = channel4(16)
        b1, b2 = channel4(8)
    table1 = _ETC_MODIFIERS[(high >> 5) & 7]
    table2 = _ETC_MODIFIERS[(high >> 2) & 7]
    colors = []
    for i in range(16):
        px, py = i // 4, i % 4
        second = (py >= 2) if flip else (px >= 2)
        base = (r2, g2, b2) if second else (r1, g1, b1)
        table = table2 if second else table1
        msb = (low >> (i + 16)) & 1
        lsb = (low >> i) & 1
        mod = table[lsb] if not msb else -table[lsb]
        colors.append(tuple(max(0, min(255, c + mod)) for c in base))
    return colors


def sarc(data):
    """Ficheros de un SARC: nombre → bytes (orden de la tabla)."""
    if data[:4] != b'SARC':
        raise ValueError('No es un SARC')
    header_size, _bom, _file_size, data_offset = struct.unpack('<HHII', data[4:16])
    pos = header_size
    assert data[pos:pos + 4] == b'SFAT', 'SARC sin SFAT'
    sfat_header, count, _mult = struct.unpack('<HHI', data[pos + 4:pos + 12])
    nodes = [struct.unpack('<IIII', data[pos + 12 + i * 16:pos + 28 + i * 16]) for i in range(count)]
    names = pos + 12 + count * 16
    assert data[names:names + 4] == b'SFNT', 'SARC sin SFNT'
    names += 8
    files = {}
    for index, (_hash, attrs, start, end) in enumerate(nodes):
        if attrs & 0x01000000:
            offset = names + (attrs & 0xFFFF) * 4
            name = data[offset:data.index(b'\x00', offset)].decode('utf-8')
        else:
            name = f'{index:04d}'
        files[name] = data[data_offset + start:data_offset + end]
    return files


def alyt(data):
    """Ficheros del SARC que lleva dentro un archivo de layout ALYT."""
    if data[:4] != b'ALYT':
        raise ValueError('No es un ALYT')
    return sarc(data[data.index(b'SARC'):])


if __name__ == '__main__':
    if len(sys.argv) != 5 or sys.argv[2] != '--extraer':
        sys.exit(__doc__)
    rom = Rom(sys.argv[1])
    if sys.argv[3] not in rom.files:
        sys.exit(f'No está en la ROM: {sys.argv[3]}')
    content = rom._read(*rom.files[sys.argv[3]])
    with open(sys.argv[4], 'wb') as handle:
        handle.write(content)
