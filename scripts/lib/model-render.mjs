import { ballTrack } from './ball-render.mjs'
import { tevMaterialInputs } from './model-tev.mjs'

/** Isolate GPU sampling from TEV/lighting without changing production materials. */
export function materialDiagnosticGLSL(mode = '') {
  if (mode === '' || mode === 'tev') return ''
  if (mode === 'albedo') return 'gfOutput.rgb = gfTex0.rgb;'
  if (mode === 'secondary') return 'gfOutput = gfSecondary;'
  throw new Error(`Diagnóstico de material desconocido: ${mode}`)
}

/** FireGeom emits one camera-facing quad per indexed point, not triangles
 * between crater anchors. Keep source indices so skin/color attributes survive.
 */
export function gasBillboardLayout(indices) {
  const source = [], corners = [], triangles = []
  for (const index of indices) {
    const base = source.length
    source.push(index, index, index, index)
    corners.push(-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5)
    triangles.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  return {source, corners, triangles}
}

/** Omit synthetic hulls on opaque components touching translucent accessories.
 * GF exports these trainer positions in the same model space, before skinning.
 * Shared albedo plus shared vertices keeps the exclusion local to the frame,
 * even when a single material also paints the clothes. Never changes the TEV mesh.
 */
export function accessoryOutlineIndices(surfaces) {
  const trainer = m => m.gfMaterial?.vertexShader === 'BattleChara'
  const atlas = m => m.textureUnits?.find(u => u.unit === 0)?.name
  const positionKey = (positions, i) => positions.slice(i * 3, i * 3 + 3).join(',')
  const lenses = surfaces.filter(s => trainer(s.material) && atlas(s.material) &&
    s.material.gfState?.alphaMode === 'BLEND').map(s => ({
    atlas: atlas(s.material), vertices: new Set(s.indices.map(i => positionKey(s.positions, i))),
  }))
  return surfaces.map(surface => {
    const {material, positions, indices} = surface
    const nearby = lenses.filter(s => s.atlas === atlas(material))
    if (!trainer(material) || material.gfState?.alphaMode !== 'OPAQUE' || !nearby.length) return indices
    // Components use index connectivity, not proximity: do not absorb the face
    // or a neighbouring garment into the frame across a small spatial gap.
    const parent = Array.from({length: positions.length / 3}, (_, i) => i)
    const root = i => {
      while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i] }
      return i
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = root(indices[i])
      parent[root(indices[i + 1])] = a
      parent[root(indices[i + 2])] = a
    }
    const components = new Map()
    for (const i of indices) {
      const key = root(i)
      if (!components.has(key)) components.set(key, new Set())
      components.get(key).add(i)
    }
    const excluded = new Set()
    for (const [key, vertices] of components) {
      if ([...vertices].some(i => nearby.some(s => s.vertices.has(positionKey(positions, i))))) excluded.add(key)
    }
    return indices.filter((_, i) => !excluded.has(root(indices[i - i % 3])))
  })
}

/** Cámara de referencia: conserva las unidades para recuperar la escala de combate. */
export function cameraSettings(view = 'front', trainer = false, size = 384) {
  if (!['front', 'back'].includes(view)) throw new Error(`Vista desconocida: ${view}`)
  if (!Number.isInteger(size) || size < 64 || size > 2048) throw new Error('Tamaño entre 64 y 2048 px')
  // Rival y entrenador (de frente, arriba a la derecha) giran hacia la izquierda y el Pokémon del jugador (de espaldas, abajo a la
  // izquierda) hacia la derecha, para que se miren como en el combate del juego. *Descartado:* -22 / 158 (se daban la espalda).
  const azimuth = (trainer ? (view === 'front' ? 20 : 200) : (view === 'front' ? 30 : 210)) * Math.PI / 180
  const elevation = (view === 'front' ? 12 : 8) * Math.PI / 180
  const distance = 1000
  return {
    size, worldHeight: 300, target: [0, 92, 0],
    position: [Math.sin(azimuth) * Math.cos(elevation) * distance,
      92 + Math.sin(elevation) * distance, Math.cos(azimuth) * Math.cos(elevation) * distance],
    fov: 2 * Math.atan(150 / distance) * 180 / Math.PI,
  }
}

/** Bound perspective before fitting the silhouette. Use animated visible vertices,
 * never joints: auxiliary bones need not belong to the painted mesh. A sphere
 * around the target makes the distance independent of front/back orientation.
 * radius/distance <= 1/4 bounds near/far magnification to 5/3. Keep the 300-unit
 * reference plane so spriteScale still recovers world units after the dolly.
 */
export function animationCamera(settings, points) {
  const direction = settings.position.map((v, i) => v - settings.target[i])
  const referenceDistance = Math.hypot(...direction)
  if (!(Number.isFinite(referenceDistance) && referenceDistance > 0 &&
    Number.isFinite(settings.worldHeight) && settings.worldHeight > 0)) throw new Error('Cámara de referencia inválida')
  let radius = 0, count = 0
  for (const [x, y, depth] of points) {
    if (![x, y, depth].every(Number.isFinite)) throw new Error('Geometría no finita')
    // Depth may be negative here: moving the camera must also recover models
    // extending behind the reference camera, before animationFit rejects them.
    radius = Math.max(radius, Math.hypot(x, y, depth - referenceDistance))
    count++
  }
  if (!count) throw new Error('Modelo sin geometría visible')
  const distance = Math.max(referenceDistance, radius * 4)
  return {...settings, distance, referenceDistance, radius,
    position: direction.map((v, i) => settings.target[i] + v * distance / referenceDistance),
    fov: 2 * Math.atan(settings.worldHeight / (2 * distance)) * 180 / Math.PI}
}

/** No duplica el último fotograma: la muestra final coincide con la siguiente vuelta. */
export function frameTimes(duration, fps = 30) {
  if (!(duration > 0) || !Number.isFinite(duration)) throw new Error('Duración positiva y finita')
  if (!Number.isInteger(fps) || fps < 1 || fps > 120) throw new Error('FPS entero entre 1 y 120')
  const count = Math.max(1, Math.round(duration * fps))
  return Array.from({ length: count }, (_, i) => i * duration / count)
}

/** Convierte el manifiesto en trabajos explícitos; los dudosos requieren selección consciente. */
export function manifestJobs(manifest, { includeDoubtful = false } = {}) {
  if (manifest.version !== 1 || !Array.isArray(manifest.models)) throw new Error('Manifiesto de modelos incompatible')
  const seen = new Set()
  return manifest.models.flatMap(row => {
    if (!/^[a-z0-9-]+$/.test(row.id) || seen.has(row.id)) throw new Error(`Id de modelo inválido o repetido: ${row.id}`)
    seen.add(row.id)
    if (!['pokemon', 'trainer', 'object'].includes(row.kind) || !['ok', 'dudoso', 'fallo'].includes(row.status) ||
      !Array.isArray(row.sides) || !row.sides.length || new Set(row.sides).size !== row.sides.length ||
      row.sides.some(s => !['front', 'back'].includes(s))) throw new Error(`Modelo inválido: ${row.id}`)
    if (row.fallback !== undefined && row.fallback !== 'gif') throw new Error(`Fallback inválido: ${row.id}`)
    if (row.fallback === 'gif' || row.pending || row.status === 'fallo' || (row.status === 'dudoso' && !includeDoubtful)) return []
    if (row.file !== `${row.id}.gltf`) throw new Error(`Ruta de modelo inválida: ${row.id}`)
    if (row.track && row.kind !== 'object') throw new Error('Pistas de bola solo para objetos')
    return [{ id: row.id, trainer: row.kind === 'trainer', sides: row.sides, ...(row.track ? { track: ballTrack(row.track) } : {}) }]
  })
}

/** El índice acumulado no debe seguir publicando caras descartadas por el manifiesto. */
export function reconcileSpriteIndex(sprites, manifest) {
  const available = new Set(manifestJobs(manifest, { includeDoubtful: true })
    .flatMap(row => row.sides.map(side => `${row.id}-${side}`)))
  const known = new Set(manifest.models.flatMap(row => ['front', 'back'].map(side => `${row.id}-${side}`)))
  return sprites.filter(row => !known.has(row.name) || available.has(row.name))
}

/** Visible de verdad: three.js no pinta una malla si oculta cualquiera de sus antecesores. Una malla glTF
 * con varias primitivas se carga como un grupo, y la pista de visibilidad se aplica al grupo, no a sus hijas:
 * mirar solo `visible` de la malla metía en el encuadre piezas ocultas (la segunda ancla de Dhelmise).
 */
export function isShown(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false
  return true
}

/** Encuadra la caja proyectada de todo el bucle, sin retener todos los vértices.
 * Los puntos son [x, y, profundidad] en espacio de cámara; el iterable puede
 * recorrer skinning/visibilidad por fotograma. Nunca escala el modelo 3D.
 */
export function animationFit(points, fov, size, padding = 4) {
  if (!(Number.isFinite(fov) && fov > 0 && fov < 180 && Number.isInteger(size) && size >= 64)) throw new Error('Cámara de encuadre inválida')
  if (!(Number.isFinite(padding) && padding >= 0 && padding < size / 2)) throw new Error('Margen de encuadre inválido')
  const tangent = Math.tan(fov * Math.PI / 360)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const [x, y, depth] of points) {
    if (![x, y, depth].every(Number.isFinite) || depth <= 0) throw new Error('Geometría fuera de la cámara')
    minX = Math.min(minX, x / depth); maxX = Math.max(maxX, x / depth)
    minY = Math.min(minY, y / depth); maxY = Math.max(maxY, y / depth)
  }
  const extent = Math.max(maxX - minX, maxY - minY)
  if (!(Number.isFinite(extent) && extent > 0)) throw new Error('Modelo sin silueta proyectada')
  const required = extent / 2 / (1 - 2 * padding / size)
  return { fov: 2 * Math.atan(required) * 180 / Math.PI,
    spriteScale: tangent / required, padding,
    center: [(minX + maxX) / 2, (minY + maxY) / 2],
    bounds: {minX, minY, maxX, maxY} }
}

/** Reencuadra una pose fija por sus píxeles pintados (RGBA de un primer render con `fit`).
 * Cuentan los píxeles macizos (alfa > 160) y 2 px alrededor: el empaquetador (`despeckle`) borra el resto.
 * Solo vale para una pose: en un bucle, el encuadre debe cubrir todos los fotogramas.
 */
export function paintedFit(rgba, fit, fov, size) {
  let left = size, top = size, right = -1, bottom = -1
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (rgba[(y * size + x) * 4 + 3] <= 160) continue
    left = Math.min(left, x); right = Math.max(right, x)
    top = Math.min(top, y); bottom = Math.max(bottom, y)
  }
  if (right < 0) throw new Error('Pose fija sin píxeles pintados')
  const tangent = Math.tan(fit.fov * Math.PI / 360)
  const at = (px, py) => [fit.center[0] + (px / size * 2 - 1) * tangent, fit.center[1] + (1 - py / size * 2) * tangent, 1]
  return animationFit([at(left - 2, top - 2), at(right + 3, bottom + 3)], fov, size, fit.padding)
}

/** Coordenadas en píxeles desde arriba/izquierda; admite anclajes fuera del lienzo. */
export function framingAnchor([x, y, depth], fit, size) {
  if (![x, y, depth].every(Number.isFinite) || depth <= 0) throw new Error('Anclaje fuera de la cámara')
  const tangent = Math.tan(fit.fov * Math.PI / 360)
  return {x: size / 2 * (1 + (x / depth - fit.center[0]) / tangent),
    y: size / 2 * (1 - (y / depth - fit.center[1]) / tangent)}
}

/** Selección estricta, compartida por extracción/render: un typo no produce un lote vacío. */
export function selectJobs(jobs, only) {
  if (!only) return jobs
  const ids = only.split(',')
  if (!ids.length || ids.some(id => !/^[a-z0-9-]+$/.test(id))) throw new Error('Lista --only inválida')
  for (const id of ids) if (!jobs.some(job => job.id === id)) throw new Error(`Id no renderizable: ${id}`)
  return jobs.filter(job => ids.includes(job.id))
}

/** Excepciones por familia de shader GF, nunca por id de Pokémon. */
export function materialPolicy(material, family = []) {
  if (material.gfMaterial?.tev?.version === 1) {
    const shader = material.gfMaterial.fragmentShader
    const inputs = tevMaterialInputs(material, family)
    const flameFamily = [material, ...family].some(m => tevMaterialInputs(m).paletteFire)
    const gasFamily = family.some(m => tevMaterialInputs(m).smoke)
    return {
      tev: true, shader: material.gfMaterial.fragmentShader, vertexColors: true,
      // Auxiliary geometry needs the original vertex/geometry program, beyond TEV.
      helper: /FireSten_cotoise|^FireGeom_|megagangar_Mask/.test(shader) ||
        (/^FireCore_/.test(material.gfMaterial.fragmentShader) && family.some(m => /FireSten_cotoise/.test(m.gfMaterial?.fragmentShader || ''))),
      // Invisible FireWing stencil shells can lie in front of their color pass.
      // They must not occlude it when exported onto a transparent framebuffer.
      stencilMaskOnly: /^FireCore_FireWing/.test(shader),
      gasBillboard: gasFamily && /^FireGeom_/.test(shader),
      // Projected glow needs the vertex/scene controller; the normal-based UV
      // fallback paints a persistent halo during idle. Omit only this additive pass.
      idleHidden: (gasFamily && /^FireCore_/.test(shader)) ||
        (/pm_chonchie_Glow/.test(shader) && material.gfState.alphaMode === 'BLEND' &&
        material.gfState.blendFactors?.join(',') === '6,1,6,1'),
      // pokabu_Tail suma luz (SRC_ALPHA/ONE) con alfa opaco: sobre el lienzo transparente su fondo
      // negro quedaba como un halo negro (Azumarill, Volbeat). Cobertura desde la intensidad RGB.
      glow: /pm_pokabu_Tail/.test(shader) && material.gfState.alphaMode === 'BLEND' &&
        material.gfState.blendFactors?.[1] === 1,
      // The incandescent disks are layered open surfaces, not closed bodies:
      // an opaque back-face hull writes depth over their interior, leaving rings.
      // An extruded back-face hull thickens open expression geometry (e.g. lips).
      // `gfSilhouetteOutline` (ROZA) never writes depth, so it cannot leak over lips or hands.
      outline: material.gfSilhouetteOutline ? material.gfState.alphaMode === 'OPAQUE' : !material.gfExpressionSurface && shader !== 'PDC_pm_mikaruge_IncALW' &&
        !(shader === 'PDC_pm_rotom_BodyALW' && family.some(m => m.gfMaterial?.fragmentShader === 'PDC_pm_mikaruge_IncALW')) &&
        !flameFamily && !inputs.incandescent && !inputs.layeredAlbedo &&
        !/^Fire|_FireBelt/.test(shader) && material.gfMaterial.edgeType === 0 && material.gfState.alphaMode === 'OPAQUE',
      approximation: 'fragment-lighting-and-vertex-shader',
    }
  }
  const shader = material.gfMaterial?.fragmentShader || ''
  const colors = material.gfMaterial?.constantColors || []
  const smoke = /FireSten_cotoise/.test(shader) || (/^FireCore_/.test(shader) && family.some(m => /FireSten_cotoise/.test(m.gfMaterial?.fragmentShader || '')))
  const core = /^FireCore_FireWing/.test(shader) && !smoke
  // El cinturón de fuego de Incineroar (`PDC_pm0846_tora3_FireBelt…`) es el mismo efecto que FireSten (ruido + colores constantes 3 y 4)
  // con otro nombre; sin esta regla salía negro.
  const effect = (/^FireSten_/.test(shader) || /_FireBelt/.test(shader)) && !smoke
  const helper = smoke || (!core && /^FireCore_/.test(shader)) || /^FireGeom_|megagangar_Mask/.test(shader)
  const environment = /pm_desukarn_Env/.test(shader)
  const incandescent = /pm_reshiram_BodyInc|0876_Orange_Eye/.test(shader)
  const orangeFamily = family.some(m => /0876_Orange_Eye/.test(m.gfMaterial?.fragmentShader || ''))
  // BodyInc comparte familia con los ojos, pero el cuerpo necesita volumen y brillo.
  const shaded = orangeFamily && /_Body1\.tga$/.test(material.textures?.[0] || '')
  // El cuerpo fino de Fire (Moltres) desaparece bajo el escalón toon y el contorno.
  // Acotar por atlas conserva Rapidash y las otras familias de fuego.
  const fireBody = /^pm0146_00_(Body|Eye)1\.tga$/.test(material.textures?.[0] || '')
  const firePalette = family.find(m => /^FireSten_lizardon/.test(m.gfMaterial?.fragmentShader || ''))?.gfMaterial?.constantColors
  // Las capas de una misma superficie no deben taparse con contornos negros.
  const specialSurface = family.some(m => /pm_desukarn_Env|0876_Orange_Eye/.test(m.gfMaterial?.fragmentShader || ''))
  const unlit = !shaded && (environment || incandescent || specialSurface || fireBody)
  const multiply = /betbeton_Beto/.test(shader)
  const palette = /pm_Abetbeton/.test(shader)
  const glow = /pm_pokabu_Tail/.test(shader)
  const wing = /yellow_Hane/.test(shader)
  return {
    belt: /_FireBelt/.test(shader),
    shader, effect, core, smoke, helper, environment, incandescent, unlit, shaded, multiply, wing, palette, glow,
    // PTS usa RGB de vértice como control del shader, no como multiplicador.
    vertexColors: !/^PTS_/.test(shader) && !effect && !core && !wing && !unlit && !shaded,
    outline: !unlit && !shaded && !core && !effect && !helper && !multiply && !wing && !palette && !glow && !/^PTS_|pururill|Neon|bubble|JellyBody/.test(shader) && material.gfState.alphaMode === 'OPAQUE',
    color: wing ? colors[0]?.slice(0, 3) : core ? (firePalette?.[3] || [255, 80, 0]).slice(0, 3) : effect ? colors[3]?.slice(0, 3) : null,
    color2: core ? (firePalette?.[4] || [255, 210, 0]).slice(0, 3) : effect ? colors[4]?.slice(0, 3) : null,
    // FireWing aporta cobertura visible; FireGeom conserva su función auxiliar.
    approximation: unlit || shaded || core || effect || helper || multiply || wing || palette || glow,
  }
}

/** PICA 0x40: descartar ninguna cara, las delanteras o las traseras. */
export function materialSide(state) {
  if (state.cullMode == null || state.cullMode === 0) return 'double'
  if (state.cullMode === 1) return 'back'
  if (state.cullMode === 2) return 'front'
  throw new Error(`Culling PICA desconocido: ${state.cullMode}`)
}
