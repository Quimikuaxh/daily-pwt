"""Empaqueta capturas RGBA; conserva tiempos absolutos para no acumular redondeos."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw, features


def frame_delays(times, duration):
    """WebP mide milisegundos enteros; repartir el redondeo conserva el bucle."""
    boundaries = [round(t * 1000) for t in times] + [round(duration * 1000)]
    return [b - a for a, b in zip(boundaries, boundaries[1:])]


def despeckle(frame):
    """Quita puntos sueltos semitransparentes (alfa <= 160) sin ningún píxel macizo a 2 px.

    El borde de las mallas de fuego (Moltres, Marowak de Alola) dejaba una nube de puntos tenues siguiendo la silueta de la geometría,
    que en la consola no se ve. Los bordes suavizados de verdad están pegados a píxeles macizos y se conservan.
    """
    import numpy as np
    rgba = np.array(frame)
    alpha = rgba[:, :, 3]
    solid = np.pad((alpha > 160).astype(np.uint8), 2)
    near = sum(solid[2 + dy:solid.shape[0] - 2 + dy, 2 + dx:solid.shape[1] - 2 + dx] for dy in range(-2, 3) for dx in range(-2, 3))
    rgba[(alpha <= 160) & (near == 0)] = 0
    return Image.fromarray(rgba)


def pack(root, names, individual=False):
    root = Path(root)
    rows, report = [], []
    for name in names:
        folder = root / name
        metadata = json.loads((folder / 'frames.json').read_text())
        frames = [despeckle(Image.open(folder / filename).convert('RGBA')) for filename in metadata['frames']]
        if metadata.get('framing'):
            for index, frame in enumerate(frames):
                box = frame.getchannel('A').getbbox()
                if box and (box[0] == 0 or box[1] == 0 or box[2] == frame.width or box[3] == frame.height):
                    raise ValueError(f'{name}: fotograma {index} toca el borde; no publicar un sprite recortado')
        if features.check('webp_anim'):
            destination = root / f'{name}.webp'
            frames[0].save(destination, save_all=True, append_images=frames[1:], format='WEBP',
                           duration=frame_delays(metadata['times'], metadata['duration']), loop=0,
                           lossless=True, method=4)
            size = destination.stat().st_size
            print(f'{destination}: {size / 1024:.1f} KiB')
            metadata['webpBytes'] = size
        else:
            print(f'{folder}: PNG + frames.json (Pillow sin WebP animado)')
        # Fondo ajedrezado solo en la hoja: permite apreciar recortes y bordes negros.
        width, height = frames[0].size
        row = Image.new('RGB', (width * 4, height + 28), '#d9d9d9')
        draw = ImageDraw.Draw(row)
        draw.text((8, 8), name, fill='black')
        for column in range(4):
            frame = frames[column * len(frames) // 4]
            for y in range(28, height + 28, 16):
                for x in range(column * width, (column + 1) * width, 16):
                    if (x // 16 + (y - 28) // 16) % 2:
                        draw.rectangle((x, y, min(x + 15, (column + 1) * width - 1), min(y + 15, height + 27)), fill='#eeeeee')
            row.paste(frame, (column * width, 28), frame)
        rows.append(row)
        report.append(metadata)
    if rows:
        sheet = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows)))
        offset = 0
        for row in rows:
            sheet.paste(row, (0, offset))
            offset += row.height
        sheet.save(root / (f'{names[0]}.hoja.png' if individual else 'hoja.png'))
    (root / (f'{names[0]}.sprite.json' if individual else 'sprites.json')).write_text(json.dumps(report, indent=2))


if __name__ == '__main__':
    arguments = sys.argv[2:]
    individual = '--individual' in arguments
    if individual:
        arguments.remove('--individual')
        if len(arguments) != 1:
            raise SystemExit('--individual requiere exactamente un sprite')
    pack(sys.argv[1], arguments, individual=individual)
