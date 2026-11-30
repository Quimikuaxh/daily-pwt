"""Revisión de los sprites 3D contra los GIF de WikiDex (Daily Battle Tree, docs/ARBOL-MODELOS.md).

WikiDex tiene, para casi todas las especies, GIF animados sacados de los mismos modelos 3D de 6.ª y 7.ª generación: de frente
(`Nombre_XY.gif`, `Nombre_SL.gif`) y de espaldas (`Nombre_espalda_G6.gif`, `Nombre_espalda_G7.gif`); formas como `Mega-Charizard_Y_XY.gif`
o `Marowak_de_Alola_SL.gif`. Este script baja la referencia de cada sprite del manifiesto (con pausas, para no cargar el servidor; lo ya
bajado se reutiliza), compara los colores de nuestro sprite con los del GIF y escribe hojas lado a lado ordenadas de más a menos distinto,
para revisar a ojo empezando por los sospechosos. No decide nada: solo ordena.

Uso: `python3 scripts/rom/wikidex_compare.py` (tras `render-arbol-models.mjs`). Necesita red, Node (para los nombres de @pkmn), Pillow y
NumPy. Salida en `scripts/.cache/arbol/wikidex/` (GIF, `informe.json` y `hoja-NN.png`).
"""
import io
import json
import os
import subprocess
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MODELS = os.path.join(ROOT, 'scripts', '.cache', 'arbol', 'models')
SPRITES = os.path.join(ROOT, 'scripts', '.cache', 'arbol', 'sprites3d')
OUT = os.path.join(ROOT, 'scripts', '.cache', 'arbol', 'wikidex')
API = 'https://www.wikidex.net/api.php'
AGENT = 'daily-pwt-sprite-check/1.0'
PAUSE = 1.0  # segundos entre peticiones a WikiDex


def showdown_names(ids):
    """Nombre de Showdown de cada id (`charizardmegay` → `Charizard-Mega-Y`) con @pkmn/dex del repositorio."""
    script = ("const {Dex}=require('@pkmn/dex');const ids=JSON.parse(process.argv[1]);"
              "console.log(JSON.stringify(Object.fromEntries(ids.map(i=>[i,Dex.species.get(i).exists?Dex.species.get(i).name:null]))))")
    return json.loads(subprocess.check_output(['node', '-e', script, json.dumps(ids)], cwd=ROOT, text=True))


def wikidex_base(name):
    """Nombre de archivo de WikiDex sin sufijo: megas como `Mega-X` (`Mega-X_Y`), regionales como `X de Alola`; otras formas, tal cual."""
    if '-Mega' in name:
        base, _, rest = name.partition('-Mega')
        return f"Mega-{base}{('_' + rest.strip('-')) if rest.strip('-') else ''}"
    if name.endswith('-Alola'):
        return name[:-len('-Alola')] + '_de_Alola'
    return name.replace(' ', '_')


def candidates(name, side):
    base = wikidex_base(name)
    if side == 'front':
        return [f'{base}_SL.gif', f'{base}_XY.gif', f'{base}_USUL.gif']
    return [f'{base}_espalda_G7.gif', f'{base}_espalda_G6.gif']


def api_urls(titles):
    """URL de cada título que exista (consultas de 50 en 50)."""
    found = {}
    for start in range(0, len(titles), 50):
        chunk = titles[start:start + 50]
        query = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url',
                                        'titles': '|'.join('Archivo:' + t for t in chunk)})
        request = urllib.request.Request(f'{API}?{query}', headers={'User-Agent': AGENT})
        data = json.load(urllib.request.urlopen(request, timeout=30))
        normalized = {n['to']: n['from'] for n in data['query'].get('normalized', [])}
        for page in data['query']['pages'].values():
            if 'missing' not in page:
                title = normalized.get(page['title'], page['title'])
                found[title.split(':', 1)[1]] = page['imageinfo'][0]['url']
        time.sleep(PAUSE)
    return found


def first_frame(path):
    from PIL import Image
    image = Image.open(path)
    image.seek(0)
    return image.convert('RGBA')


def middle_frame(name):
    from PIL import Image
    folder = os.path.join(SPRITES, name)
    frames = sorted(f for f in os.listdir(folder) if f.endswith('.png'))
    return Image.open(os.path.join(folder, frames[len(frames) // 2])).convert('RGBA')


def palette_distance(a, b):
    """Distancia entre histogramas de color (RGB cuantizado a 4 niveles por canal) de los píxeles visibles: 0 igual, 2 nada en común.

    Ignora tamaño, pose y fondo; sirve para ordenar, no para aceptar (un Pokémon de espaldas enseña otros colores que de frente).
    """
    import numpy as np

    def histogram(image):
        px = np.asarray(image).reshape(-1, 4)
        px = px[px[:, 3] > 128][:, :3] // 64
        h = np.bincount(px[:, 0] * 16 + px[:, 1] * 4 + px[:, 2], minlength=64).astype(float)
        return h / max(h.sum(), 1)

    return float(np.abs(histogram(a) - histogram(b)).sum())


def sheets(rows):
    from PIL import Image, ImageDraw
    T, cols, per = 150, 4, 24
    paths = []
    for page in range(0, len(rows), per):
        chunk = rows[page:page + per]
        lines = (len(chunk) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * T * 2, lines * (T + 14)), (40, 50, 50))
        draw = ImageDraw.Draw(sheet)
        for k, row in enumerate(chunk):
            x, y = (k % cols) * T * 2, (k // cols) * (T + 14)
            for j, image in enumerate((middle_frame(row['sprite']), first_frame(row['reference']) if row.get('reference') else None)):
                if image is None:
                    draw.text((x + T + 30, y + 60), 'sin referencia', fill=(255, 120, 120))
                    continue
                box = image.getbbox()
                if box:
                    image = image.crop(box)
                    scale = (T - 8) / max(image.size)
                    image = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))))
                    sheet.paste(image, (x + j * T + (T - image.width) // 2, y + (T - image.height) // 2), image)
            label = f"{row['sprite']}  {row['distance']:.2f}" if row.get('distance') is not None else row['sprite']
            draw.text((x + 3, y + T), label, fill=(235, 235, 235))
        path = os.path.join(OUT, f'hoja-{page // per:02d}.png')
        sheet.save(path)
        paths.append(path)
    return paths


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = json.load(open(os.path.join(MODELS, 'manifest.json'), encoding='utf-8'))
    jobs = [(row['id'], side) for row in manifest['models'] if row['kind'] == 'pokemon' and row.get('status') != 'fallo'
            for side in row['sides'] if os.path.isdir(os.path.join(SPRITES, f"{row['id']}-{side}"))]
    names = showdown_names(sorted({i for i, _ in jobs}))
    wanted = {(i, s): candidates(names[i], s) for i, s in jobs if names.get(i)}
    urls = api_urls(sorted({t for options in wanted.values() for t in options}))
    rows = []
    for (identifier, side), options in sorted(wanted.items()):
        row = {'sprite': f'{identifier}-{side}', 'name': names[identifier], 'reference': None, 'distance': None}
        title = next((t for t in options if t in urls), None)
        if title:
            path = os.path.join(OUT, title)
            if not os.path.exists(path):
                request = urllib.request.Request(urls[title], headers={'User-Agent': AGENT})
                with open(path, 'wb') as handle:
                    handle.write(urllib.request.urlopen(request, timeout=30).read())
                time.sleep(PAUSE / 2)
            row['reference'] = path
            row['distance'] = palette_distance(middle_frame(row['sprite']), first_frame(path))
        rows.append(row)
    rows.sort(key=lambda r: (r['distance'] is None, -(r['distance'] or 0)))
    json.dump(rows, open(os.path.join(OUT, 'informe.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    paths = sheets(rows)
    missing = sum(1 for r in rows if not r['reference'])
    print(f'{len(rows)} sprites; {len(rows) - missing} con referencia; {missing} sin referencia; {len(paths)} hojas en {os.path.relpath(OUT, ROOT)}')


if __name__ == '__main__':
    sys.exit(main())
