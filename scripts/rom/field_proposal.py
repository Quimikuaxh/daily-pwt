"""Hojas de revisión del día; solo escribe en scripts/.cache/arbol (DEC-113).

Ejecutar tras los renders: `python3 scripts/rom/field_proposal.py field` o
`python3 scripts/rom/field_proposal.py models --baseline-models RUTA_SPRITES_ANTERIORES`.
Preparar la muestra antes del render con `prepare-models --source-models RUTA_MODELOS`.
No modifica ni recolorea capturas: compara las salidas reales de los generadores.
"""
import argparse
import json
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / 'scripts/.cache/arbol'
SAMPLES = ['garchomp', 'incineroar', 'lurantis', 'rotom', 'manectric', 'lulu', 'cintia', 'kukui']
FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)


def field():
    sheet = Image.new('RGB', (816, 3 * 282 + 40), '#20282d')
    draw = ImageDraw.Draw(sheet)
    draw.text((8, 10), 'Publicado (referencia)', font=FONT, fill='white')
    draw.text((416, 10), 'Propuesta de dia + entorno ROM', font=FONT, fill='white')
    for row, variant in enumerate(['t1', 't2', 'tw']):
        y = 40 + row * 282
        for col, folder in enumerate([ROOT / 'public/ui/usum/escenario', CACHE / 'field']):
            image = Image.open(folder / f'{variant}.png').convert('RGB')
            image = image.resize((400, 240), Image.Resampling.LANCZOS)
            sheet.paste(image, (8 + 408 * col, y + 28))
        draw.text((8, y + 5), variant, font=FONT, fill='white')
    destination = CACHE / 'field/propuesta-dia.png'
    sheet.save(destination)
    print(destination.relative_to(ROOT))


def models(baseline):
    output = CACHE / 'sprites3d-dia'
    # Los lados del manifiesto del pool: Rotom y Manectric solo tienen referencia back.
    manifest = json.loads((CACHE / 'models-dia/manifest.json').read_text())
    names = [f'{row["id"]}-{view}' for row in manifest['models'] for view in row['sides']]
    sheet = Image.new('RGB', (816, len(names) * 278 + 42), '#20282d')
    draw = ImageDraw.Draw(sheet)
    draw.text((8, 10), 'Luz anterior sobre fondo de dia', font=FONT, fill='white')
    draw.text((416, 10), 'Propuesta: brillo 1.18, tinte neutro', font=FONT, fill='white')
    background = Image.open(CACHE / 'field/t1.png').convert('RGBA').resize((400, 240), Image.Resampling.LANCZOS)
    for row, name in enumerate(names):
        y = 42 + row * 278
        draw.text((8, y), name, font=FONT, fill='white')
        for col, folder in enumerate([baseline, output]):
            metadata = json.loads((folder / name / 'frames.json').read_text())
            # Mismo instante, tamaño y encuadre para aislar el cambio de luz.
            frame = Image.open(folder / name / metadata['frames'][0]).convert('RGBA')
            frame = frame.resize((240, 240), Image.Resampling.LANCZOS)
            cell = background.copy()
            cell.alpha_composite(frame, (80, 0))
            sheet.paste(cell.convert('RGB'), (8 + 408 * col, y + 26))
    destination = output / 'propuesta-modelos-dia.png'
    sheet.save(destination)
    print(destination.relative_to(ROOT))


def prepare_models(source):
    manifest = json.loads((source / 'manifest.json').read_text())
    rows = [r for r in manifest['models'] if r['id'] in SAMPLES]
    if {r['id'] for r in rows} != set(SAMPLES):
        raise ValueError('Faltan modelos de la muestra de dia')
    output = CACHE / 'models-dia'
    output.mkdir(parents=True, exist_ok=True)
    for row in rows:
        shutil.copyfile(source / row['file'], output / row['file'])
    (output / 'manifest.json').write_text(json.dumps({'version': 1, 'models': rows}, indent=2))
    print(output.relative_to(ROOT) / 'manifest.json')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kind', choices=['field', 'models', 'prepare-models'])
    parser.add_argument('--baseline-models', type=Path, default=CACHE / 'sprites3d')
    parser.add_argument('--source-models', type=Path, default=CACHE / 'models')
    args = parser.parse_args()
    if args.kind == 'field':
        field()
    elif args.kind == 'models':
        models(args.baseline_models)
    else:
        prepare_models(args.source_models)
