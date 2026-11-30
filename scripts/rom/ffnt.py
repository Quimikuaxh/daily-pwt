"""Fuentes de mapa de bits de 3DS (BFFNT, `FFNT`) a una hoja de glifos y su tabla de caracteres (Daily Battle Tree, DEC-114).

Bloques: `FINF` (alto de línea, ascenso, anchos por defecto y punteros), `TGLP` (celdas y hojas de glifos, texturas PICA), `CWDH`
(izquierda, ancho del glifo y avance de cada carácter) y `CMAP` (código Unicode → índice de glifo: directo, tabla o pares).
"""
import struct

from n3ds import _decode

# Formatos de hoja de TGLP (los mismos de PICA que las texturas).
SHEET_FORMATS = {0: 'RGBA8', 1: 'RGB8', 2: 'RGBA5551', 3: 'RGB565', 4: 'RGBA4', 5: 'LA8', 6: 'HILO8', 7: 'L8', 8: 'A8', 9: 'LA4', 10: 'L4',
                 11: 'A4', 12: 'ETC1', 13: 'ETC1A4'}


class Font:
    def __init__(self, data):
        if data[:4] != b'FFNT':
            raise ValueError('No es una fuente BFFNT')
        header_size = struct.unpack('<H', data[6:8])[0]
        finf = header_size
        if data[finf:finf + 4] != b'FINF':
            raise ValueError('BFFNT sin FINF')
        (self.font_type, self.height, self.width, self.ascent, self.line_feed, self.alter_index, d_left, d_glyph, d_char,
         self.encoding, tglp, cwdh, cmap) = struct.unpack('<BBBBHHBBBBIII', data[finf + 8:finf + 32])
        self.default_width = (d_left, d_glyph, d_char)
        self._data = data
        self._tglp(tglp - 8)
        self.widths = {}
        self._cwdh(cwdh - 8)
        self.charmap = {}
        self._cmap(cmap - 8)

    def _tglp(self, offset):
        d = self._data
        assert d[offset:offset + 4] == b'TGLP'
        (self.cell_width, self.cell_height, self.sheet_count, self.max_char_width, self.sheet_size, self.baseline, fmt, self.sheet_columns,
         self.sheet_rows, self.sheet_width, self.sheet_height, sheet_ptr) = struct.unpack('<BBBBIHHHHHHI', d[offset + 8:offset + 32])
        self.sheet_format = SHEET_FORMATS[fmt & 0x7fff]
        self._sheet_ptr = sheet_ptr

    def sheets(self):
        """Hojas de glifos como imágenes RGBA de Pillow, ya orientadas."""
        from PIL import Image
        images = []
        for i in range(self.sheet_count):
            raw = self._data[self._sheet_ptr + i * self.sheet_size:self._sheet_ptr + (i + 1) * self.sheet_size]
            pixels = _decode(raw, self.sheet_format, self.sheet_width, self.sheet_height)
            # Las hojas van de arriba abajo (el decodificador de texturas las da volteadas).
            images.append(Image.frombytes('RGBA', (self.sheet_width, self.sheet_height), bytes(pixels)).transpose(Image.Transpose.FLIP_TOP_BOTTOM))
        return images

    def _cwdh(self, offset):
        d = self._data
        while offset > 0:
            assert d[offset:offset + 4] == b'CWDH'
            start, end, following = struct.unpack('<HHI', d[offset + 8:offset + 16])
            for i in range(end - start + 1):
                left, glyph, char = struct.unpack('<bBB', d[offset + 16 + i * 3:offset + 19 + i * 3])
                self.widths[start + i] = (left, glyph, char)
            offset = following - 8 if following else 0

    def _cmap(self, offset):
        d = self._data
        while offset > 0:
            assert d[offset:offset + 4] == b'CMAP'
            begin, end, method, _reserved, following = struct.unpack('<HHHHI', d[offset + 8:offset + 20])
            body = offset + 20
            if method == 0:  # directo: índice = primer índice + (código - inicio)
                first = struct.unpack('<H', d[body:body + 2])[0]
                for code in range(begin, end + 1):
                    self.charmap[code] = first + code - begin
            elif method == 1:  # tabla
                for i, code in enumerate(range(begin, end + 1)):
                    index = struct.unpack('<H', d[body + i * 2:body + i * 2 + 2])[0]
                    if index != 0xFFFF:
                        self.charmap[code] = index
            else:  # pares (código, índice)
                count = struct.unpack('<H', d[body:body + 2])[0]
                for i in range(count):
                    code, index = struct.unpack('<HH', d[body + 2 + i * 4:body + 6 + i * 4])
                    self.charmap[code] = index
            offset = following - 8 if following else 0

    def glyph_box(self, index):
        """(hoja, x, y) de la celda del glifo `index`; cada celda mide `cell_width + 1` x `cell_height + 1` con el borde."""
        per_sheet = self.sheet_columns * self.sheet_rows
        sheet, cell = divmod(index, per_sheet)
        row, column = divmod(cell, self.sheet_columns)
        return sheet, column * (self.cell_width + 1), row * (self.cell_height + 1)


def render(font, text, sheets=None, color=(255, 255, 255)):
    """Texto en una imagen RGBA, con los anchos de la fuente (prueba y recortes; la interfaz pinta el texto en el navegador)."""
    from PIL import Image
    sheets = sheets or font.sheets()
    width = sum(font.widths.get(font.charmap.get(ord(c), font.alter_index), font.default_width)[2] for c in text) + 2
    image = Image.new('RGBA', (max(width, 1), font.line_feed or font.height), (0, 0, 0, 0))
    x = 0
    for c in text:
        index = font.charmap.get(ord(c), font.alter_index)
        left, glyph, advance = font.widths.get(index, font.default_width)
        sheet, gx, gy = font.glyph_box(index)
        cell = sheets[sheet].crop((gx, gy, gx + font.cell_width, gy + font.cell_height))
        if font.sheet_format in ('A4', 'A8'):
            tinted = Image.new('RGBA', cell.size, color + (0,))
            tinted.putalpha(cell.getchannel('A'))
            cell = tinted
        image.alpha_composite(cell.crop((0, 0, max(glyph, 1), font.cell_height)), (max(x + left, 0), 0))
        x += advance
    return image
