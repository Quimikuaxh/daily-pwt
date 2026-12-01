"""Regresión de publicación q90/alpha con fotogramas sintéticos, sin ROM ni navegador."""
import json
from pathlib import Path
import tempfile
import unittest
from PIL import Image, ImageDraw
from publish_usum_ball import publish


class PublishBallTest(unittest.TestCase):
    def fixture(self, root):
        rows = []
        for key in ('spin', 'open'):
            ident = f'pokeball-{key}'
            track = {'kind': 'rotation' if key == 'spin' else 'opening', 'duration': .3}
            rows.append({'id': ident, 'kind': 'object', 'animationSource': 'procedural-not-ROM',
                         'track': track, 'source': {'entry': 96, 'model': 'ob0204_00'}})
            folder = root / f'{ident}-front'
            folder.mkdir()
            files = []
            for i in range(15):
                image = Image.new('RGBA', (32, 32))
                ImageDraw.Draw(image).ellipse((8, 8, 24, 24), fill=(238, 30 + i * 4, 40, 255))
                filename = f'{i:04d}.png'
                image.save(folder / filename)
                files.append(filename)
            (folder / 'frames.json').write_text(json.dumps({'frames': files, 'times': [i / 50 for i in range(15)],
                'duration': .3, 'proceduralTrack': track, 'surface': 'albedo-lit'}))
        path = root / 'models.json'
        path.write_text(json.dumps({'models': rows}))
        return path

    def test_publishes_animation_alpha_and_source(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            models = self.fixture(root)
            publish(root, models, root / 'public')
            manifest = json.loads((root / 'public/manifest.json').read_text())
            for key, meta in manifest['assets'].items():
                with Image.open(root / 'public' / meta['file']) as image:
                    self.assertEqual(image.n_frames, 15)
                    self.assertEqual(image.convert('RGBA').getpixel((0, 0))[3], 0)
                self.assertEqual(meta['quality'], 90)
                self.assertEqual(meta['source']['entry'], 96)
                self.assertEqual(len(meta['sha256']), 64)

    def test_rejects_stale_render_before_publication(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            models = self.fixture(root)
            path = root / 'pokeball-spin-front/frames.json'
            meta = json.loads(path.read_text())
            del meta['proceduralTrack']
            path.write_text(json.dumps(meta))
            with self.assertRaises(ValueError):
                publish(root, models, root / 'public')
            self.assertFalse((root / 'public').exists())


if __name__ == '__main__':
    unittest.main()
