import { describe, expect, it } from 'vitest'
import { importScript } from '../../src/test-utils/paths'

const load = () => importScript('scripts/lib/model-render.mjs')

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
  it('conserva escala al caber y contiene también los extremos de la animación', async () => {
    const { animationFit, cameraSettings } = await load()
    const camera = cameraSettings()
    const small = [[0, 0, 1000], [50, 80, 900]]
    expect(animationFit(small, camera.fov, 384).spriteScale).toBe(1)
    const frames = [...small, [-800, 1200, 700], [400, -600, 500]]
    const fit = animationFit(frames, camera.fov, 384)
    expect(fit.spriteScale).toBeLessThan(1)
    const tan = Math.tan(fit.fov * Math.PI / 360)
    for (const [x, y, depth] of frames) {
      expect(Math.max(Math.abs(x), Math.abs(y)) / depth / tan).toBeLessThanOrEqual(1 - 8 / 384 + 1e-12)
    }
    expect(() => animationFit([[0, 0, 0]], camera.fov, 384)).toThrow()
    expect(() => animationFit([[NaN, 0, 10]], camera.fov, 384)).toThrow()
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
