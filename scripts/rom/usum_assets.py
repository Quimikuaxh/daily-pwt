"""Piezas de la interfaz de USUM que usa el Daily Battle Tree, copiadas de la caché a `public/ui/usum/` (DEC-112 a DEC-114).

Las maquetas aprobadas (`docs/maquetas/arbol/`, `src/mocks/arbol.tsx`) leen la caché sin versionar; la web lee de aquí. La lista `PIECES`
es exactamente lo que usan las maquetas: si una pantalla necesita otra pieza, se añade aquí y se vuelve a lanzar. Además:

- las tres fuentes de la ROM (hoja PNG y tabla JSON de `gen:usum-font`) a `public/ui/usum/fuentes/`;
- los renders del escenario (`gen:arbol-field`) a `public/ui/usum/escenario/`;
- las ilustraciones VS de los 22 rivales (WikiDex, `VS_<Nombre>_SL.png`, 400 × 240; Kukui, la de USUL) a `public/ui/usum/vs/<id>.png`. Se
  bajan a la caché la primera vez (con pausa entre peticiones) y luego se reutilizan.

Escribe `public/ui/usum/manifest.json` con origen y SHA-256 de cada fichero. `--comprobar` no escribe nada y falla si algún fichero
versionado no coincide con lo que se generaría (para CI no vale: necesita la caché de la ROM; es para revisar una regeneración en local).

Uso: `npm run gen:usum-assets [-- --comprobar]` (antes `gen:usum-ui`, `gen:usum-font`, `gen:usum-relabel` y `gen:arbol-field`).
"""
import hashlib
import json
import os
import shutil
import sys
import time
import tempfile
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.environ.get('USUM_ASSET_CACHE', os.path.join(ROOT, 'scripts', '.cache', 'arbol'))
UI = os.path.join(CACHE, 'usum-ui')
OUT = os.path.join(ROOT, 'public', 'ui', 'usum')
AGENT = 'daily-pwt-assets/1.0'

# Pieza publicada → textura de la caché de `gen:usum-ui` (carpeta = archivo y entrada de la ROM).
PIECES = {
    'interfaz/fondo-menu.png': 'a-0-6-7-0/Battle_BG_00_mmj.png',
    'interfaz/categorias.png': 'a-0-6-7-1/waza_icon_all.png',
    'interfaz/iris.png': 'a-0-6-7-2/Battle_intro_00.png',
    'interfaz/atras.png': 'a-0-6-7-3/BackButton_Basic_00.png',
    'interfaz/atras-mascara.png': 'a-0-6-7-3/BackButton_Basic_Alpha_00.png',
    'interfaz/boton-b.png': 'a-0-6-7-3/ButtonIcon_B.png',
    'interfaz/menu-botones.png': 'a-0-6-7-4/Battle_MainButton_All_mmj_diario.png',
    'interfaz/menu-botones-mascara.png': 'a-0-6-7-4/Battle_MainButton_All_mmj_alpha.png',
    'interfaz/menu-bandeja-icono.png': 'a-0-6-7-4/Battle_IconBG_00_mmj.png',
    'interfaz/menu-info.png': 'a-0-6-7-4/Battle_info.png',
    'interfaz/titulo-victoria.png': 'a-0-6-7-4/Titulo_Victoria.png',
    'interfaz/titulo-derrota.png': 'a-0-6-7-4/Titulo_Derrota.png',
    'interfaz/movimiento-cuerpo.png': 'a-0-6-7-8/Battle_Button_BG_01a.png',
    'interfaz/movimiento-marco.png': 'a-0-6-7-8/Battle_Button_BG_01b.png',
    'interfaz/info.png': 'a-0-6-7-8/Common_Button_Info_00.png',
    'interfaz/megaevolucion.png': 'a-0-6-7-8/Battle_Megashinka_g.png',
    'interfaz/poder-z.png': 'a-0-6-7-8/Grpfont_Battle_Zenryoku.png',
    'interfaz/ps-rival.png': 'a-0-6-8-0/Battle_HPBG_00.png',
    'interfaz/ps-jugador.png': 'a-0-6-8-0/Battle_HPBG_01.png',
    'interfaz/ps-fondo.png': 'a-0-6-8-0/Battle_Hpgauge_00.png',
    'interfaz/ball.png': 'a-0-6-8-0/Battle_IcnBall_00.png',
    'interfaz/ball-estado.png': 'a-0-6-8-0/Battle_IcnBall_01.png',
    'interfaz/ball-debilitado.png': 'a-0-6-8-0/Battle_IcnBall_02.png',
    'interfaz/mensaje.png': 'a-0-6-8-0/BG_Msg.png',
    'interfaz/lista-fondo-cambio.png': 'a-0-7-9-0/FieldStatus_BG_06.png',
    'interfaz/lista-fondo-datos.png': 'a-0-7-9-0/FieldStatus_BG_05.png',
    'interfaz/lista-ps-marco.png': 'a-0-7-9-0/Battle_Hpgauge_01.png',
    'interfaz/lista-exp-marco.png': 'a-0-7-9-0/Battle_Hpgauge_04.png',
    'interfaz/sexo-m.png': 'a-0-7-9-0/Icon_Gender_M.png',
    'interfaz/sexo-f.png': 'a-0-7-9-0/Icon_Gender_F.png',
    'interfaz/objeto.png': 'a-0-7-9-0/Icon_Item.png',
    'interfaz/boton-blanco-izquierda.png': 'a-0-7-9-0/SelectButton_Basic_White_00.png',
    'interfaz/boton-blanco-derecha.png': 'a-0-7-9-0/SelectButton_Basic_White_02.png',
    'interfaz/ventana-esquina.png': 'a-0-7-9-0/Window_Basic_00.png',
    'interfaz/ventana-relleno.png': 'a-0-7-9-0/Window_Basic_01.png',
    'interfaz/estado-fondo-propio.png': 'a-0-6-7-9/Battle_BG_02.png',
    'interfaz/estado-fondo-rival.png': 'a-0-6-7-9/Battle_BG_02b.png',
    'interfaz/estado-dibujo.png': 'a-0-6-7-9/Battle_BG_pattern_00.png',
    'interfaz/estado-baja.png': 'a-0-6-7-9/Battle_Cur_00a.png',
    'interfaz/estado-sube.png': 'a-0-6-7-9/Battle_Cur_00b.png',
    'interfaz/estado-puntos.png': 'a-0-6-7-9/Battle_Icon_BallNull_00a.png',
    'interfaz/punto-pagina.png': 'a-0-6-7-9/battle_pagedot.png',
    'interfaz/flecha.png': 'a-0-6-7-9/Common_Cursor_03_blue.png',
}
TYPES = ['normal', 'lucha', 'volador', 'veneno', 'tierra', 'roca', 'bicho', 'fantasma', 'acero', 'fuego', 'agua', 'planta', 'electrico',
         'psiquico', 'hielo', 'dragon', 'siniestro', 'hada']
# Rótulos españoles ya grabados en la hoja a/1/2/5; no redibujarlos ni traducirlos.
STATUS_CELLS = {'par': (1, 72), 'slp': (55, 72), 'frz': (109, 72), 'brn': (163, 72),
                'psn': (1, 94), 'tox': (55, 94)}
FONTS = ['general', 'combate', 'numeros']
FIELDS = ['t1', 't2', 'tw']
# id de `data/arbol/trainers.json` → nombre del fichero en WikiDex.
VS = {'rojo': 'VS_Rojo_SL', 'azul': 'VS_Azul_SL', 'destra': 'VS_Destra_SL', 'acromo': 'VS_Acromo_SL', 'cintia': 'VS_Cintia_SL',
      'dexio': 'VS_Dexio_SL', 'aza': 'VS_Aza_SL', 'guzman': 'VS_Guzmán_SL', 'kiawe': 'VS_Kiawe_SL', 'kukui': 'VS_Kukui_USUL',
      'lulu': 'VS_Lulú_SL', 'francine': 'VS_Francine_SL', 'sina': 'VS_Sina_SL', 'blasco': 'VS_Blasco_SL',
      'giovanni': 'VS_Giovanni_USUL', 'helio': 'VS_Helio_USUL',
      'ghechis': 'VS_Ghechis_USUL', 'lysson': 'VS_Lysson_USUL', 'lylia': 'VS_Lylia_USUL', 'chris': 'VS_Chris_SL'}

# Rivales con modelo de ROZA: su ilustración sale de ese modelo (`roza_vs.py`).
ROZA_VS = ['magno', 'aquiles', 'maximo']


def remove_specks(path, limit=30):
    """Borra las motas sueltas de menos de `limit` píxeles opacos que traen algunas capturas (Ghechis)."""
    from PIL import Image
    image = Image.open(path).convert('RGBA')
    alpha, (width, height) = image.getchannel('A').load(), image.size
    pixels, seen, changed = image.load(), set(), False
    for start in ((x, y) for y in range(height) for x in range(width) if alpha[x, y]):
        if start in seen:
            continue
        seen.add(start)
        group = [start]
        for x, y in group:
            for near in ((x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                if 0 <= near[0] < width and 0 <= near[1] < height and alpha[near] and near not in seen:
                    seen.add(near)
                    group.append(near)
        if len(group) < limit:
            changed = True
            for point in group:
                pixels[point] = (0, 0, 0, 0)
    if changed:
        image.save(path, optimize=True)


def vs_art(trainer):
    """Ruta en la caché de la ilustración VS de un rival; la baja de WikiDex si falta."""
    path = os.path.join(CACHE, 'vs', f'{trainer}.png')
    if not os.path.exists(path):
        if os.environ.get('USUM_ASSET_CACHE'):
            sys.exit(f'Falta la ilustración VS en la caché externa (solo lectura): {path}')
        title = 'Archivo:' + VS[trainer] + '.png'
        query = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url', 'titles': title})
        request = urllib.request.Request(f'https://www.wikidex.net/api.php?{query}', headers={'User-Agent': AGENT})
        page = next(iter(json.load(urllib.request.urlopen(request, timeout=30))['query']['pages'].values()))
        url = page['imageinfo'][0]['url']
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'wb') as handle:
            handle.write(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=30).read())
        remove_specks(path)
        time.sleep(1)
    return path, 'https://www.wikidex.net/wiki/' + urllib.parse.quote('Archivo:' + VS[trainer] + '.png')


def status_pieces(folder):
    """Recorta los seis estados de la hoja localizada; conserva la placa original de 50×20."""
    from PIL import Image
    os.makedirs(folder, exist_ok=True)
    with Image.open(os.path.join(UI, 'iconos.png')) as sheet:
        for status, (x, y) in STATUS_CELLS.items():
            sheet.crop((x, y, x + 50, y + 20)).save(os.path.join(folder, f'{status}.png'), optimize=True)


# Píxeles sueltos de la textura de la ROM que se ven en pantalla: (x, y, ancho, alto) en el atlas y el color
# vecino con que se tapan. RIVAL: mancha oscura de 3 × 4 px pegada al borde diagonal, tras la palabra.
RETOUCHES = {
    'interfaz/menu-botones.png': [((219, 161, 3, 4), (255, 214, 4, 255))],
}


def retouch(src, dst, patches):
    """Copia la pieza con los parches aplicados; la caché de la ROM no se toca."""
    from PIL import Image
    with Image.open(src) as image:
        image = image.convert('RGBA')
        for (x, y, w, h), color in patches:
            for px in range(x, x + w):
                for py in range(y, y + h):
                    image.putpixel((px, py), color)
        image.save(dst, optimize=False)
    return dst


def plan(status_folder):
    """[(destino relativo a public/ui/usum, origen absoluto, procedencia)]."""
    rows = []
    for dst, src in PIECES.items():
        path = os.path.join(UI, src)
        if dst in RETOUCHES and os.path.exists(path):
            path = retouch(path, os.path.join(status_folder, dst.replace('/', '_')), RETOUCHES[dst])
        rows.append((dst, path, f'ROM USUM, {src}' + (' (retocada)' if dst in RETOUCHES else '')))
    rows += [(f'estados/{s}.png', os.path.join(status_folder, f'{s}.png'), f'ROM USUM, a/1/2/5 español, celda {xy}') for s, xy in STATUS_CELLS.items()]
    rows += [(f'tipos/{t}.png', os.path.join(UI, 'tipos', f'{t}.png'), 'ROM USUM, a/1/2/5') for t in TYPES]
    for name in FONTS:
        for ext in ('png', 'json'):
            rows.append((f'fuentes/{name}.{ext}', os.path.join(CACHE, 'usum-font', f'{name}.{ext}'), 'ROM USUM, a/0/2/5'))
    rows += [(f'escenario/{v}.png', os.path.join(CACHE, 'field', f'{v}.png'), 'ROM USUM, a/0/8/1 (render)') for v in FIELDS]
    for trainer in ROZA_VS:
        rows.append((f'vs/{trainer}.png', os.path.join(CACHE, 'vs', f'{trainer}.png'), 'ROM ROZA, a/1/3/3 (render, roza_vs.py)'))
    for trainer in VS:
        path, source = vs_art(trainer)
        rows.append((f'vs/{trainer}.png', path, source))
    return rows


def digest(path):
    with open(path, 'rb') as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def run(check=False):
    with tempfile.TemporaryDirectory(prefix='usum-status-') as folder:
        status_pieces(folder)
        publish(plan(folder), check)


def publish(rows, check=False):
    missing = [src for _, src, _ in rows if not os.path.exists(src)]
    if missing:
        sys.exit('Falta en la caché (lanza antes los gen:usum-*, gen:arbol-field y roza_vs.py):\n' + '\n'.join(missing))
    manifest = {dst: {'source': source, 'sha256': digest(src)} for dst, src, source in rows}
    if check:
        bad = [dst for dst, meta in manifest.items()
               if not os.path.exists(os.path.join(OUT, dst)) or digest(os.path.join(OUT, dst)) != meta['sha256']]
        if bad:
            sys.exit('No coinciden con la caché:\n' + '\n'.join(bad))
        print(f'{len(manifest)} ficheros coinciden')
        return
    for dst, src, _ in rows:
        os.makedirs(os.path.dirname(os.path.join(OUT, dst)), exist_ok=True)
        shutil.copyfile(src, os.path.join(OUT, dst))
    with open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8') as handle:
        json.dump(manifest, handle, ensure_ascii=False, indent=1)
        handle.write('\n')
    size = sum(os.path.getsize(os.path.join(OUT, dst)) for dst in manifest)
    print(f'{len(manifest)} ficheros en {os.path.relpath(OUT, ROOT)} ({size / 1024:.0f} KiB)')


if __name__ == '__main__':
    run(check='--comprobar' in sys.argv)
