"""Contrato de publicación v1/v2 con muestras locales, sin ROM ni navegador."""
import json
from pathlib import Path
import tempfile
import unittest
from PIL import Image
from publish_arbol_sprites import convert, sprite_anchor, publish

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

    def test_static_publishes_only_first_frame_and_checks_without_writing(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source, output = root / 'source', root / 'public/sprites/arbol3d-fijo'
            name = 'rotom-front'
            folder = source / name
            folder.mkdir(parents=True)
            output.mkdir(parents=True)
            model_manifest = root / 'models.json'
            model_manifest.write_text('{}')
            sample = SAMPLES[0]['renderV2']
            metadata = dict(sample, name=name, width=256, height=256)
            (source / f'{name}.sprite.json').write_text(json.dumps([metadata]))
            raw = dict(width=256, height=256, fps=2, frames=['0000.png', '0001.png'], times=[0, .5], duration=1)
            (folder / 'frames.json').write_text(json.dumps(raw))
            first = Image.new('RGBA', (256, 256))
            first.paste((255, 0, 0, 255), (10, 20, 100, 120))
            first.save(folder / '0000.png')
            # No necesita leer ni publicar el segundo fotograma.
            job = dict(name=name, id='rotom', side='front', kind='pokemon', static=True)
            plan = dict(jobs=[job], fallback=[], modelManifest=str(model_manifest), workers=1)
            publish(source, output, plan, False)
            dest = output / f'{name}.webp'
            with Image.open(dest) as image:
                self.assertEqual(image.n_frames, 1)
                self.assertEqual(image.size, (256, 256))
                self.assertGreater(image.convert('RGBA').getpixel((50, 50))[0], 240)
            manifest = json.loads((output / 'manifest.json').read_text())
            sprite = manifest['sprites'][0]
            self.assertEqual(manifest['settings']['quality'], 90)
            self.assertEqual(sprite['frames'], 1)
            self.assertEqual(sprite['duration'], 0)
            self.assertEqual(sprite['anchor'], metadata['anchor'])
            self.assertEqual(sprite['framing'], metadata['framing'])
            self.assertEqual(sprite['spriteScale'], metadata['spriteScale'])
            self.assertEqual(sprite['bounds'], [10, 20, 100, 120])
            before = {str(p): (p.read_bytes(), p.stat().st_mtime_ns) for p in root.rglob('*') if p.is_file()}
            publish(source, output, plan, True)
            after = {str(p): (p.read_bytes(), p.stat().st_mtime_ns) for p in root.rglob('*') if p.is_file()}
            self.assertEqual(before, after)
            # Un cambio en la pose de origen invalida la huella sin regenerar.
            first.paste((0, 0, 255, 255), (10, 20, 100, 120))
            first.save(folder / '0000.png')
            with self.assertRaisesRegex(ValueError, 'desactualizada'):
                publish(source, output, plan, True)
            dest.write_bytes(b'corrupto')
            with self.assertRaisesRegex(ValueError, 'desactualizada'):
                publish(source, output, plan, True)


if __name__ == '__main__':
    unittest.main()
