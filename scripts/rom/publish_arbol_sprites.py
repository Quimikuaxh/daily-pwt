"""Recodifica PNG originales a WebP q90; conserva los renders y glTF de origen."""
import hashlib
import json
import math
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import sys

from PIL import Image, features
from pack_model_sprites import despeckle, frame_delays


def sha(data):
    return hashlib.sha256(data).hexdigest()


def visible_bounds(path):
    """Unión de la silueta del WebP publicado; mantiene estable el encuadre del bucle."""
    bounds = None
    with Image.open(path) as image:
        for frame in range(image.n_frames):
            image.seek(frame)
            box = image.convert('RGBA').getchannel('A').getbbox()
            if box:
                bounds = box if bounds is None else (
                    min(bounds[0], box[0]), min(bounds[1], box[1]),
                    max(bounds[2], box[2]), max(bounds[3], box[3]))
    if bounds is None:
        raise ValueError(f'{path}: sprite vacío')
    return list(bounds)


def sprite_anchor(metadata):
    """v2 fija el origen proyectado con frustum desplazado; v1 usa la cámara común."""
    if 'anchor' in metadata:
        anchor = metadata['anchor']
        coordinates = [anchor.get('x'), anchor.get('y')] if isinstance(anchor, dict) else anchor
        if (not isinstance(coordinates, list) or len(coordinates) != 2
                or any(not isinstance(n, (int, float)) or not math.isfinite(n) for n in coordinates)):
            raise ValueError('Anclaje de sprite inválido')
        return anchor
    if metadata.get('framing', {}).get('version', 1) >= 2:
        raise ValueError('El encuadre v2 requiere su anclaje en píxeles')
    camera = metadata['camera']
    target, position = camera['target'], camera['position']
    delta = [p - t for p, t in zip(position, target)]
    distance = math.sqrt(sum(d*d for d in delta))
    horizontal = math.hypot(delta[0], delta[2])
    depth = distance + target[1] * delta[1] / distance
    focal = metadata['height'] / (2 * math.tan(math.radians(camera['fov']) / 2))
    return [metadata['width'] / 2, metadata['height'] / 2 + target[1] * horizontal / distance * focal / depth]

def publish(source, output, plan, check):
    source, output = Path(source), Path(output)
    settings = dict(quality=90, method=6, alpha_quality=100, lossless=False, loop=0)
    previous_path = output / 'manifest.json'
    previous = json.loads(previous_path.read_text()) if previous_path.exists() else {}
    old = {s['name']: s for s in previous.get('sprites', [])}
    encoder = dict(pillow=Image.__version__, libwebp=features.version('webp'))

    checkpoint = output.parents[2] / ('scripts/.cache/arbol/published-sprites3d-fijos' if output.name == 'arbol3d-fijo' else 'scripts/.cache/arbol/published-sprites3d')
    trusted_stamps = set()
    if not check:
        checkpoint.mkdir(parents=True, exist_ok=True)
        for job in plan['jobs']:
            stamp = checkpoint / f"{job['name']}.json"
            if stamp.exists():
                saved = json.loads(stamp.read_text())
                if saved['settings'] == settings and saved['encoder'] == encoder:
                    old[job['name']] = saved['sprite']
                    trusted_stamps.add(job['name'])

    # Prepara plugins antes de crear los procesos de codificación.
    Image.init()
    import numpy  # noqa: F401
    with ProcessPoolExecutor(max_workers=plan.get('workers', 4)) as executor:
        published = {s['name']: s for s in previous.get('sprites', [])}
        tasks = [(job, str(source), str(output), settings, encoder,
                  published.get(job['name'], {}) if job.get('keep') else old.get(job['name'], {}),
                  (previous.get('settings') == settings and previous.get('encoder') == encoder) or job['name'] in trusted_stamps, check)
                 for job in plan['jobs']]
        sprites = list(executor.map(convert, tasks))
    result = dict(version=1, source='USUM: renders PNG locales de render-arbol-models.mjs; Game Freak / Nintendo / The Pokémon Company',
                  settings=settings, encoder=encoder, modelManifestSha256=sha(Path(plan['modelManifest']).read_bytes()),
                  fallback=plan['fallback'], sprites=sprites)
    text = json.dumps(result, indent=2, ensure_ascii=False) + '\n'
    if check:
        if previous_path.read_text() != text:
            raise ValueError('Manifiesto 3D desactualizado')
    else:
        previous_path.write_text(text)


def convert(task):
    job, source, output, settings, encoder, cached, profile_matches, check = task
    source, output = Path(source), Path(output)
    name = job['name']
    if job.get('keep'):
        # --solo: conserva la entrada publicada si el WebP sigue siendo el suyo.
        dest = output / f'{name}.webp'
        if not cached or not dest.exists() or cached.get('sha256') != sha(dest.read_bytes()):
            raise ValueError(f'{name}: no hay publicación previa que conservar')
        return cached
    print(f'Procesando {name}', flush=True)
    folder = source / name
    metadata_bytes = (source / f'{name}.sprite.json').read_bytes()
    metadata = json.loads(metadata_bytes)[0]
    frames_metadata = (folder / 'frames.json').read_bytes()
    raw = json.loads(frames_metadata)
    if (metadata['name'] != name or not raw['frames'] or len(raw['frames']) != len(raw['times'])
            or metadata['width'] != raw['width'] or metadata['height'] != raw['height']
            or not math.isfinite(metadata['spriteScale']) or metadata['spriteScale'] <= 0):
        raise ValueError(f'{name}: metadatos de render incoherentes')
    anchor = sprite_anchor(metadata)
    static = job.get('static', False)
    if not static and abs(raw['fps'] - 30) > .01:
        raise ValueError(f'{name}: se requiere el render original a 30 fps')
    fingerprint = hashlib.sha256(metadata_bytes + frames_metadata)
    for filename in (raw['frames'][:1] if static else raw['frames']):
        fingerprint.update((folder / filename).read_bytes())
    digest = fingerprint.hexdigest()
    dest = output / f'{name}.webp'
    reusable = ((not static or (cached.get('frames') == 1 and cached.get('duration') == 0))
                and profile_matches
                and cached.get('origin', {}).get('sha256') == digest and dest.exists()
                and cached.get('sha256') == sha(dest.read_bytes()))
    if reusable and not check:
        dest.with_suffix('.tmp').unlink(missing_ok=True)
    if not reusable:
        if check:
            raise ValueError(f'{name}: publicación ausente o desactualizada')
        frames = []
        for filename in (raw['frames'][:1] if static else raw['frames']):
            with Image.open(folder / filename) as im:
                frames.append(despeckle(im.convert('RGBA')))
        temporary = output / f'{name}.tmp'
        if static:
            frames[0].save(temporary, format='WEBP', **settings)
        else:
            frames[0].save(temporary, format='WEBP', save_all=True, append_images=frames[1:],
                           duration=frame_delays(raw['times'], raw['duration']), **settings)
        temporary.replace(dest)
    content = dest.read_bytes()
    sprite = dict(name=name, id=job['id'], side=job['side'], kind=job['kind'],
                width=metadata['width'], height=metadata['height'], spriteScale=metadata['spriteScale'],
                anchor=anchor, bounds=visible_bounds(dest), duration=0 if static else raw['duration'], frames=1 if static else len(raw['frames']),
                bytes=len(content), sha256=sha(content),
                origin=dict(path=f'scripts/.cache/arbol/frontales/todo/{name}' if static else f'scripts/.cache/arbol/sprites3d/{name}', sha256=digest,
                            metadataSha256=sha(metadata_bytes), model=job.get('source')))
    # v1 ya publicado no incluía framing: conserva su manifiesto al comprobarlo.
    if metadata.get('framing', {}).get('version', 1) >= 2:
        sprite['framing'] = metadata['framing']
    if not check:
        checkpoint = output.parents[2] / ('scripts/.cache/arbol/published-sprites3d-fijos' if output.name == 'arbol3d-fijo' else 'scripts/.cache/arbol/published-sprites3d') / f'{name}.json'
        temporary = checkpoint.with_suffix('.tmp')
        temporary.write_text(json.dumps(dict(settings=settings, encoder=encoder, sprite=sprite)))
        temporary.replace(checkpoint)
    return sprite



if __name__ == '__main__':
    plan_text = ''.join(sys.argv[sys.argv.index('--plan-json') + 1:]) if '--plan-json' in sys.argv else Path(sys.argv[3]).read_text()
    publish(sys.argv[1], sys.argv[2], json.loads(plan_text), '--comprobar' in sys.argv)
