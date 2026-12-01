"""Contrato de publicación v1/v2 con muestras locales, sin ROM ni navegador."""
import json
from pathlib import Path
import tempfile
import unittest
from PIL import Image
from publish_arbol_sprites import convert, sprite_anchor

ROOT = Path(__file__).resolve().parents[2]
SAMPLES = json.loads((ROOT / 'src/test-utils/fixtures/arbol-sprites3d.json').read_text())['samples']


class PublishSpritesTest(unittest.TestCase):
    def test_v1_camera_matches_published_anchor(self):
        for sample in SAMPLES:
            anchor = sprite_anchor(sample['renderV1'])
            for actual, reference in zip(anchor, sample['v1']['anchor']):
                self.assertAlmostEqual(actual, reference)

    def test_v2_preserves_shifted_anchor_in_pixels(self):
        for sample in SAMPLES:
            self.assertEqual(sprite_anchor(sample['renderV2']), sample['renderV2']['anchor'])
        self.assertEqual(sprite_anchor({'anchor': [-50, 900]}), [-50, 900])

    def test_invalid_or_missing_v2_anchor_fails(self):
        for metadata in [{'framing': {'version': 2}}, {'anchor': {'x': 1}}, {'anchor': [0, float('nan')]}]:
            with self.assertRaises(ValueError):
                sprite_anchor(metadata)

    def test_conversion_keeps_framing_separate_from_alpha_bounds(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source, output = root / 'source', root / 'public/sprites/arbol3d'
            name = 'rotom-back'
            folder = source / name
            folder.mkdir(parents=True)
            output.mkdir(parents=True)
            (root / 'scripts/.cache/arbol/published-sprites3d').mkdir(parents=True)
            sample = next(s for s in SAMPLES if s['name'] == name)
            metadata = dict(sample['renderV2'], name=name)
            (source / f'{name}.sprite.json').write_text(json.dumps([metadata]))
            raw = dict(width=384, height=384, fps=30, frames=['0000.png'], times=[0], duration=1)
            (folder / 'frames.json').write_text(json.dumps(raw))
            image = Image.new('RGBA', (384, 384))
            image.paste((255, 0, 0, 255), (10, 20, 100, 120))
            image.save(folder / '0000.png')
            job = dict(name=name, id='rotom', side='back', kind='pokemon')
            settings = dict(quality=90, method=6, alpha_quality=100, lossless=False, loop=0)
            sprite = convert((job, str(source), str(output), settings, {}, {}, False, False))
            self.assertEqual(sprite['anchor'], metadata['anchor'])
            self.assertEqual(sprite['spriteScale'], metadata['spriteScale'])
            self.assertEqual(sprite['framing'], metadata['framing'])
            self.assertEqual(sprite['bounds'], [10, 20, 100, 120])
            # Comprobar reutiliza el WebP y reproduce idénticos metadatos.
            checked = convert((job, str(source), str(output), settings, {}, sprite, True, True))
            self.assertEqual(checked, sprite)


if __name__ == '__main__':
    unittest.main()
