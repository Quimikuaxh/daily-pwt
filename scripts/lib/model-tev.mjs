/** PICA200 TEV → GLSL ES 1.00. Numeric enums follow SPICA/PICA registers. */
const literal = n => {
  if (!Number.isFinite(n)) throw new Error('Constante TEV no finita')
  return Number.isInteger(n) ? `${n}.0` : String(n)
}
const vec4 = c => {
  if (!Array.isArray(c) || c.length !== 4 || c.some(n => !Number.isInteger(n) || n < 0 || n > 255)) throw new Error('Color TEV inválido')
  return `vec4(${c.map(n => literal(n / 255)).join(', ')})`
}
const sources = ['gfVertex', 'gfPrimary', 'gfSecondary', 'gfTex0', 'gfTex1', 'gfTex2', 'gfTex3']
function source(code, constant) {
  const value = sources[code] ?? ({13: 'gfBuffer', 14: constant, 15: 'gfPrevious'})[code]
  if (!value) throw new Error(`Fuente TEV desconocida: ${code}`)
  return value
}
function operand(value, code, alpha) {
  const channel = alpha ? {0: 'a', 2: 'r', 4: 'g', 6: 'b'}[code & ~1]
    : {0: 'rgb', 2: 'aaa', 4: 'rrr', 8: 'ggg', 12: 'bbb'}[code & ~1]
  if (!channel) throw new Error(`Operando TEV desconocido: ${code}`)
  const result = `${value}.${channel}`
  return code & 1 ? `(1.0 - ${result})` : result
}
export function tevOperation(mode, [a, b, c], alpha = false) {
  switch (mode) {
    case 0: return a
    case 1: return `(${a} * ${b})`
    case 2: return `(${a} + ${b})`
    case 3: return `(${a} + ${b} - 0.5)`
    case 4: return `mix(${b}, ${a}, ${c})`
    case 5: return `(${a} - ${b})`
    case 6: case 7:
      if (alpha) throw new Error('DOT3 no es una operación alfa PICA')
      return `vec3(4.0 * dot(${a} - vec3(0.5), ${b} - vec3(0.5)))`
    case 8: return `(${a} * ${b} + ${c})`
    case 9: return `(min(${a} + ${b}, ${alpha ? '1.0' : 'vec3(1.0)'}) * ${c})`
    default: throw new Error(`Operación TEV desconocida: ${mode}`)
  }
}
/** Returns a body using gfTex0..3, gfVertex, gfPrimary/gfSecondary; produces gfOutput.
 * Buffer writes take PREVIOUS (input of current stage), after its reads.
 */
export function generateTevGLSL(tev, alphaTest = 0, alphaMode = 'BLEND', coverageStage = null) {
  if (tev?.version !== 1 || tev.stages?.length !== 6) throw new Error('glTF sin TEV v1: reextraer con --force')
  if (!['OPAQUE', 'MASK', 'BLEND'].includes(alphaMode)) throw new Error(`Modo alfa TEV desconocido: ${alphaMode}`)
  if (coverageStage !== null && (!Number.isInteger(coverageStage) || coverageStage < 0 || coverageStage > 5)) throw new Error('Etapa de cobertura TEV inválida')
  const lines = [`vec4 gfBuffer = ${vec4(tev.bufferColor)};`, 'vec4 gfPrevious = gfVertex;', 'vec4 gfOutput = gfPrevious;']
  if (coverageStage !== null) lines.push('float gfCoverage = 0.0;')
  tev.stages.forEach((s, i) => {
    for (const scale of [s.colorScale, s.alphaScale]) if (![1, 2, 4].includes(scale)) throw new Error(`Escala TEV inválida: ${scale}`)
    const constant = `gfConstant${i}`
    lines.push(`vec4 ${constant} = ${vec4(s.constant)};`)
    const args = alpha => {
      const src = alpha ? s.alphaSources : s.colorSources, ops = alpha ? s.alphaOperands : s.colorOperands
      if (src?.length !== 3 || ops?.length !== 3) throw new Error('Argumentos TEV incompletos')
      return src.map((code, j) => operand(source(code, constant), ops[j], alpha))
    }
    lines.push(`gfOutput.rgb = clamp(${tevOperation(s.colorOperation, args(false))}, 0.0, 1.0);`)
    lines.push(s.colorOperation === 7 ? 'gfOutput.a = gfOutput.r;' : `gfOutput.a = clamp(${tevOperation(s.alphaOperation, args(true), true)}, 0.0, 1.0);`)
    lines.push(`gfOutput = clamp(gfOutput * vec4(vec3(${literal(s.colorScale)}), ${literal(s.alphaScale)}), 0.0, 1.0);`)
    if (i === coverageStage) lines.push('gfCoverage = gfOutput.a;')
    if (s.updateColorBuffer) lines.push('gfBuffer.rgb = gfPrevious.rgb;')
    if (s.updateAlphaBuffer) lines.push('gfBuffer.a = gfPrevious.a;')
    lines.push('gfPrevious = gfOutput;')
  })
  if (alphaTest & 1) {
    const ref = literal(((alphaTest >> 8) & 255) / 255)
    const condition = ['true', 'false', `gfOutput.a != ${ref}`, `gfOutput.a == ${ref}`,
      `gfOutput.a >= ${ref}`, `gfOutput.a > ${ref}`, `gfOutput.a <= ${ref}`, `gfOutput.a < ${ref}`][(alphaTest >> 4) & 7]
    lines.push(`if (${condition}) discard;`)
  }
  // TEV alpha is also a combiner scratch channel. With ONE/ZERO the game writes
  // RGB directly onto its opaque scene; it is not sprite coverage. NoBlending
  // disables three's OPAQUE define, so enforce coverage explicitly AFTER testing.
  // Otherwise canvas readback unpremultiplies RGB by arbitrary TEV alpha (e.g. 82/255).
  if (coverageStage !== null) lines.push('gfOutput.a = gfCoverage;')
  else if (alphaMode !== 'BLEND') lines.push('gfOutput.a = 1.0;')
  return lines.join('\n')
}

/** PICA reflection slots RR/RG/RB use independent selectors, signed domains and scales.
 * LUT storage puts [0,1) first and [-1,0) second for signed inputs.
 */
export function lightingLutCoordinates(state = {}) {
  const registers = state.lutInput || {}
  const absolute = registers['0x1d0'] ?? 0x02222222
  const selectors = registers['0x1d1'] ?? 0x02220000
  const scales = registers['0x1d2'] ?? 0
  return [4, 5, 6].map(slot => {
    const input = (selectors >>> (slot * 4)) & 7
    const scaleCode = (scales >>> (slot * 4)) & 7
    const scale = [1, 2, 4, 8, undefined, undefined, 0.25, 0.5][scaleCode]
    if (input > 3 || scale === undefined) throw new Error('Entrada/escala LUT PICA desconocida')
    return {input, absolute: !(absolute & (2 << (slot * 4))), scale}
  })
}

export function lightingLutIndex(value, absolute = false) {
  if (!Number.isFinite(value)) throw new Error('Entrada LUT no finita')
  return absolute ? Math.min(255, Math.floor(Math.abs(Math.max(-1, Math.min(1, value))) * 256))
    : (Math.max(-128, Math.min(127, Math.floor(value * 128))) + 256) % 256
}

export function generateLightingLutGLSL(state) {
  const inputs = ['dot(normal, gfHalf)', 'dot(gfView, gfHalf)', 'dot(normal, gfView)',
    'dot(normal, gfLight)']
  const lines = [
    'vec3 gfView = normalize(vViewPosition);',
    // Keep normal, view and light in the same view space; do not rotate a world
    // light implicitly when choosing a different sprite camera.
    'vec3 gfLight = normalize(mat3(viewMatrix) * vec3(-0.35, 0.7, 0.6));',
    'vec3 gfHalf = normalize(gfView + gfLight);',
  ]
  lightingLutCoordinates(state).forEach((entry, channel) => {
    const axis = inputs[entry.input]
    const index = entry.absolute ? `min(255.0, floor(abs(clamp(${axis}, -1.0, 1.0)) * 256.0))`
      : `mod(clamp(floor((${axis}) * 128.0), -128.0, 127.0) + 256.0, 256.0)`
    lines.push(`float gfLutIndex${channel} = ${index};`)
    lines.push(`float gfLutChannel${channel} = clamp(texture2D(gfLut, vec2((gfLutIndex${channel} + 0.5) / 256.0, 0.5)).${'rgb'[channel]} * ${literal(entry.scale)}, 0.0, 1.0);`)
  })
  lines.push('vec3 gfReflection = vec3(gfLutChannel0, gfLutChannel1, gfLutChannel2);',
    'vec4 gfSecondary = vec4(gfReflection, 1.0);')
  return lines.join('\n')
}

/** Keep accepted multipass effect inputs until their vertex/geometry programs
 * are reproduced. Their LUT channels feed palette/mask scratch values, not bodies.
 */
export function generateMaterialLightingGLSL(material) {
  const gf = material.gfMaterial || {}
  if (!/^Fire|_FireBelt/.test(gf.fragmentShader || '')) return generateLightingLutGLSL(material.gfState)
  const colors = gf.lightingColors || {}
  return [
    'vec3 gfLight = normalize(vec3(-0.35, 0.7, 0.6));',
    'float gfEffectNL = max(dot(normal, gfLight), 0.0);',
    'vec3 gfReflection = texture2D(gfLut, vec2(gfEffectNL * (255.0/256.0) + (0.5/256.0), 0.5)).rgb;',
    `vec4 gfSecondary = vec4(clamp((${vec4(colors.specular0 || [0,0,0,0])}.rgb + ${vec4(colors.specular1 || [0,0,0,0])}.rgb) * gfReflection, 0.0, 1.0), 1.0);`,
  ].join('\n')
}

/** Stable pass order: prepare stencil before any EQUAL pass that consumes it.
 * three's material/depth sort is unsafe for interdependent PICA passes, even
 * when both use ONE/ZERO. This uses state, never material/species names.
 */
function stencilDependencies(states) {
  return states.map((consumer, i) => {
    if (!(consumer.stencilTest & 1) || ((consumer.stencilTest >>> 4) & 7) !== 2) return []
    const mask = consumer.stencilTest >>> 24
    const reference = (consumer.stencilTest >>> 16) & mask
    return states.flatMap((producer, j) => {
      const test = producer.stencilTest, operation = producer.stencilOperation
      const writeMask = (test >>> 8) & 255
      return j !== i && (test & 1) && ((test >>> 4) & 7) === 1 &&
        ((operation >>> 8) & 7) === 2 &&
        ((producer.bufferAccess?.['0x115'] ?? 1) & 1) &&
        (writeMask & mask) === mask && ((test >>> 16) & mask) === reference ? [j] : []
    })
  })
}

export function tevPassOrder(states) {
  const dependencies = stencilDependencies(states)
  const visiting = new Set(), orders = new Array(states.length)
  let next = 0
  const visit = i => {
    if (orders[i] !== undefined) return
    if (visiting.has(i)) throw new Error('Dependencia circular de stencil TEV')
    visiting.add(i)
    dependencies[i].forEach(visit)
    visiting.delete(i)
    orders[i] = next++
  }
  // Keep each stencil component contiguous. A topological order alone lets
  // another producer overwrite its reference before the consumer reaches it.
  const links = states.map(() => new Set())
  dependencies.forEach((producers, consumer) => producers.forEach(producer => {
    links[producer].add(consumer); links[consumer].add(producer)
  }))
  const grouped = new Set()
  const component = (i, members) => {
    if (grouped.has(i)) return
    grouped.add(i); members.push(i)
    links[i].forEach(j => component(j, members))
  }
  states.forEach((_, i) => {
    if (grouped.has(i)) return
    const members = []; component(i, members)
    members.sort((a, b) => a - b).forEach(visit)
  })
  return orders
}


/** Compatibility for vertex/scene inputs that the fragment TEV does not encode.
 * Approximate the fire vertex input without adding a white palette bias.
 * Keep these approximations scoped to shader/state families, never species ids.
 */
export function tevMaterialInputs(material, family = []) {
  const gf = material.gfMaterial || {}, state = material.gfState || {}
  const shader = gf.fragmentShader || ''
  const stencil = state.stencilTest || 0
  // The ordinary body pass shares its albedo with incandescent layers. It
  // still needs the same scene fallback, otherwise teeth/claws remain dark.
  const atlas = material.textures?.[0]
  const layeredAlbedo = shader === 'PDC_Body_ShadowALW' && !!atlas &&
    family.some(m => /0876_Orange_Eye/.test(m.gfMaterial?.fragmentShader || '')) &&
    family.some(m => /reshiram_BodyInc_BodyShadow|0876_Orange_Eye/.test(m.gfMaterial?.fragmentShader || '') && m.textures?.[0] === atlas)
  return {
    layeredAlbedo,
    // CellGRE's fixed white vertex RGB is an input to Poke, not the
    // fragment rim signal. Passing blue=1 saturates alpha before blending.
    cellRim: gf.vertexShader === 'Poke' && shader === 'PDC_pm_uniran_CellGRE',
    // Idle shadow control belongs to this vertex/combiner family, independent
    // of palette, edge type or coverage (four models approved on 2026-12-01).
    vertexShadowOverride: gf.vertexShader === 'PokeNormal' && shader === 'PDC_pm_pururill_BodyALW' &&
      gf.tev?.stages?.[1]?.updateColorBuffer === true &&
      gf.tev?.stages?.[3]?.colorOperation === 4 &&
      gf.tev.stages[3].colorSources?.join(',') === '13,15,0' &&
      gf.tev.stages[3].colorOperands?.join(',') === '0,0,12',
    // Vertex alpha in these PokeNormal multiply-add stages is a scene highlight
    // input, not coverage. The idle fallback has no active scene highlight.
    sceneVertexAdd: gf.vertexShader === 'PokeNormal' && gf.tev?.stages?.some(s =>
      s.colorOperation === 8 && s.colorSources[2] === 15 &&
      [0, 1].some(i => s.colorSources[i] === 0 && s.colorOperands[i] === 2)),
    incandescentRecovery: /reshiram_BodyInc_BodyShadow|0876_Orange_Eye/.test(shader) &&
      [material, ...family].some(m => /0876_Orange_Eye/.test(m.gfMaterial?.fragmentShader || '')),
    smoke: /^FireSten_dogars/.test(shader) && (stencil & 1) !== 0 && ((stencil >>> 4) & 7) === 2,
    paletteFire: /^FireSten_lizardon/.test(shader) && (stencil & 1) !== 0 && ((stencil >>> 4) & 7) === 2,
    incandescent: /reshiram_BodyInc_BodyShadow|0876_Orange_Eye/.test(shader),
    incandescentMask: /reshiram_BodyInc_BodyShadow/.test(shader) ? 1 : 2,
    // This edge/stencil pass supplies the untextured dark silhouette. Its
    // neutral gray atlas is a mask; treating it as ordinary albedo paints gray arms.
    silhouette: gf.edgeType === 3 && shader === 'PDC_BodyALW' &&
      (stencil & 1) !== 0 && ((stencil >>> 4) & 7) === 1 &&
      ((state.stencilOperation >>> 8) & 7) === 2,
  }
}

export function generateMaterialTevGLSL(material, family = []) {
  const gf = material.gfMaterial, state = material.gfState
  const inputs = tevMaterialInputs(material, family)
  const lines = []
  if (inputs.vertexShadowOverride) lines.push('gfVertex.b = 0.0;')
  if (inputs.cellRim) lines.push(
    // Idle compatibility for the missing vertex/scene program. Keep the
    // stored front/back alpha as rim strength and the texture's own coverage.
    'gfVertex.b = 0.0;',
    'gfVertex.a *= 1.0 - abs(clamp(dot(normal, gfView), -1.0, 1.0));',
    // RG is an additive scene highlight in both color and alpha here.
    // A raw unit LUT signal turns the entire green envelope opaque white.
    'gfSecondary.g = 0.0;',
  )
  // The default white attribute adds constant alpha as a white bias to BOTH
  // ramp endpoints. The static fallback uses the stored endpoints without it.
  if (inputs.paletteFire || inputs.smoke || inputs.sceneVertexAdd) lines.push('gfVertex.a = 0.0;')
  // dogars alpha stage 1 interpolates its beige/olive palette; coverage comes
  // from the FireGeom point-sprite stencil, not this enclosing color shell.
  lines.push(generateTevGLSL(gf.tev, state.alphaTest, state.alphaMode))
  // Until scene-controlled incandescence inputs are emulated, preserve albedo
  // (including yellow markings) rather than applying the inactive light channels.
  if (inputs.incandescentRecovery) lines.push(`gfOutput.rgb = clamp(gfTex0.rgb + 0.15 * gfReflection * gfTex${inputs.incandescentMask}.r, 0.0, 1.0);`)
  if (inputs.layeredAlbedo) lines.push('gfOutput.rgb = gfTex0.rgb;')
  if (inputs.silhouette) lines.push('gfOutput.rgb = vec3(0.06);', 'gfOutput.a = 1.0;')
  return lines.join('\n')
}

/** Solid dogars smoke. Keep its stencil preparation in the
 * same transparent queue, otherwise three draws all producers before consumers
 * and the last reference erases the first two masks. Preserve raw ROM metadata.
 */
export function tevRenderState(material, family = []) {
  const state = material.gfState || {}
  // Three draws opaque surfaces before transparent ones regardless of renderOrder.
  // This layered family needs its translucent envelope BEFORE its face and lights.
  // Share the queue while preserving each pass's ROM blend/depth/alpha settings.
  if (family.some(m => m.gfMaterial?.fragmentShader === 'PDC_pm_mikaruge_IncALW') &&
      ['PDC_pm_mikaruge_IncALW', 'PDC_pm_rotom_BodyALW'].includes(material.gfMaterial?.fragmentShader))
    return {...state, alphaMode: 'BLEND'}
  if (tevMaterialInputs(material).smoke) return {
    ...state, alphaMode: 'BLEND',
    depthColorMask: state.depthColorMask & ~0x1000,
  }
  const smokeProducer = family.some(m => tevMaterialInputs(m).smoke &&
    stencilDependencies([m.gfState, state])[0].includes(1))
  return smokeProducer ? {...state, alphaMode: 'BLEND'} : state
}

/** Stencil preparation has no visible RGB; suppress its auxiliary olive fill.
 * Only matching producers are affected; standalone stencil surfaces still draw.
 */
export function tevStencilProducers(states) {
  const producers = new Set(stencilDependencies(states).flat())
  return states.map((_, i) => producers.has(i))
}

/** Preserve invisible preparation passes, including their alpha discard/stencil.
 * Fire helper shells must never become a colored surface or occlude their consumer.
 */
export function tevFramebufferWrites(material, producer = false) {
  const state = material.gfState || {}, depth = state.depthColorMask || 0
  const fireHelper = /^Fire(?:Core|Geom)_/.test(material.gfMaterial?.fragmentShader || '')
  return {
    colorWrite: !producer && !fireHelper && !!(depth & 0xf00) && !!(state.bufferAccess?.['0x113'] ?? 15),
    depthWrite: !tevMaterialInputs(material).smoke && !(producer && fireHelper) && !!(depth & 0x1000) && !!((state.bufferAccess?.['0x115'] ?? 2) & 2),
  }
}
