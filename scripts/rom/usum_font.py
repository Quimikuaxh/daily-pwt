"""Fuente de USUM para la interfaz del Daily Battle Tree (DEC-114).

Saca de la ROM (`a/0/2/5`) dos fuentes BFFNT: `general` (entrada 0, 19 px, la de los menús y los movimientos) y `combate` (entrada 3,
15 px, condensada: nombres, niveles y PS de las cajas de PS). De cada una deja los glifos que usa la interfaz en español en una hoja
compacta (alfa) `<fuente>.png` con su tabla `<fuente>.json`: por carácter, la posición en la hoja, el desplazamiento a la izquierda, el
ancho del glifo y el avance. El color, el contorno y la sombra los pone la interfaz.

Uso: `npm run gen:usum-font -- RUTA_ROM`. Escribe en `scripts/.cache/arbol/usum-font/` (ignorado).
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from n3ds import Rom, garc, maybe_lz  # noqa: E402
from ffnt import Font  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'scripts', '.cache', 'arbol', 'usum-font')
FONTS = {'general': 0, 'combate': 3, 'numeros': 6}
# Las fuentes LA4 (combate y números) traen el contorno negro dibujado en el glifo: se conservan el gris y el alfa y la interfaz tiñe la
# parte blanca (multiplicando). La general (A4) es solo alfa: la interfaz pone el color y el contorno.
CHARS = ''.join(chr(c) for c in range(0x20, 0x7f)) + '¡¿áéíóúüñÁÉÍÓÚÜÑçÇ«»·×…‘’“”♂♀%'
COLUMNS = 16


def extract(rom_path, out=OUT):
    entries = garc(Rom(rom_path).read('a/0/2/5'))
    return {name: extract_font(Font(maybe_lz(entries[entry][0])), name, out) for name, entry in FONTS.items()}


def extract_font(font, name, out):
    from PIL import Image, ImageChops
    sheets = font.sheets()
    # TGLP cuenta la celda sin su fila/columna de borde; la tinta de g/j/p/q/y
    # ocupa también la última fila. Consérvala sin desplazar el origen ni el ascenso.
    cell_w, cell_h = font.cell_width + 1, font.cell_height + 1
    chars = [c for c in CHARS if ord(c) in font.charmap] if name != 'numeros' else [chr(c) for c in sorted(font.charmap) if c > 0x20]
    has_luminance = font.sheet_format in ('LA4', 'LA8')
    rows = (len(chars) + COLUMNS - 1) // COLUMNS
    atlas = Image.new('RGBA', (COLUMNS * cell_w, rows * cell_h), (255, 255, 255, 0))
    glyphs = {}
    for i, c in enumerate(chars):
        index = font.charmap[ord(c)]
        left, glyph, advance = font.widths.get(index, font.default_width)
        sheet, gx, gy = font.glyph_box(index)
        cell = sheets[sheet].crop((gx, gy, gx + cell_w, gy + cell_h))
        x, y = (i % COLUMNS) * cell_w, (i // COLUMNS) * cell_h
        # Máscara blanca que la interfaz tiñe. En las fuentes con luminancia (LA4/LA8: combate y números) la tinta es la luminancia: el
        # contorno negro que traen queda transparente, porque los materiales de texto del HUD tienen el color negro con alfa 0
        # (`Battle_PLT_UPP_097`/`098`). *Descartado:* dibujar ese contorno (cada letra salía en una caja oscura; en el juego no se ve).
        white = Image.new('RGBA', (cell_w, cell_h), (255, 255, 255, 0))
        alpha = cell.getchannel('A')
        if has_luminance:
            alpha = ImageChops.multiply(alpha, cell.convert('L'))
        white.putalpha(alpha)
        cell = white
        atlas.alpha_composite(cell, (x, y))
        glyphs[c] = {'x': x, 'y': y, 'left': left, 'width': glyph, 'advance': advance}
    os.makedirs(out, exist_ok=True)
    atlas.save(os.path.join(out, f'{name}.png'), optimize=True)
    meta = {'kind': 'mask', 'cellWidth': cell_w, 'cellHeight': cell_h, 'ascent': font.ascent, 'lineFeed': font.line_feed, 'glyphs': glyphs,
            'missing': [] if name == 'numeros' else [c for c in CHARS if ord(c) not in font.charmap]}
    with open(os.path.join(out, f'{name}.json'), 'w', encoding='utf-8') as handle:
        json.dump(meta, handle, ensure_ascii=False, indent=1)
        handle.write('\n')
    return meta


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Uso: npm run gen:usum-font -- RUTA_ROM')
    for name, meta in extract(sys.argv[1]).items():
        print(f"{name}: {len(meta['glyphs'])} glifos; sin glifo: {''.join(meta['missing']) or 'ninguno'}")
