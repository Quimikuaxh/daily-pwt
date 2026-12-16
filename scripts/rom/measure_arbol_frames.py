"""Mediana del alto de la silueta por fotograma de cada WebP publicado (mismo criterio que visible_bounds: alfa > 0).

La unión de todos los fotogramas incluye el aleteo y el vaivén de los voladores (Mandibuzz: 328 px de unión frente a 219
de mediana); el tamaño del rival se calcula con la mediana para que no salgan pequeños. Imprime JSON {nombre: alto}.
"""
import json
import sys
from pathlib import Path

from PIL import Image


def median_height(path):
    heights = []
    with Image.open(path) as image:
        for frame in range(getattr(image, 'n_frames', 1)):
            image.seek(frame)
            box = image.convert('RGBA').getchannel('A').getbbox()
            if box:
                heights.append(box[3] - box[1])
    if not heights:
        raise ValueError(f'{path}: sprite vacío')
    heights.sort()
    return heights[len(heights) // 2]


if __name__ == '__main__':
    print(json.dumps({Path(p).stem: median_height(p) for p in sys.argv[1:]}))
