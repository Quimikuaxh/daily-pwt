"""Rótulos del menú principal de combate adaptados al diario (Daily Battle Tree, DEC-114).

El menú de USUM (`Battle_MIN_LOW_000`, atlas `Battle_MainButton_All_mmj` de `a/0/6/7` entrada 4) trae los botones LUCHAR, POKÉMON, BOLSA y
HUIR con el rótulo grabado en la textura. El diario no tiene bolsa ni huida: en esos huecos van RIVAL y RENDIRSE, como en el PWT (Jose,
30/11/2026: «cambiamos el rótulo»). Este paso borra los dos rótulos (inpainting de Telea, como se hizo con el rótulo del botón Z: no deja
parche) y escribe los nuevos con las letras cuadradas de 10 filas y trazo de 2 px en el estilo de los rótulos originales, en cursiva, con degradado y contorno de 2 px tomados del rótulo original. *Descartado:* recortar letras de los rótulos existentes (faltan
la V y la D, y el degradado de cada botón es distinto).

Lee `scripts/.cache/arbol/usum-ui/a-0-6-7-4/` (antes, `gen:usum-ui`) y escribe
`Battle_MainButton_All_mmj_diario.png` junto al original, y los títulos de Resultado (`Titulo_Victoria.png`, `Titulo_Derrota.png`). Uso: `npm run gen:usum-relabel`. Requiere Pillow, NumPy y OpenCV.
"""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UI = os.path.join(ROOT, 'scripts', '.cache', 'arbol', 'usum-ui', 'a-0-6-7-4')

# Rótulo: caja del original (x, y, ancho, alto en el atlas, de arriba abajo), texto nuevo, centro, giro (el de HUIR va en vertical en el atlas:
# el material gira las UV +90° al dibujarlo), ensanchado, colores del degradado (arriba, abajo) y del contorno, medidos en el original.
LABELS = [
    # `art`: borde diagonal oscuro del dibujo del botón, a la derecha del rótulo (x ≥ 225 − 0,8·(y − 155)). Se respeta y, mientras se rellena,
    # se pinta de amarillo para que el relleno no arrastre su oscuro (dejaba una mancha oliva).
    {'box': (165, 151, 56, 18), 'text': 'RIVAL', 'center': (191, 160), 'rotate': 0, 'wide': True, 'art': (225, 155, 0.8, (255, 214, 0)),
     'top': (255, 246, 255), 'bottom': (255, 150, 60), 'outline': (41, 20, 0)},
    {'box': (97, 38, 18, 72), 'text': 'RENDIRSE', 'center': (106, 85), 'rotate': -90, 'wide': False,
     'top': (220, 228, 255), 'bottom': (120, 138, 178), 'outline': (0, 36, 90)},
]


# Letras propias en el estilo de los rótulos del menú (mayúsculas cuadradas de 10 filas y trazo de 2 px). *Descartado:* engrosar las de la
# fuente de combate de la ROM (trazo de 1 px): al engrosarlas se cerraban los huecos de 1 px (la V salía hecha un borrón).
GLYPHS = {
    'C': ['.######', '#######', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '#######', '.######'],
    'O': ['.#####.', '#######', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '#######', '.#####.'],
    'T': ['#######', '#######', '..##...', '..##...', '..##...', '..##...', '..##...', '..##...', '..##...', '..##...'],
    'A': ['.#####.', '#######', '##...##', '##...##', '##...##', '#######', '#######', '##...##', '##...##', '##...##'],
    'D': ['######.', '#######', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '#######', '######.'],
    'E': ['#######', '#######', '##.....', '##.....', '######.', '######.', '##.....', '##.....', '#######', '#######'],
    'I': ['##'] * 10,
    'L': ['##.....'] * 8 + ['#######', '#######'],
    'N': ['##...##', '###..##', '###..##', '####.##', '##.####', '##.####', '##..###', '##..###', '##...##', '##...##'],
    'R': ['######.', '#######', '##...##', '##...##', '#######', '######.', '##.##..', '##..##.', '##...##', '##...##'],
    'S': ['.######', '#######', '##.....', '##.....', '######.', '.######', '.....##', '.....##', '#######', '######.'],
    'V': ['##...##', '##...##', '##...##', '##...##', '##...##', '.##.##.', '.##.##.', '..###..', '..###..', '...#...'],
}


def text_mask(text, wide):
    """Máscara del texto; con `wide`, letras de 9 px como las de BOLSA; sin él, de 6 px (pierden la columna central) para que RENDIRSE
    quepa en el botón de HUIR."""
    import numpy as np
    parts = []
    for c in text:
        g = np.array([[ch == '#' for ch in row] for row in GLYPHS[c]])
        if not wide and g.shape[1] == 7:
            g = np.delete(g, 3, axis=1)
        elif wide and g.shape[1] == 7:
            g = np.repeat(g, [1, 1, 2, 1, 2, 1, 1], axis=1)  # 9 px, como las letras de BOLSA
        parts += [g, np.zeros((10, 1), bool)]
    return np.concatenate(parts[:-1], axis=1)


SUPERSAMPLE = 4  # el rótulo se compone a 4 aumentos y se reduce con suavizado


def render(text, wide, top, bottom, outline, slant=0.25):
    """Rótulo RGBA: cursiva, degradado vertical y contorno de 2 px, con bordes suavizados.

    Se compone a `SUPERSAMPLE` aumentos (letras, inclinación continua con transformación afín y contorno) y se reduce con LANCZOS: los
    rótulos originales del atlas (LUCHAR, POKÉMON) tienen el borde suavizado y los nuestros, pintados píxel a píxel con la cursiva en escalones
    de 1 px, se veían pixelados al lado (Jose, 1/12/2026). *Descartado:* suavizar solo el resultado a 1× (emborrona sin quitar los escalones).
    """
    import cv2
    import numpy as np
    from PIL import Image
    s = SUPERSAMPLE
    m = np.kron(text_mask(text, wide), np.ones((s, s), np.uint8)) * 255
    h, w = m.shape
    pad = 2 * s
    lean = int(np.ceil(h * slant))
    canvas = np.zeros((h + 2 * pad, w + lean + 2 * pad), np.uint8)
    canvas[pad:pad + h, pad:pad + w] = m
    # Cursiva continua: x' = x + slant · (base − y); la base del texto no se mueve y las filas de arriba van a la derecha.
    base = pad + h - 1
    shear = np.float32([[1, -slant, slant * base], [0, 1, 0]])
    fill = cv2.warpAffine(canvas, shear, (canvas.shape[1], canvas.shape[0]), flags=cv2.INTER_LINEAR)
    border = cv2.dilate(fill, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4 * s + 1, 4 * s + 1)))
    rows = np.clip((np.arange(canvas.shape[0]) - pad) / max(h - 1, 1), 0, 1)[:, None, None]
    gradient = np.array(top, float) + (np.array(bottom, float) - np.array(top, float)) * rows
    a_fill = fill.astype(float)[..., None] / 255
    a_border = border.astype(float)[..., None] / 255
    rgb = gradient * a_fill + np.array(outline, float) * (1 - a_fill)
    image = np.dstack([rgb, np.maximum(a_fill, a_border) * 255]).round().clip(0, 255).astype(np.uint8)
    big = Image.fromarray(image, 'RGBA')
    return big.resize((round(big.width / s), round(big.height / s)), Image.LANCZOS)


def erase(image, box, art=None):
    """Borra el rótulo rellenando sus píxeles (relleno claro y contorno oscuro, con 1 px de margen) desde el fondo de alrededor."""
    import cv2
    import numpy as np
    from PIL import Image
    rgba = np.array(image)
    x0, y0, w, h = box
    region = rgba[y0:y0 + h, x0:x0 + w, :3].astype(int)
    lum = region.mean(axis=2)
    hit = ((lum > 170) | (lum < 140)).astype(np.uint8)  # también el halo oscuro del contorno, que dejaba una mancha
    hit = cv2.dilate(cv2.morphologyEx(hit, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)), np.ones((3, 3), np.uint8))
    mask = np.zeros(rgba.shape[:2], np.uint8)
    mask[y0:y0 + h, x0:x0 + w] = hit * 255
    saved = None
    if art:
        ax, ay, slope, color = art
        ys, xs = np.mgrid[0:rgba.shape[0], 0:rgba.shape[1]]
        line = (xs >= ax - slope * (ys - ay)) & (abs(ys - (y0 + h / 2)) < h) & (xs < x0 + w + 20) & (rgba[:, :, :3].mean(axis=2) < 140)
        mask[line] = 0
        saved = rgba[line].copy()
        rgba[line, :3] = color
    rgba[:, :, :3] = cv2.inpaint(np.ascontiguousarray(rgba[:, :, :3]), mask, 3, cv2.INPAINT_TELEA)
    if art:
        rgba[line] = saved
    return Image.fromarray(rgba)


# Títulos de Resultado en el estilo de los rótulos WIN/LOSE del juego (`vs_text_win/lose`, a/2/4/2 entrada 10, que están en inglés también
# en la versión española): letras de los botones a 3 aumentos, borde interior claro, contorno oscuro y halo exterior.
TITLES = {
    'Titulo_Victoria.png': ('VICTORIA', (255, 244, 120), (236, 168, 16), (255, 252, 214), (74, 20, 0), (214, 92, 20)),
    'Titulo_Derrota.png': ('DERROTA', (208, 208, 255), (98, 84, 232), (238, 238, 255), (24, 20, 70), (78, 60, 150)),
}


def title(text, top, bottom, inner, outline, halo, scale=3, slant=0.22):
    """Título RGBA: relleno con degradado vertical y una línea clara de 1 px por dentro del borde, contorno de 2 px y halo de 2 px."""
    import cv2
    import numpy as np
    from PIL import Image
    m = np.kron(text_mask(text, True), np.ones((scale, scale), bool))
    h, w = m.shape
    italic = np.zeros((h, w + int(h * slant) + 1), bool)
    for y in range(h):
        shift = int(round((h - 1 - y) * slant))
        italic[y, shift:shift + w] = m[y]
    pad = 6
    big = np.pad(italic, pad).astype(np.uint8)
    edge = big.astype(bool) & ~cv2.erode(big, np.ones((3, 3), np.uint8)).astype(bool)
    ring = cv2.dilate(big, np.ones((5, 5), np.uint8)).astype(bool)
    glow = cv2.dilate(big, np.ones((9, 9), np.uint8)).astype(bool)
    image = np.zeros(big.shape + (4,), np.uint8)
    image[glow] = list(halo) + [255]
    image[ring] = list(outline) + [255]
    for y in range(big.shape[0]):
        f = min(max((y - pad) / max(h - 1, 1), 0), 1)
        row = big[y].astype(bool)
        image[y, row, :3] = [round(a + (b - a) * f) for a, b in zip(top, bottom)]
        image[y, row, 3] = 255
    image[edge, :3] = inner
    return Image.fromarray(image)


def relabel():
    from PIL import Image
    image = Image.open(os.path.join(UI, 'Battle_MainButton_All_mmj.png')).convert('RGBA')
    for label in LABELS:
        image = erase(image, label['box'], label.get('art'))
        text = render(label['text'], label['wide'], label['top'], label['bottom'], label['outline'])
        if label['rotate']:
            text = text.rotate(label['rotate'], expand=True)
        cx, cy = label['center']
        image.alpha_composite(text, (cx - text.width // 2, cy - text.height // 2))
    path = os.path.join(UI, 'Battle_MainButton_All_mmj_diario.png')
    image.save(path, optimize=True)
    for name, (text, top, bottom, inner, outline, halo) in TITLES.items():
        title(text, top, bottom, inner, outline, halo).save(os.path.join(UI, name), optimize=True)
    return path


if __name__ == '__main__':
    print(os.path.relpath(relabel(), ROOT))
