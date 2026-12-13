import { describe, it, expect } from 'vitest'
import { importScript } from '../../src/test-utils/paths'

const { generateTevGLSL, tevOperation, tevPassOrder, tevStencilProducers, tevMaterialInputs, generateMaterialTevGLSL, tevFramebufferWrites, tevRenderState, lightingLutCoordinates, lightingLutIndex, generateLightingLutGLSL, generateMaterialLightingGLSL } = await importScript('scripts/lib/model-tev.mjs')
const { materialPolicy } = await importScript('scripts/lib/model-render.mjs')

const stage = () => ({colorSources: [3,14,15], alphaSources: [3,14,15],
  colorOperands: [0,0,0], alphaOperands: [0,0,0], colorOperation: 0, alphaOperation: 0,
  colorScale: 1, alphaScale: 1, constant: [255,128,0,255], updateColorBuffer: false, updateAlphaBuffer: false})
const fixture = () => ({version: 1, bufferColor: [0,0,0,255], stages: Array.from({length: 6}, stage)})

describe('PICA TEV GLSL generator', () => {
  it.each([
    [0,'a'], [1,'(a * b)'], [2,'(a + b)'], [3,'(a + b - 0.5)'],
    [4,'mix(b, a, c)'], [5,'(a - b)'], [8,'(a * b + c)'],
    [9,'(min(a + b, vec3(1.0)) * c)'],
  ])('translates combiner %i preserving argument order', (mode, expression) => {
    expect(tevOperation(mode,['a','b','c'])).toBe(expression)
  })
  it('implements centered DOT3 and RGBA propagation', () => {
    expect(tevOperation(6,['a','b','c'])).toContain('4.0 * dot(a - vec3(0.5), b - vec3(0.5))')
    const tev = fixture(); tev.stages[0].colorOperation = 7
    expect(generateTevGLSL(tev)).toContain('gfOutput.a = gfOutput.r;')
  })
  it('updates buffer from stage INPUT after all its reads', () => {
    const tev = fixture()
    tev.stages[1].updateColorBuffer = true; tev.stages[1].updateAlphaBuffer = true
    tev.stages[1].colorSources = [15,13,14]
    const glsl = generateTevGLSL(tev)
    const write = glsl.indexOf('gfBuffer.rgb = gfPrevious.rgb;')
    expect(write).toBeGreaterThan(glsl.indexOf('gfConstant1'))
    expect(write).toBeLessThan(glsl.indexOf('gfPrevious = gfOutput;',write))
    expect(glsl.slice(write)).toContain('gfBuffer.a = gfPrevious.a;')
  })
  it('keeps vertex alpha, inverted green operand and distinct alpha scale', () => {
    const tev = fixture(); const s = tev.stages[0]
    s.colorSources[0] = 0; s.colorOperands[0] = 9
    s.alphaSources[0] = 0; s.alphaOperands[0] = 0
    s.alphaScale = 4; s.colorScale = 2
    const glsl = generateTevGLSL(tev)
    expect(glsl).toContain('(1.0 - gfVertex.ggg)')
    expect(glsl).toContain('gfOutput.a = clamp(gfVertex.a, 0.0, 1.0)')
    expect(glsl).toContain('vec4(vec3(2.0), 4.0)')
  })
  it.each([
    [0,'true'], [1,'false'], [2,'!='], [3,'=='], [4,'>='], [5,'>'], [6,'<='], [7,'<'],
  ])('supports alpha test function %i', (func, text) => {
    expect(generateTevGLSL(fixture(),1 | (Number(func)<<4) | (128<<8))).toContain(text)
  })
  it('rejects stale glTF, reserved sources, operations and scales', () => {
    expect(() => generateTevGLSL(null)).toThrow('reextraer')
    const tev = fixture(); tev.stages[0].colorSources[0] = 12
    expect(() => generateTevGLSL(tev)).toThrow('Fuente')
    tev.stages[0] = stage(); tev.stages[0].colorScale = 8
    expect(() => generateTevGLSL(tev)).toThrow('Escala')
    expect(() => tevOperation(10, ['a','b','c'])).toThrow('Operación')
    expect(() => generateTevGLSL(fixture(), 0, 'unknown')).toThrow('Modo alfa')
  })
  it.each(['OPAQUE', 'MASK'])('exports solid coverage for %s after testing the unmodified TEV alpha', mode => {
    const tev = fixture()
    // Leaf materials end with control alpha 82/255, incandescent ones with zero.
    tev.stages[5].alphaSources[0] = 14
    tev.stages[5].constant[3] = 82
    const raw = generateTevGLSL(tev, 0x8061, 'BLEND')
    const solid = generateTevGLSL(tev, 0x8061, mode)
    expect(solid).toBe(raw + '\ngfOutput.a = 1.0;')
    expect(solid.lastIndexOf('discard;')).toBeLessThan(solid.lastIndexOf('gfOutput.a = 1.0;'))
    expect(raw).not.toContain('gfOutput.a = 1.0;')
  })
  it('retains zero alpha for genuinely blended passes', () => {
    const tev = fixture(); tev.stages[5].alphaSources[0] = 14; tev.stages[5].constant[3] = 0
    expect(generateTevGLSL(tev, 0, 'BLEND')).not.toContain('gfOutput.a = 1.0;')
  })
})

describe('PICA stencil pass dependencies', () => {
  const state = (reference: number, func: number, write = true) => ({
    stencilTest: ((255 << 24) | (reference << 16) | (255 << 8) | (func << 4) | 1) >>> 0,
    stencilOperation: write ? 0x200 : 0,
    bufferAccess: {'0x115': 3},
  })
  it('draws a producer before an earlier-listed EQUAL consumer, without recoloring either', () => {
    // Captured FireSten/FireCore state (Charizard Y); stencil reference is unsigned.
    expect(tevPassOrder([state(120, 2), state(120, 1)])).toEqual([1, 0])
  })
  it('keeps stencil pairs contiguous so later producers cannot erase pending masks', () => {
    const states = [{}, state(130, 1), state(140, 1), state(120, 2),
      state(130, 2), state(120, 1), state(140, 2)]
    const orders = tevPassOrder(states)
    expect(orders).toEqual([0, 1, 3, 6, 2, 5, 4])
    expect(tevStencilProducers(states)).toEqual([false, true, true, false, false, true, false])
    for (const [producer, consumer] of [[1, 4], [2, 6], [5, 3]]) expect(orders[producer]).toBeLessThan(orders[consumer])
  })
  it('respects read/write masks and disabled stencil writes', () => {
    const consumer = state(120, 2)
    const disabled = state(120, 1); disabled.bufferAccess['0x115'] = 2
    const masked = state(120, 1); masked.stencilTest &= ~0x8000
    expect(tevPassOrder([consumer, state(121, 1), state(120, 1, false), disabled, masked])).toEqual([0, 1, 2, 3, 4])
  })
  it.each(['FireCore_FireWingGRE', 'FireGeom_lizardonGRE'])(
    'keeps %s stencil preparation invisible without hiding the mask', fragmentShader => {
      const producer = {gfMaterial: {fragmentShader}, gfState: {...state(120, 1), depthColorMask: 0x1f51}}
      const consumer = {gfMaterial: {fragmentShader: 'FireSten_lizardonGRE'}, gfState: {...state(120, 2), depthColorMask: 0x1f51}}
      const producers = tevStencilProducers([consumer.gfState, producer.gfState])
      expect(producers).toEqual([false, true])
      expect(tevFramebufferWrites(producer, producers[1])).toEqual({colorWrite: false, depthWrite: false})
      expect(tevFramebufferWrites(consumer, producers[0])).toEqual({colorWrite: true, depthWrite: true})
      // An unmatched helper can never leak its auxiliary RGB either.
      expect(tevFramebufferWrites(producer).colorWrite).toBe(false)
    },
  )
  it('preserves ordinary depth producers and honors framebuffer write masks', () => {
    const material = {gfMaterial: {fragmentShader: 'PDC_BodyALW'}, gfState: {depthColorMask: 0x1f51}}
    expect(tevFramebufferWrites(material)).toEqual({colorWrite: true, depthWrite: true})
    expect(tevFramebufferWrites(material, true)).toEqual({colorWrite: false, depthWrite: true})
    expect(tevFramebufferWrites({...material, gfState: {depthColorMask: 0x51}})).toEqual({colorWrite: false, depthWrite: false})
    expect(tevFramebufferWrites({...material, gfState: {...material.gfState, bufferAccess: {'0x113': 0, '0x115': 0}}}))
      .toEqual({colorWrite: false, depthWrite: false})
  })
})

// TEV must bypass named recoloring even for previously special-cased materials.
it.each(['FireSten_lizardonGRE', 'PDC_pm0846_tora3_FireBeltGRE', 'pm_desukarn_Env', 'PDC_pm0877_yellow_HaneALW'])(
  'uses TEV instead of named recoloring for %s', fragmentShader => {
    const policy = materialPolicy({gfState: {alphaMode: 'OPAQUE'}, gfMaterial: {fragmentShader, edgeType: 0, tev: fixture()}})
    expect(policy.tev).toBe(true)
    expect(policy.effect).toBeUndefined()
    expect(policy.color).toBeUndefined()
  },
)


describe('special vertex and scene inputs, without species ids', () => {
  const material = (fragmentShader: string, extra = {}) => ({
    gfMaterial: {fragmentShader, edgeType: 2, tev: fixture()},
    gfState: {alphaMode: 'MASK', alphaTest: 0x61, stencilTest: 0xff78ff21, stencilOperation: 0x200, ...extra},
  })
  it('removes white bias only from a stencil flame palette, retaining TEV masks', () => {
    const fire = material('FireSten_lizardonGRE')
    const glsl = generateMaterialTevGLSL(fire)
    expect(glsl).toBe('gfVertex.a = 0.0;\n' + generateTevGLSL(fire.gfMaterial.tev, 0x61, 'MASK'))
    expect(tevMaterialInputs(material('FireSten_lizardonGRE', {stencilTest: 0})).paletteFire).toBe(false)
    expect(tevMaterialInputs(material('PDC_pm0846_tora3_FireBeltGRE')).paletteFire).toBe(false)
  })
  it('recovers incandescent albedo without changing alpha tests or coverage', () => {
    for (const [name, mask] of [['PDC_pm_reshiram_BodyInc_BodyShadowALW', 1], ['PDC_0876_Orange_EyeGRE', 2]] as const) {
      for (const alphaMode of ['BLEND', 'MASK', 'OPAQUE']) {
        const m = material(name, {alphaMode})
        // Include an early identical RGB prefix: a search for its first
        // occurrence cannot identify the final albedo recovery assignment.
        m.gfMaterial.tev.stages[5].alphaSources[0] = 14
        m.gfMaterial.tev.stages[5].constant[3] = 82
        const raw = generateTevGLSL(m.gfMaterial.tev, m.gfState.alphaTest, alphaMode)
        const family = [m, material('PDC_0876_Orange_EyeGRE')]
        const code = generateMaterialTevGLSL(m, family)
        // The complete TEV program (including discard and coverage) is intact;
        // the only extra statement writes RGB, never alpha or control flow.
        expect(code.split('\n').slice(0, -1).join('\n')).toBe(raw)
        expect(code.split('\n').at(-1)).toBe(`gfOutput.rgb = clamp(gfTex0.rgb + 0.15 * gfReflection * gfTex${mask}.r, 0.0, 1.0);`)
      }
    }
  })
  it('recovers the shared ordinary body albedo only with a matching incandescent atlas', () => {
    const body = {...material('PDC_Body_ShadowALW', {alphaMode: 'OPAQUE'}), textures: ['body.tga']}
    body.gfMaterial.edgeType = 0
    const incandescent = {...material('PDC_0876_Orange_EyeALW'), textures: ['body.tga']}
    const raw = generateTevGLSL(body.gfMaterial.tev, body.gfState.alphaTest, body.gfState.alphaMode)
    expect(generateMaterialTevGLSL(body, [body, incandescent])).toBe(raw + '\ngfOutput.rgb = gfTex0.rgb;')
    expect(generateMaterialTevGLSL(body)).toBe(raw)
    expect(generateMaterialTevGLSL(body, [{...incandescent, textures: ['eye.tga']}])).toBe(raw)
    expect(generateMaterialTevGLSL(body, [{...incandescent, gfMaterial: {...incandescent.gfMaterial, fragmentShader: 'PDC_Body_ShadowALW'}}])).toBe(raw)
    expect(materialPolicy(body, [body, incandescent]).outline).toBe(false)
    expect(materialPolicy(body).outline).toBe(true)
  })
  it('excludes flame families from hulls and marks only FireWing stencil shells as mask-only', () => {
    const body = material('PDC_Body_ShadowALW', {alphaMode: 'OPAQUE'})
    body.gfMaterial.edgeType = 0
    const flame = material('FireSten_lizardonGRE')
    const core = material('FireCore_FireWingGRE')
    expect(materialPolicy(body).outline).toBe(true)
    expect(materialPolicy(body, [body, flame, core]).outline).toBe(false)
    // An effect cannot acquire a hull even with an incorrect edge/opacity flag.
    flame.gfMaterial.edgeType = 0; flame.gfState.alphaMode = 'OPAQUE'
    expect(materialPolicy(flame).outline).toBe(false)
    expect(materialPolicy(core).stencilMaskOnly).toBe(true)
    expect(materialPolicy(body).stencilMaskOnly).toBe(false)
  })
  it('omits only additive projected chonchie glow from idle sprites', () => {
    const glow = material('PDC_pm_chonchie_GlowGRE', {alphaMode: 'BLEND', blendFactors: [6,1,6,1]})
    expect(materialPolicy(glow).idleHidden).toBe(true)
    expect(materialPolicy({...glow, gfState: {...glow.gfState, blendFactors: [6,7,6,7]}}).idleHidden).toBe(false)
    expect(materialPolicy({...glow, gfMaterial: {...glow.gfMaterial, fragmentShader: 'PDC_Def_Iris_TraGRE'}}).idleHidden).toBe(false)
    expect(materialPolicy({...glow, gfState: {...glow.gfState, alphaMode: 'OPAQUE'}}).idleHidden).toBe(false)
  })
  it('takes coverage from intensity only on additive pokabu_Tail light passes', () => {
    const tail = material('PDC_pm_pokabu_TailGRE', {alphaMode: 'BLEND', blendFactors: [6,1,6,1]})
    expect(materialPolicy(tail).glow).toBe(true)
    expect(materialPolicy({...tail, gfState: {...tail.gfState, blendFactors: [6,7,6,7]}}).glow).toBe(false)
    expect(materialPolicy({...tail, gfState: {...tail.gfState, alphaMode: 'OPAQUE'}}).glow).toBe(false)
    expect(materialPolicy(material('PDC_pm_chonchie_GlowGRE', {alphaMode: 'BLEND', blendFactors: [6,1,6,1]})).glow).toBe(false)
  })
  it('uses a solid dark silhouette only for the captured edge/stencil pass', () => {
    const m = material('PDC_BodyALW', {stencilTest: 0xfff0ff11})
    m.gfMaterial.edgeType = 3
    expect(tevMaterialInputs(m).silhouette).toBe(true)
    expect(generateMaterialTevGLSL(m)).toContain('gfOutput.rgb = vec3(0.06);\ngfOutput.a = 1.0;')
    expect(tevMaterialInputs({...m, gfState: {...m.gfState, stencilOperation: 0}}).silhouette).toBe(false)
    m.gfMaterial.edgeType = 0
    expect(tevMaterialInputs(m).silhouette).toBe(false)
  })
  it.each(['PDC_Body_ShadowALW', 'PDC_pm0846_tora3_FireBeltGRE', 'PDC_pm0877_yellow_HaneALW'])(
    'preserves the raw TEV for the control family %s', name => {
      const m = material(name)
      expect(generateMaterialTevGLSL(m)).toBe(generateTevGLSL(m.gfMaterial.tev, 0x61, 'MASK'))
    },
  )
})


describe('dogars smoke coverage and render state', () => {
  const smoke = (reference = 120) => ({
    gfMaterial: {fragmentShader: 'FireSten_dogarsGRE', tev: fixture()},
    gfState: {alphaMode: 'MASK', alphaTest: 0x61, depthColorMask: 0x1f51,
      stencilTest: ((255 << 24) | (reference << 16) | 0xff21) >>> 0,
      stencilOperation: 0x200, blendFunction: 0x1010000, blendFactors: [1, 0, 1, 0]},
  })
  const producer = (reference: number, shader = 'FireCore_FireWingGRE') => ({
    gfMaterial: {fragmentShader: shader, tev: fixture()},
    gfState: {...smoke(reference).gfState, stencilTest: ((255 << 24) | (reference << 16) | 0xff11) >>> 0},
  })
  it('captures stage 1 coverage separately, after scaling and before constant alpha replaces it', () => {
    const tev = fixture()
    tev.stages[1].alphaSources = [15, 5, 15]
    tev.stages[1].alphaOperands = [0, 2, 0]
    tev.stages[1].alphaOperation = 2
    tev.stages[4].alphaSources[0] = 14
    tev.stages[4].constant = [0, 0, 0, 255]
    const raw = generateTevGLSL(tev, 0x61, 'MASK')
    const coverage = generateTevGLSL(tev, 0x61, 'MASK', 1)
    const capture = coverage.indexOf('gfCoverage = gfOutput.a;')
    expect(capture).toBeGreaterThan(coverage.indexOf('gfConstant1'))
    expect(capture).toBeLessThan(coverage.indexOf('gfConstant2'))
    expect(coverage.lastIndexOf('gfOutput.a = gfCoverage;')).toBeGreaterThan(coverage.lastIndexOf('discard;'))
    expect(coverage).not.toContain('gfOutput.a = 1.0;')
    // RGB, buffer writes and original alpha discard all remain the raw program.
    expect(coverage.replace('float gfCoverage = 0.0;\n', '').replace('gfCoverage = gfOutput.a;\n', '')
      .replace('gfOutput.a = gfCoverage;', 'gfOutput.a = 1.0;')).toBe(raw)
    expect(() => generateTevGLSL(tev, 0, 'MASK', 6)).toThrow('cobertura')
  })
  it('preserves the ROM palette and solid stencil coverage for dogars EQUAL passes', () => {
    const m = smoke(), rawState = structuredClone(m.gfState)
    const glsl = generateMaterialTevGLSL(m)
    expect(glsl).toContain('gfVertex.a = 0.0;')
    expect(glsl).toBe('gfVertex.a = 0.0;\n' + generateTevGLSL(m.gfMaterial.tev, 0x61, 'MASK'))
    expect(glsl).not.toContain('gfCoverage')
    expect(glsl).not.toContain('gfSmokeTone')
    const state = tevRenderState(m)
    expect(state).toMatchObject({alphaMode: 'BLEND', blendFactors: [1, 0, 1, 0], depthColorMask: 0xf51})
    expect(state.stencilTest).toBe(rawState.stencilTest)
    expect(m.gfState).toEqual(rawState)
    expect(tevFramebufferWrites(m)).toEqual({colorWrite: true, depthWrite: false})
    m.gfState.stencilTest = 0
    expect(tevMaterialInputs(m).smoke).toBe(false)
    expect(tevRenderState(m)).toBe(m.gfState)
    expect(generateMaterialTevGLSL(m)).toBe(generateTevGLSL(m.gfMaterial.tev, 0x61, 'MASK'))
  })
  it('keeps each invisible producer beside its smoke consumer in the transparent queue', () => {
    const family = [smoke(120), smoke(130), smoke(140), producer(120), producer(130), producer(140), producer(140, 'FireGeom_lizardonGRE')]
    const states = family.map(m => tevRenderState(m, family))
    expect(states.every(s => s.alphaMode === 'BLEND')).toBe(true)
    expect(tevPassOrder(states)).toEqual(tevPassOrder(family.map(m => m.gfState)))
    for (const m of family.slice(3)) expect(tevFramebufferWrites(m, true)).toEqual({colorWrite: false, depthWrite: false})
    const unmatched = producer(150)
    expect(tevRenderState(unmatched, family)).toBe(unmatched.gfState)
  })
  it.each(['FireSten_lizardonGRE', 'FireSten_cotoiseGRE', 'PDC_pm0846_tora3_FireBeltGRE', 'PDC_Body_ShadowALW'])(
    'does not change state or coverage of control shader %s', fragmentShader => {
      const m = smoke(); m.gfMaterial.fragmentShader = fragmentShader
      expect(tevRenderState(m, [m])).toBe(m.gfState)
      expect(generateMaterialTevGLSL(m)).not.toContain('gfCoverage')
      expect(generateMaterialTevGLSL(m)).not.toContain('gfSmokeTone')
    },
  )
})


describe('fragment LUT inputs and inactive vertex highlights', () => {
  it('uses independent signed NV channels from captured ordinary body registers', () => {
    const state = {lutInput: {'0x1d0': 0x02222222, '0x1d1': 0x02220000, '0x1d2': 0}}
    expect(lightingLutCoordinates(state)).toEqual(Array(3).fill({input: 2, absolute: false, scale: 1}))
    const code = generateLightingLutGLSL(state)
    expect(code.match(/dot\(normal, gfView\)/g)).toHaveLength(3)
    expect(code).toContain('mat3(viewMatrix) * vec3(-0.35, 0.7, 0.6)')
    expect(code).toContain('vec4 gfSecondary = vec4(gfReflection, 1.0);')
    expect(code).not.toContain('gfNL')
  })
  it('addresses the positive and negative halves without crossing the discontinuity', () => {
    expect([-1, -0.5, -1/128, 0, 0.5, 1].map(x => lightingLutIndex(x))).toEqual([128,192,255,0,64,127])
    expect([-1, -0.5, 0, 0.5, 1].map(x => lightingLutIndex(x, true))).toEqual([255,128,0,128,255])
    expect(lightingLutIndex(2)).toBe(127)
    expect(lightingLutIndex(-2)).toBe(128)
    expect(() => lightingLutIndex(NaN)).toThrow('finita')
  })
  it('decodes absolute flags, selectors and scale independently for RR/RG/RB', () => {
    const state = {lutInput: {'0x1d0': 0x02020000, '0x1d1': 0x00310000, '0x1d2': 0x06720000}}
    expect(lightingLutCoordinates(state)).toEqual([
      {input: 1, absolute: false, scale: 4},
      {input: 3, absolute: true, scale: 0.5},
      {input: 0, absolute: false, scale: 0.25},
    ])
    expect(generateLightingLutGLSL(state)).toContain('dot(normal, gfLight)')
    expect(() => lightingLutCoordinates({lutInput: {'0x1d2': 0x00400000}})).toThrow('LUT')
    expect(() => lightingLutCoordinates({lutInput: {'0x1d1': 0x00700000}})).toThrow('LUT')
  })
  it('neutralizes scene additive vertex alpha while preserving textures, TEV and solid coverage', () => {
    const tev = fixture()
    Object.assign(tev.stages[4], {colorSources: [0,14,15], colorOperands: [2,0,0], colorOperation: 8})
    const m = {gfMaterial: {vertexShader: 'PokeNormal', fragmentShader: 'any-body', tev}, gfState: {alphaMode: 'OPAQUE'}}
    const raw = generateTevGLSL(tev, 0, 'OPAQUE')
    expect(generateMaterialTevGLSL(m)).toBe('gfVertex.a = 0.0;\n' + raw)
    // Alpha used as coverage, or by the fire/custom vertex programs, is preserved.
    expect(generateMaterialTevGLSL({...m, gfMaterial: {...m.gfMaterial, vertexShader: 'Poke'}})).toBe(raw)
    tev.stages[4].colorOperation = 4
    expect(generateMaterialTevGLSL(m)).toBe(generateTevGLSL(tev, 0, 'OPAQUE'))
  })
  it('keeps raw incandescent TEV outside the layered orange-eye family', () => {
    const tev = fixture()
    const m = {gfMaterial: {fragmentShader: 'PDC_pm_reshiram_BodyInc_BodyShadowGRE', tev}, gfState: {alphaMode: 'OPAQUE'}}
    expect(tevMaterialInputs(m).incandescentRecovery).toBe(false)
    expect(generateMaterialTevGLSL(m)).toBe(generateTevGLSL(tev, 0, 'OPAQUE'))
    const eye = {gfMaterial: {fragmentShader: 'PDC_0876_Orange_EyeGRE'}}
    expect(tevMaterialInputs(m, [m, eye]).incandescentRecovery).toBe(true)
    expect(generateMaterialTevGLSL(m, [m, eye])).toContain('gfTex0.rgb + 0.15 * gfReflection * gfTex1.r')
  })
})


it.each(['FireSten_dogarsGRE', 'FireSten_lizardonGRE', 'FireCore_FireWingGRE', 'PDC_pm0846_tora3_FireBeltGRE'])(
  'preserves accepted effect lighting for %s', fragmentShader => {
    const m = {gfMaterial: {fragmentShader, lightingColors: {specular0: [0,1,0,0], specular1: [0,0,1,1]}}, gfState: {}}
    const code = generateMaterialLightingGLSL(m)
    expect(code).toContain('gfEffectNL * (255.0/256.0)')
    expect(code).not.toContain('gfLutIndex')
    expect(code).not.toContain('mat3(viewMatrix)')
    expect(generateMaterialLightingGLSL({...m, gfMaterial: {...m.gfMaterial, fragmentShader: 'PDC_BodyALW'}}))
      .toBe(generateLightingLutGLSL(m.gfState))
  },
)


describe('layered spirit envelope, face and incandescent disks', () => {
  const make = (fragmentShader: string, alphaMode = 'OPAQUE') => ({
    gfMaterial: {fragmentShader, edgeType: 0, tev: fixture()},
    gfState: {alphaMode, alphaTest: 0x61, blendFactors: [1, 0, 1, 0], depthColorMask: 0x1f51},
  })
  it('keeps the face and light passes after their translucent envelope without changing ROM blending or coverage', () => {
    const family = [make('PDC_BodyGRE', 'BLEND'), make('PDC_pm_mikaruge_IncALW'), make('PDC_pm_yomawaru_EyeGRE', 'BLEND'), make('PDC_pm_rotom_BodyALW')]
    const original = structuredClone(family)
    for (const m of family) {
      expect(tevRenderState(m, family)).toEqual({...m.gfState, alphaMode: 'BLEND'})
      expect(generateMaterialTevGLSL(m, family)).toBe(generateMaterialTevGLSL(m))
    }
    expect(tevPassOrder(family.map(m => tevRenderState(m, family)))).toEqual([0, 1, 2, 3])
    expect(family).toEqual(original)
    // The keystone stays in the original opaque queue, behind the envelope.
    const rock = make('PDC_BugEyeALW'), shadedRock = make('PDC_Body_ShadowGRE', 'MASK')
    for (const m of [rock, shadedRock]) expect(tevRenderState(m, [...family, m])).toBe(m.gfState)
  })
  it('avoids an occluding hull on the light disks while retaining ordinary body outlines', () => {
    const disks = make('PDC_pm_mikaruge_IncALW'), body = make('PDC_BodyALW')
    expect(materialPolicy(disks, [disks, body]).outline).toBe(false)
    expect(materialPolicy(body, [disks, body]).outline).toBe(true)
    expect(tevFramebufferWrites(disks)).toEqual({colorWrite: true, depthWrite: true})
  })
  it('leaves the shared face and glow shaders in other families unchanged', () => {
    const controls = [make('PDC_pm_rotom_BodyALW'), make('PDC_pm_yomawaru_EyeGRE', 'BLEND'), make('PDC_BodyGRE', 'BLEND')]
    for (const m of controls) expect(tevRenderState(m, controls)).toBe(m.gfState)
  })
  it('does not place a depth-writing hull over the open face, without changing Rotom', () => {
    const face = make('PDC_pm_rotom_BodyALW'), disks = make('PDC_pm_mikaruge_IncALW')
    expect(materialPolicy(face, [face, disks]).outline).toBe(false)
    expect(materialPolicy(face, [face]).outline).toBe(true)
    expect(tevFramebufferWrites(face)).toEqual({colorWrite: true, depthWrite: true})
    expect(generateMaterialTevGLSL(face, [face, disks])).toBe(generateMaterialTevGLSL(face))
  })
})

describe('CellGRE idle vertex and scene compatibility', () => {
  const make = (vertexShader = 'Poke', fragmentShader = 'PDC_pm_uniran_CellGRE') => ({
    gfMaterial: {vertexShader, fragmentShader, tev: fixture()},
    gfState: {alphaMode: 'BLEND', alphaTest: 0x61, depthColorMask: 0xf51, blendFactors: [6, 7, 6, 7]},
  })
  it('retains the complete TEV, texture coverage, alpha test and ROM blending', () => {
    const material = make()
    material.gfMaterial.tev.stages[2].alphaSources = [0, 0, 14]
    material.gfMaterial.tev.stages[2].alphaOperands = [6, 0, 0]
    material.gfMaterial.tev.stages[2].alphaOperation = 2
    const original = structuredClone(material)
    const glsl = generateMaterialTevGLSL(material)
    const raw = generateTevGLSL(material.gfMaterial.tev, 0x61, 'BLEND')
    expect(glsl).toBe('gfVertex.b = 0.0;\ngfVertex.a *= 1.0 - abs(clamp(dot(normal, gfView), -1.0, 1.0));\ngfSecondary.g = 0.0;\n' + raw)
    expect(tevRenderState(material)).toBe(material.gfState)
    expect(tevFramebufferWrites(material)).toEqual({colorWrite: true, depthWrite: false})
    expect(material).toEqual(original)
  })
  it.each([
    ['PokeNormal', 'PDC_pm_uniran_CellGRE'], ['Poke', 'PDC_pm_mikaruge_IncALW'],
    ['PokeNormal', 'PDC_Body_ShadowALW'], ['Poke', 'FireSten_dogarsGRE'],
  ])('does not replace controls of %s / %s', (vertex, fragment) => {
    const material = make(vertex, fragment)
    expect(tevMaterialInputs(material).cellRim).toBe(false)
    expect(generateMaterialTevGLSL(material)).not.toContain('gfVertex.b = 0.0;')
    expect(generateMaterialTevGLSL(material)).not.toContain('gfSecondary.g = 0.0;')
  })
})
