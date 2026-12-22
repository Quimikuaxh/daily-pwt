import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { importScript, readJson } from '../../src/test-utils/paths'

const load = () => importScript('scripts/lib/model-render.mjs')

describe('Control de sombra de PokeNormal/pururill', () => {
  // Captured Eye/BodyAPururill00 program; no ROM/cache/browser dependency.
  const material = () => ({
    gfState: {alphaMode: 'OPAQUE', alphaTest: 16},
    gfMaterial: {vertexShader: 'PokeNormal', fragmentShader: 'PDC_pm_pururill_BodyALW', edgeType: 0,
      tev: {version: 1, bufferColor: [0, 0, 0, 255], stages: [
        [1, [3,14,14], [0,0,2], 4, [2,2,14], [2,6,1], [213,201,200,0]],
        [4, [3,15,15], [0,0,2], 0, [3,15,15], [0,0,0], [213,201,200,0]],
        [8, [2,15,15], [8,0,0], 8, [0,14,2], [4,0,4], [0,0,0,0]],
        [4, [13,15,0], [0,0,12], 2, [0,15,15], [0,0,0], [0,0,0,0]],
        [8, [14,15,15], [0,2,0], 0, [4,15,15], [0,0,0], [112,83,112,0]],
        [1, [15,14,0], [0,0,2], 0, [15,15,15], [0,0,0], [255,255,255,0]],
      ].map(([colorOperation, colorSources, colorOperands, alphaOperation, alphaSources, alphaOperands, constant], i) => ({
        colorOperation, colorSources, colorOperands, alphaOperation, alphaSources, alphaOperands, constant,
        colorScale: 1, alphaScale: 1, updateColorBuffer: i === 1, updateAlphaBuffer: false,
      }))}},
  })

  it('releases the forced tinted buffer while preserving all TEV stages, alpha and LUT lighting', async () => {
    const {generateMaterialTevGLSL, generateTevGLSL, tevMaterialInputs,
      generateMaterialLightingGLSL, generateLightingLutGLSL} = await importScript('scripts/lib/model-tev.mjs')
    const m = material(), snapshot = structuredClone(m)
    const raw = generateTevGLSL(m.gfMaterial.tev, m.gfState.alphaTest, m.gfState.alphaMode)
    expect(tevMaterialInputs(m).vertexShadowOverride).toBe(true)
    expect(generateMaterialTevGLSL(m)).toBe('gfVertex.b = 0.0;\n' + raw)
    expect(raw).toContain('mix(gfPrevious.rgb, gfBuffer.rgb, gfVertex.bbb)')
    expect(generateMaterialLightingGLSL(m)).toBe(generateLightingLutGLSL(m.gfState))
    expect(m).toEqual(snapshot)
  })

  it('keeps ordinary ShadowALW, other vertex programs and other combiners unchanged', async () => {
    const {generateMaterialTevGLSL, generateTevGLSL, tevMaterialInputs} = await importScript('scripts/lib/model-tev.mjs')
    const controls = Array.from({length: 6}, material)
    controls[0].gfMaterial.fragmentShader = 'PDC_Body_ShadowALW'
    controls[1].gfMaterial.vertexShader = 'Poke'
    controls[2].gfMaterial.tev.stages[3].colorOperands = [0,0,2]
    controls[3].gfMaterial.tev.stages[3].colorSources = [15,13,0]
    controls[4].gfMaterial.tev.stages[1].updateColorBuffer = false
    controls[5].gfMaterial.tev.stages[3].colorOperation = 0
    for (const m of controls) {
      expect(tevMaterialInputs(m).vertexShadowOverride).toBe(false)
      expect(generateMaterialTevGLSL(m)).toBe(generateTevGLSL(m.gfMaterial.tev, 16, 'OPAQUE'))
    }
  })

  // Captured family palettes: all 13 intentionally change alongside Tsareena.
  // SHA-256 of generateMaterialTevGLSL from origin/main at
  // 5b132f057d17c89dab3119050e10880c5245975a, computed from the actual glTFs.
  const regressions = [
    {id: 'masquerain', names: ['Eye', 'BodyPururill00'], tint: [193,197,204,0], alpha: 51,
      highlight: [255,248,178,0], hash: '1c1f66f8621c93510daabc716687bafaa20e29c289756fca5e65a6e37da90178'},
    {id: 'masquerain', names: ['BodyPururill01'], tint: [204,204,204,0], alpha: 0,
      highlight: [255,248,178,0], hash: 'aa740f923c78d40ce5ae8b9b964b4c34324a4c7a042a38227ed713d08f314e3b'},
    {id: 'jellicent', names: ['BodyPururill00', 'Eye'], tint: [165,205,230,0], alpha: 76,
      highlight: [73,82,83,0], hash: 'a3d6002b9db5c3a3926576f0f38f19d2882c8ecee7735266eb328593efb1f391'},
    {id: 'jellicent', names: ['BodyPururill02'], tint: [165,205,230,0], alpha: 153,
      highlight: [73,82,83,0], hash: '4524b122731f525410219aa55798f7107aca2295fa8e513abad5448c3a251e10'},
    {id: 'jellicent', names: ['BodyPururill01'], tint: [196,205,235,0], alpha: 76,
      highlight: [73,82,83,0], hash: '31f645e0152ca17b0347d129e0dd3e848ceba56f10a42b7490ef18d4771e8bfe'},
    {id: 'jellicent', names: ['BodyPururillVco'], tint: [165,205,230,0], alpha: 102,
      highlight: [73,82,83,0], hash: 'a321e5d1c73541d355e15d65b3b3260abd9366640f4dead34c4ba8d8a462e7fd'},
    {id: 'altariamega', names: ['BodyAPururill00', 'BodyAPururill01', 'BodyAPururillVco00',
      'BodyAPururillVco01', 'BodyBPururillVco'], tint: [227,244,249,0], alpha: 0,
      highlight: [124,17,178,0], hash: '9da4b2fb23438760f21a2e8b51bfbdb896e55686be9fc501ed00b24a8549a5a5'},
  ].flatMap(row => row.names.map(name => ({...row, name})))

  it.each(regressions)('releases the approved family shadow for $id/$name', async ({name, tint, alpha, highlight, hash}) => {
    const {generateMaterialTevGLSL, generateTevGLSL, tevMaterialInputs} = await importScript('scripts/lib/model-tev.mjs')
    const m = material()
    m.gfMaterial.edgeType = name.includes('Vco') ? 1 : 0
    const constants = [tint, tint, [0,0,0,alpha], [0,0,0,0], highlight, [255,255,255,0]]
    m.gfMaterial.tev.stages.forEach((s, i) => { s.constant = [...constants[i]] })
    const glsl = generateMaterialTevGLSL(m)
    expect(tevMaterialInputs(m).vertexShadowOverride).toBe(true)
    const raw = generateTevGLSL(m.gfMaterial.tev, 16, 'OPAQUE')
    expect(glsl).toBe('gfVertex.b = 0.0;\n' + raw)
    // Keep the origin/main fingerprint of the unmodified stages/alpha.
    expect(createHash('sha256').update(raw).digest('hex')).toBe(hash)
  })

  // Real controls from the same four models, including all wing passes. Programs
  // are shared in the fixture; palettes remain data, never applicability filters.
  const controls = readJson('scripts/fixtures/arbol/tev-shadow-controls.json')
  type ControlRow = { id: string, name: string, program: string, constants: number[][], state: unknown, vertexShader: string, fragmentShader: string, edgeType: number, sha256: string }
  it.each(controls.materials as ControlRow[])('preserves origin/main GLSL for control $id/$name', async (row: ControlRow) => {
    const {generateMaterialTevGLSL, tevMaterialInputs} = await importScript('scripts/lib/model-tev.mjs')
    const tev = structuredClone(controls.programs[row.program])
    tev.stages.forEach((stage: {constant: number[]}, i: number) => { stage.constant = row.constants[i] })
    const m = {gfState: row.state, gfMaterial: {
      vertexShader: row.vertexShader, fragmentShader: row.fragmentShader, edgeType: row.edgeType, tev,
    }}
    expect(tevMaterialInputs(m).vertexShadowOverride).toBe(false)
    expect(createHash('sha256').update(generateMaterialTevGLSL(m)).digest('hex')).toBe(row.sha256)
  })

  it('does not restrict the family fallback by palette, edge, coverage or stage zero', async () => {
    const {tevMaterialInputs} = await importScript('scripts/lib/model-tev.mjs')
    const controls = [material(), material(), material(), material()]
    const firstConstant = controls[0].gfMaterial.tev.stages[4].constant as number[]
    firstConstant[0]++
    controls[1].gfMaterial.edgeType = 1
    controls[2].gfState.alphaMode = 'BLEND'
    controls[3].gfMaterial.tev.stages[0].colorOperation = 0
    for (const m of controls) expect(tevMaterialInputs(m).vertexShadowOverride).toBe(true)
  })
})

describe('Diagnóstico aislado de materiales', () => {
  it('separates sampled albedo and secondary lighting while preserving normal TEV', async () => {
    const { materialDiagnosticGLSL } = await load()
    expect(materialDiagnosticGLSL()).toBe('')
    expect(materialDiagnosticGLSL('tev')).toBe('')
    expect(materialDiagnosticGLSL('albedo')).toBe('gfOutput.rgb = gfTex0.rgb;')
    expect(materialDiagnosticGLSL('secondary')).toBe('gfOutput = gfSecondary;')
    expect(() => materialDiagnosticGLSL('../sprites3d')).toThrow('desconocido')
    expect(() => materialDiagnosticGLSL('typo')).toThrow('desconocido')
  })
})

describe('Superficies de expresión de entrenadores', () => {
  it('omits synthetic lip hulls from ROM-tagged faces, including unnamed Mouth materials', async () => {
    const { materialPolicy } = await load()
    const body = {gfMaterial: {fragmentShader: 'CDC_ba_BodyALW', edgeType: 0, tev: {version: 1}},
      gfState: {alphaMode: 'OPAQUE'}}
    // Kukui's BodyB receives the tag from its unit-zero GFMotion track;
    // other trainers' Eye/Mouth surfaces also receive it, even without tracks.
    expect(materialPolicy(body).outline).toBe(true)
    expect(materialPolicy({...body, gfExpressionSurface: true}).outline).toBe(false)
    expect(materialPolicy({...body, gfExpressionSurface: false}).outline).toBe(true)
    // Modelos de ROZA: contorno de silueta en toda superficie opaca, también donde `edgeType` lo quita; nunca en los cristales.
    expect(materialPolicy({...body, gfMaterial: {...body.gfMaterial, edgeType: 1}}).outline).toBe(false)
    expect(materialPolicy({...body, gfMaterial: {...body.gfMaterial, edgeType: 1}, gfSilhouetteOutline: 0.6}).outline).toBe(true)
    expect(materialPolicy({...body, gfState: {...body.gfState, alphaMode: 'BLEND'}, gfSilhouetteOutline: 0.6}).outline).toBe(false)
    expect(body.gfState.alphaMode).toBe('OPAQUE')
  })
})

describe('Contorno de accesorios translúcidos de entrenadores', () => {
  it('excludes the connected frame, preserving clothes in the same primitive and the color pass', async () => {
    const { accessoryOutlineIndices } = await load()
    const material = {gfMaterial: {vertexShader: 'BattleChara'}, gfState: {alphaMode: 'OPAQUE'},
      textureUnits: [{unit: 1, name: 'rim'}, {unit: 0, name: 'shared-atlas'}]}
    const body = {material, positions: [0,0,0, 1,0,0, 0,1,0, 0,0,0.1, 1,0,0.1, 0,1,0.1,
      0,10,0, 1,10,0, 0,11,0], indices: [0,1,2, 1,3,2, 3,4,5, 6,7,8]}
    const lens = {material: {...material, gfState: {alphaMode: 'BLEND'}},
      positions: [0,0,0, 0.8,0.2,0.1, 0.2,0.8,0], indices: [0,1,2]}
    const snapshot = structuredClone([body, lens])
    // Both sides of the lenses may be separate passes. Names/colors are irrelevant.
    expect(accessoryOutlineIndices([body, lens, lens])).toEqual([[6,7,8], [0,1,2], [0,1,2]])
    expect([body, lens]).toEqual(snapshot)
    expect(accessoryOutlineIndices([body])).toEqual([body.indices])
    const otherAtlas = {...lens, material: {...lens.material, textureUnits: [{unit: 0, name: 'other'}]}}
    expect(accessoryOutlineIndices([body, otherAtlas])[0]).toEqual(body.indices)
    // Overlapping bounds alone are insufficient (e.g. Kukui's long BodyF).
    const detached = {...lens, positions: [0.2,0.2,0, 0.8,0.2,0.1, 0.2,0.8,0]}
    expect(accessoryOutlineIndices([body, detached])[0]).toEqual(body.indices)
    const pokemon = {...body, material: {...material, gfMaterial: {vertexShader: 'PokeNormal'}}}
    expect(accessoryOutlineIndices([pokemon, lens])[0]).toEqual(body.indices)
    const noAtlas = {...body, material: {...material, textureUnits: []}}
    expect(accessoryOutlineIndices([noAtlas, lens])[0]).toEqual(body.indices)
  })

  it('allows a whole accessory primitive to have no synthetic hull', async () => {
    const { accessoryOutlineIndices } = await load()
    const material = {gfMaterial: {vertexShader: 'BattleChara'}, gfState: {alphaMode: 'OPAQUE'},
      textureUnits: [{unit: 0, name: 'atlas'}]}
    const frame = {material, positions: [0,0,0, 1,0,0, 0,1,0], indices: [0,1,2]}
    const lens = {...frame, material: {...material, gfState: {alphaMode: 'BLEND'}}}
    expect(accessoryOutlineIndices([frame, lens])).toEqual([[], [0,1,2]])
  })
})

describe('Nubecillas dogars', () => {
  it('expands every indexed anchor, including incomplete triangle groups, preserving skin sources', async () => {
    const { gasBillboardLayout } = await load()
    const layout = gasBillboardLayout([0, 1, 2, 3])
    expect(layout.source).toEqual([0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3])
    expect(layout.corners.length).toBe(32)
    expect(layout.triangles.slice(-6)).toEqual([12, 13, 14, 12, 14, 15])
  })
  it('uses billboard masks and suppresses cone producers only beside dogars', async () => {
    const { materialPolicy } = await load()
    const gas = {gfMaterial: {fragmentShader: 'FireSten_dogarsGRE', tev: {version: 1}}, gfState: {stencilTest: 0xff78ff21}}
    const geom = {gfMaterial: {fragmentShader: 'FireGeom_lizardonGRE', tev: {version: 1}}, gfState: {}}
    const core = {gfMaterial: {fragmentShader: 'FireCore_FireWingGRE', tev: {version: 1}}, gfState: {}}
    expect(materialPolicy(geom, [gas]).gasBillboard).toBe(true)
    expect(materialPolicy(core, [gas]).idleHidden).toBe(true)
    for (const fragmentShader of ['FireSten_lizardonGRE', 'FireSten_cotoiseGRE', 'PDC_pm0846_tora3_FireBeltGRE']) {
      const control = {...gas, gfMaterial: {...gas.gfMaterial, fragmentShader}}
      expect(materialPolicy(geom, [control]).gasBillboard).toBe(false)
      expect(materialPolicy(core, [control]).idleHidden).toBe(false)
    }
  })
})

describe('Cámara y muestras de sprites 3D', () => {
  it('limits perspective for large animated meshes in both views without changing small models', async () => {
    const { cameraSettings, animationCamera, animationFit, framingAnchor } = await load()
    for (const view of ['front', 'back']) {
      const base = cameraSettings(view)
      const small = animationCamera(base, [[-50, -40, 930], [50, 100, 1080]])
      small.position.forEach((v: number, i: number) => expect(v).toBeCloseTo(base.position[i]))
      expect(small.fov).toBeCloseTo(base.fov)
      // Measured Wailord frame depths: front 317..1669, back 142..1616.
      // Identical lengths at these depths must not differ in size by 5..11x.
      const depths = view === 'front' ? [317, 1669] : [142, 1616]
      const points = depths.flatMap(depth => [[-100, 0, depth], [100, 0, depth]])
      const camera = animationCamera(base, points)
      const offset = camera.distance - camera.referenceDistance
      const adjusted = points.map(([x, y, depth]) => [x, y, depth + offset])
      expect(camera.distance).toBeGreaterThan(camera.referenceDistance)
      expect(adjusted[2][2] / adjusted[0][2]).toBeLessThanOrEqual(5 / 3)
      // Dolly only along the optical axis: keep azimuth, elevation and target.
      expect(camera.target).toEqual(base.target)
      camera.position.forEach((v: number, i: number) => {
        expect((v - base.target[i]) / camera.distance)
          .toBeCloseTo((base.position[i] - base.target[i]) / camera.referenceDistance)
      })
      const fit = animationFit(adjusted, camera.fov, base.size)
      for (const point of adjusted) {
        const pixel = framingAnchor(point, fit, base.size)
        expect(pixel.x).toBeGreaterThanOrEqual(4 - 1e-8)
        expect(pixel.x).toBeLessThanOrEqual(base.size - 4 + 1e-8)
      }
      // Restoring spriteScale must retain 300 world units per reference canvas,
      // including after changing distance; otherwise large species shrink in K4.
      const a = framingAnchor([0, 0, camera.distance], fit, base.size)
      const b = framingAnchor([100, 0, camera.distance], fit, base.size)
      expect((b.x - a.x) / fit.spriteScale).toBeCloseTo(100 / 300 * base.size)
    }
  })

  it('uses the whole animated envelope before projection, even behind the original camera', async () => {
    const { cameraSettings, animationCamera, animationFit } = await load()
    const base = cameraSettings()
    const points = [[-20, -20, 1000], [20, 20, 1000], [0, 0, -500]]
    const camera = animationCamera(base, points.values())
    const offset = camera.distance - camera.referenceDistance
    expect(camera.distance).toBeCloseTo(6000)
    const fit = animationFit(points.map(([x, y, z]) => [x, y, z + offset]), camera.fov, base.size)
    expect(Number.isFinite(fit.fov)).toBe(true)
    expect(() => animationCamera(base, [])).toThrow('sin geometría')
    expect(() => animationCamera(base, [[0, 0, NaN]])).toThrow('no finita')
    expect(() => animationCamera({...base, position: base.target}, points)).toThrow('referencia')
  })

  it('no encuadra una malla cuyo grupo está oculto (la segunda ancla de Dhelmise)', async () => {
    const { isShown } = await load()
    const scene = { visible: true, parent: null }
    const mesh = (group: boolean, own = true) => ({ visible: own, parent: { visible: group, parent: scene } })
    expect(isShown(mesh(true))).toBe(true)
    expect(isShown(mesh(false))).toBe(false)
    expect(isShown(mesh(true, false))).toBe(false)
  })

  it('ciñe la pose fija a lo pintado, sin contar la geometría transparente (gas de Weezing)', async () => {
    const { animationFit, framingAnchor, paintedFit } = await load()
    const size = 64
    const wide = animationFit([[-100, -100, 1000], [100, 100, 1000]], 17, size)
    const rgba = new Uint8ClampedArray(size * size * 4)
    for (let y = 20; y < 30; y++) for (let x = 10; x < 30; x++) rgba[(y * size + x) * 4 + 3] = 255
    const fit = paintedFit(rgba, wide, 17, size)
    expect(fit.spriteScale).toBeGreaterThan(wide.spriteScale * 2)
    // Los bordes pintados (con su holgura) quedan a 4 px del lienzo y centrados.
    expect(framingAnchor([fit.bounds.minX, 0, 1], fit, size).x).toBeCloseTo(4)
    expect(framingAnchor([fit.bounds.maxX, 0, 1], fit, size).x).toBeCloseTo(size - 4)
    expect(() => paintedFit(new Uint8ClampedArray(size * size * 4), wide, 17, size)).toThrow('sin píxeles')
  })

  it('gira rival y jugador para que se miren: el rival hacia la izquierda y el jugador hacia la derecha', async () => {
    const { cameraSettings } = await load()
    const front = cameraSettings('front'), back = cameraSettings('back')
    expect(front.position[2]).toBeGreaterThan(0)
    expect(back.position[2]).toBeLessThan(0)
    expect(front.position[0]).toBeGreaterThan(0)
    expect(back.position[0]).toBeLessThan(0)
    expect(front.position[1]).toBeGreaterThan(front.target[1])
    expect(back.position[1]).toBeGreaterThan(back.target[1])
    expect(cameraSettings('front', true).position[0]).toBeGreaterThan(0)
  })

  it('mantiene el campo de visión y las unidades al cambiar la resolución', async () => {
    const { cameraSettings } = await load()
    const a = cameraSettings('front', false, 128), b = cameraSettings('front', false, 768)
    expect(a.position).toEqual(b.position)
    expect(a.fov).toBe(b.fov)
    expect(a.worldHeight).toBe(300)
    // Una altura doble debe ocupar el doble de píxeles en el plano objetivo.
    const pixels = (height: number) => height / a.worldHeight * a.size
    expect(pixels(180) / pixels(90)).toBe(2)
    const distance = Math.hypot(...a.position.map((n: number, i: number) => n - a.target[i]))
    expect(2 * distance * Math.tan(a.fov * Math.PI / 360)).toBeCloseTo(a.worldHeight)
  })

  it('muestrea 40 o 60 fotogramas y no repite el extremo del bucle', async () => {
    const { frameTimes } = await load()
    for (const duration of [40 / 30, 2]) {
      const times = frameTimes(duration)
      expect(times).toHaveLength(Math.round(duration * 30))
      expect(times[0]).toBe(0)
      expect(times.at(-1)).toBeLessThan(duration)
      expect(duration - times.at(-1)).toBeCloseTo(times[1])
    }
  })

  it('rechaza parámetros que producirían capturas o bucles inválidos', async () => {
    const { frameTimes, cameraSettings } = await load()
    for (const duration of [0, -1, NaN, Infinity]) expect(() => frameTimes(duration)).toThrow()
    for (const fps of [0, 121, 29.5]) expect(() => frameTimes(2, fps)).toThrow()
    for (const size of [63, 2049, 128.5]) expect(() => cameraSettings('front', false, size)).toThrow()
    expect(() => cameraSettings('left')).toThrow()
  })
})

// No necesita Three, navegador ni ROM: el encuadre se prueba en coordenadas de cámara.
describe('Correcciones del lote USUM', () => {
  it('amplía siluetas pequeñas y contiene extremos tardíos con margen fijo', async () => {
    const { animationFit, cameraSettings, framingAnchor } = await load()
    const camera = cameraSettings()
    const small = [[0, 0, 1000], [50, 80, 900]]
    const enlarged = animationFit(small, camera.fov, 384)
    expect(enlarged.spriteScale).toBeGreaterThan(1)
    const frames = [...small, [-800, 1200, 700], [400, -600, 500]]
    const fit = animationFit(frames, camera.fov, 384)
    expect(fit.spriteScale).toBeLessThan(1)
    for (const point of frames) {
      const pixel = framingAnchor(point, fit, 384)
      expect(pixel.x).toBeGreaterThanOrEqual(4 - 1e-10)
      expect(pixel.x).toBeLessThanOrEqual(380 + 1e-10)
      expect(pixel.y).toBeGreaterThanOrEqual(4 - 1e-10)
      expect(pixel.y).toBeLessThanOrEqual(380 + 1e-10)
    }
    // La dimensión dominante llena exactamente el espacio entre márgenes.
    expect(framingAnchor(frames[2], fit, 384).y).toBeCloseTo(4)
    expect(framingAnchor(frames[3], fit, 384).y).toBeCloseTo(380)
    // El encuadre nuevo nunca pierde resolución frente al antiguo centrado en cero.
    const oldRequired = Math.max(Math.tan(camera.fov * Math.PI / 360),
      ...frames.map(([x, y, d]) => Math.max(Math.abs(x), Math.abs(y)) / d / (1 - 8 / 384)))
    expect(Math.tan(fit.fov * Math.PI / 360)).toBeLessThanOrEqual(oldRequired)
  })

  it('centra por proyección, conserva perspectiva y recupera escala y anclaje de combate', async () => {
    const { animationFit, cameraSettings, framingAnchor } = await load()
    for (const trainer of [false, true]) for (const view of ['front', 'back']) {
      const camera = cameraSettings(view, trainer)
      const points = [[-20, -140, 800], [40, -40, 1000], [10, -70, 700]]
      const fit = animationFit((function* () { yield* points })(), camera.fov, 384)
      const anchorPoint = [0, -92, 1000]
      const anchor = framingAnchor(anchorPoint, fit, 384)
      const baseTangent = Math.tan(camera.fov * Math.PI / 360)
      for (const point of points) {
        const pixel = framingAnchor(point, fit, 384)
        expect((pixel.x - anchor.x) / fit.spriteScale)
          .toBeCloseTo(192 / baseTangent * (point[0] / point[2] - anchorPoint[0] / anchorPoint[2]))
        expect((pixel.y - anchor.y) / fit.spriteScale)
          .toBeCloseTo(-192 / baseTangent * (point[1] / point[2] - anchorPoint[1] / anchorPoint[2]))
      }
      const largerCanvas = animationFit(points, camera.fov, 768)
      expect(largerCanvas.padding).toBe(4)
      // El origen puede quedar fuera de la imagen en modelos flotantes: no limitarlo.
      expect(framingAnchor([0, -500, 1000], fit, 384).y).toBeGreaterThan(384)
    }
  })

  it('rechaza cámaras, márgenes y siluetas degeneradas sin producir factores inválidos', async () => {
    const { animationFit, cameraSettings, framingAnchor } = await load()
    const camera = cameraSettings()
    for (const points of [[], [[0, 0, 1000]], [[0, 0, 0]], [[NaN, 0, 10]], [[0, 0, -1]]])
      expect(() => animationFit(points, camera.fov, 384)).toThrow()
    for (const padding of [-1, 192, NaN, Infinity])
      expect(() => animationFit([[0, 0, 10], [1, 1, 10]], camera.fov, 384, padding)).toThrow()
    for (const fov of [0, 180, NaN]) expect(() => animationFit([], fov, 384)).toThrow()
    const fit = animationFit([[0, 0, 10], [1, 1, 10]], camera.fov, 384)
    expect(() => framingAnchor([0, 0, 0], fit, 384)).toThrow()
  })

  it('selecciona ids concretos y rechaza errores sin descartar otros trabajos', async () => {
    const { selectJobs } = await load()
    const jobs = [{ id: 'moltres' }, { id: 'buzzwole' }, { id: 'garchomp' }]
    expect(selectJobs(jobs, 'buzzwole,moltres')).toEqual(jobs.slice(0, 2))
    expect(selectJobs(jobs)).toBe(jobs)
    expect(() => selectJobs(jobs, 'moltress')).toThrow(/no renderizable/)
    expect(() => selectJobs(jobs, '../moltres')).toThrow()
  })

  it('retira sprites antiguos de identidades sin resolver y conserva los ajenos al lote', async () => {
    const { reconcileSpriteIndex } = await load()
    const manifest = { version: 1, models: [
      { id: 'sina', kind: 'trainer', status: 'fallo', pending: false, sides: ['front'], file: null },
      { id: 'cintia', kind: 'trainer', status: 'ok', pending: false, sides: ['front'], file: 'cintia.gltf' },
      { id: 'minior', kind: 'pokemon', status: 'dudoso', pending: false, sides: ['front'], file: 'minior.gltf' },
    ] }
    const sprites = ['sina-front', 'sina-back', 'cintia-front', 'cintia-back', 'minior-front', '727-front']
      .map(name => ({ name }))
    expect(reconcileSpriteIndex(sprites, manifest).map((row: { name: string }) => row.name))
      .toEqual(['cintia-front', 'minior-front', '727-front'])
  })

  it('interpreta familias de shader sin alterar materiales convencionales', async () => {
    const { materialPolicy } = await load()
    const policy = (shader: string, alphaMode = 'OPAQUE') => materialPolicy({
      gfState: { alphaMode }, gfMaterial: { fragmentShader: shader, constantColors: [[210, 193, 189, 0], [], [], [22, 229, 133, 95], [199, 255, 165, 87]] },
    })
    expect(policy('PDC_Body_ShadowALW')).toMatchObject({ effect: false, helper: false, outline: true, vertexColors: true })
    expect(policy('PDC_Def_Iris_TraGRE', 'BLEND').outline).toBe(false)
    expect(policy('PTS_Def_BodyALW').vertexColors).toBe(false)
    expect(policy('FireSten_lizardonGRE')).toMatchObject({ effect: true, outline: false, color: [22, 229, 133] })
    expect(policy('PDC_pm0846_tora3_FireBeltGRE')).toMatchObject({ effect: true, outline: false, color: [22, 229, 133] })
    expect(policy('FireCore_FireWingGRE')).toMatchObject({ core: true, helper: false, outline: false, vertexColors: false })
    expect(policy('FireGeom_lizardonGRE').helper).toBe(true)
    expect(policy('PDC_pm0877_yellow_HaneALW')).toMatchObject({ wing: true, outline: false, color: [210, 193, 189] })
    expect(policy('PDC_pm_betbeton_BetoGRE').multiply).toBe(true)
  })
})


describe('Últimos materiales y sustitutos USUM', () => {
  it('respeta las caras PICA sin confundir culling con transparencia', async () => {
    const { materialSide } = await load()
    expect(materialSide({ cullMode: 0, alphaMode: 'MASK' })).toBe('double')
    expect(materialSide({ cullMode: 1, alphaMode: 'OPAQUE' })).toBe('back')
    expect(materialSide({ cullMode: 2, alphaMode: 'OPAQUE' })).toBe('front')
    expect(materialSide({ alphaMode: 'OPAQUE' })).toBe('double')
    expect(() => materialSide({ cullMode: 3 })).toThrow(/Culling/)
  })

  it('ilumina el cuerpo de Guzzlord y conserva sus atlas y ojos emisivos', async () => {
    const { materialPolicy } = await load()
    const eye = { gfState: { alphaMode: 'BLEND' }, textures: ['pm0876_00_EyeA1.tga'],
      gfMaterial: { fragmentShader: 'PDC_0876_Orange_EyeGRE' } }
    const bodies = ['PDC_Body_ShadowALW', 'PDC_pm_reshiram_BodyInc_BodyShadowALW', 'PDC_0876_Orange_EyeALW']
      .map(fragmentShader => ({ gfState: { alphaMode: 'OPAQUE' }, textures: ['pm0876_00_Body1.tga'],
        gfMaterial: { fragmentShader } }))
    const family = [eye, ...bodies]
    for (const body of bodies) {
      expect(materialPolicy(body, family)).toMatchObject({
        shaded: true, unlit: false, outline: false, vertexColors: false, color: null,
      })
    }
    expect(materialPolicy(eye, family)).toMatchObject({ shaded: false, unlit: true })
    expect(materialPolicy(bodies[0])).toMatchObject({ shaded: false, outline: true })
  })

  it('preserva el pájaro de Moltres sin cambiar Rapidash, Torkoal ni sus llamas', async () => {
    const { materialPolicy } = await load()
    const material = (texture: string) => ({ gfState: { alphaMode: 'OPAQUE' }, textures: [texture],
      gfMaterial: { fragmentShader: 'PDC_Body_ShadowALW' } })
    for (const part of ['Body', 'Eye']) {
      expect(materialPolicy(material(`pm0146_00_${part}1.tga`)))
        .toMatchObject({ unlit: true, helper: false, outline: false, color: null })
    }
    for (const species of ['0078', '0324']) {
      expect(materialPolicy(material(`pm${species}_00_Body1.tga`)))
        .toMatchObject({ unlit: false, outline: true })
    }
    expect(materialPolicy({ gfState: { alphaMode: 'MASK' }, textures: ['pm0146_00_FireCoreBC1.tga'],
      gfMaterial: { fragmentShader: 'FireCore_FireWingGRE' } }))
      .toMatchObject({ core: true, helper: false, unlit: false })
  })

  it('recupera FireWing con la paleta de FireSten y oculta todo el humo cotoise', async () => {
    const { materialPolicy } = await load()
    const material = (fragmentShader: string, constantColors: number[][] = []) => ({
      gfState: { alphaMode: 'MASK' }, gfMaterial: { fragmentShader, constantColors },
    })
    const flame = material('FireSten_lizardonGRE', [[], [], [], [235, 91, 0, 76], [239, 172, 0, 76]])
    const core = material('FireCore_FireWingGRE')
    expect(materialPolicy(core, [core, flame])).toMatchObject({
      core: true, helper: false, color: [235, 91, 0], color2: [239, 172, 0], outline: false,
    })
    const smoke = material('FireSten_cotoiseGRE')
    for (const m of [smoke, core, material('FireGeom_lizardonGRE')]) {
      expect(materialPolicy(m, [smoke, core])).toMatchObject({ helper: true, effect: false, core: false })
    }
    // No convertir en humo el fuego de Charizard, Rapidash o Moltres.
    expect(materialPolicy(flame, [core, flame]).effect).toBe(true)
  })

  it('conserva el color base sin sombra toon ni contorno en Env e incandescencia', async () => {
    const { materialPolicy } = await load()
    for (const fragmentShader of ['PDC_pm_desukarn_EnvALW', 'PDC_pm_desukarn_EnvGRE',
      'PDC_pm_reshiram_BodyInc_BodyShadowALW', 'PDC_0876_Orange_EyeGRE', 'PDC_0876_Orange_EyeALW']) {
      expect(materialPolicy({ gfState: { alphaMode: 'OPAQUE' }, gfMaterial: { fragmentShader } }))
        .toMatchObject({ unlit: true, outline: false, vertexColors: false, color: null })
    }
    const body = { gfState: { alphaMode: 'OPAQUE' }, gfMaterial: { fragmentShader: 'PDC_Body_ShadowALW' } }
    const family = [body, { gfMaterial: { fragmentShader: 'PDC_0876_Orange_EyeALW' } }]
    expect(materialPolicy(body, family)).toMatchObject({ unlit: true, outline: false })
    expect(materialPolicy(body)).toMatchObject({ unlit: false, outline: true })
  })

  it('fallback GIF prevalece sobre un glTF antiguo y retira sus dos caras del índice', async () => {
    const { manifestJobs, reconcileSpriteIndex } = await load()
    const row = { id: 'gourgeistsmall', kind: 'pokemon', sides: ['front', 'back'],
      status: 'ok', pending: false, file: 'gourgeistsmall.gltf', fallback: 'gif' }
    const manifest = { version: 1, models: [row] }
    expect(manifestJobs(manifest, { includeDoubtful: true })).toEqual([])
    expect(reconcileSpriteIndex(['gourgeistsmall-front', 'gourgeistsmall-back', 'moltres-front'].map(name => ({ name })), manifest))
      .toEqual([{ name: 'moltres-front' }])
    expect(() => manifestJobs({ version: 1, models: [{ ...row, fallback: 'other' }] })).toThrow(/Fallback/)
  })
})
