"""Regresiones de tinta completa y estados españoles publicados; no requiere ROM."""
import json
from pathlib import Path
import tempfile
import unittest
from PIL import Image
from usum_font import extract_font
from usum_assets import STATUS_CELLS, OUT


class FullCellFontTest(unittest.TestCase):
    def test_descender_in_border_row_keeps_origin_and_ascent(self):
        class Font:
            cell_width, cell_height, ascent, line_feed = 3, 4, 3, 4
            sheet_format = 'A4'
            charmap = {ord('g'): 0}
            widths = {0: (0, 3, 3)}
            default_width = (0, 3, 3)

            def sheets(self):
                image = Image.new('RGBA', (4, 5), (255, 255, 255, 0))
                image.putpixel((1, 4), (255, 255, 255, 255))
                return [image]

            def glyph_box(self, _):
                return (0, 0, 0)

        with tempfile.TemporaryDirectory() as folder:
            meta = extract_font(Font(), 'general', folder)
            self.assertEqual((meta['cellHeight'], meta['ascent']), (5, 3))
            self.assertEqual(Image.open(Path(folder) / 'general.png').getpixel((1, 4))[3], 255)

    def test_published_descenders_have_last_row_and_separate_outline_margin(self):
        meta = json.loads((Path(OUT) / 'fuentes/general.json').read_text())
        atlas = Image.open(Path(OUT) / 'fuentes/general.png')
        for char in 'gjpqy':
            glyph = meta['glyphs'][char]
            cell = atlas.crop((glyph['x'], glyph['y'], glyph['x'] + meta['cellWidth'], glyph['y'] + meta['cellHeight']))
            self.assertEqual(cell.getbbox()[3], 20, char)
            self.assertEqual(meta['cellHeight'], 20)

    def test_party_text_contrast_against_every_pixel_under_its_row(self):
        import re
        source = (Path(OUT).parents[2] / 'src/ui/battle/usum/UsumPieces.tsx').read_text()
        ink = re.search(r"PARTY_INK = '(#[0-9a-f]+)'", source)[1]
        ink = tuple(int(ink[i:i + 2], 16) for i in (1, 3, 5))

        def luminance(rgb):
            values = [v / 255 / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4 for v in rgb]
            return sum(w * v for w, v in zip((.2126, .7152, .0722), values))

        # Datos usa el fondo desplazado -96 px; estas cajas son coordenadas del PNG.
        for name, box in [('cambio', (216, 3, 316, 17)), ('datos', (142, 45, 242, 59))]:
            with Image.open(Path(OUT) / f'interfaz/lista-fondo-{name}.png') as background:
                for pixel in background.convert('RGB').crop(box).getdata():
                    ratio = (luminance(pixel) + .05) / (luminance(ink) + .05)
                    self.assertGreaterEqual(ratio, 4.5, (name, pixel))

    def test_six_localized_status_plates_are_published_with_provenance(self):
        manifest = json.loads((Path(OUT) / 'manifest.json').read_text())
        self.assertEqual(set(STATUS_CELLS), {'par', 'slp', 'frz', 'brn', 'psn', 'tox'})
        for status in STATUS_CELLS:
            key = f'estados/{status}.png'
            with Image.open(Path(OUT) / key) as icon:
                self.assertEqual(icon.size, (50, 20))
            self.assertIn('español', manifest[key]['source'])


if __name__ == '__main__':
    unittest.main()
