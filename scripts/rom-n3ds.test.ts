import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fromRoot, importScript } from '../src/test-utils/paths'

// DEC-112: lector de ROM de 3DS (scripts/rom/n3ds.py) e interfaz de combate de USUM (scripts/rom/usum_ui.py).
const ROM_DIR = fromRoot('scripts', '.cache', 'arbol', 'rom')
const rom = existsSync(ROM_DIR) ? readdirSync(ROM_DIR).find((name) => name.endsWith('.3ds')) : undefined

type FieldGeometry = {
  buffers: { uri: string }[]
  bufferViews: { buffer: number; byteOffset?: number; byteStride?: number }[]
  accessors: { bufferView: number; byteOffset?: number; componentType: number; type: string; count: number }[]
  materials: { name: string }[]
  meshes: { primitives: { material: number; attributes: { POSITION: number } }[] }[]
}

// Medir el anillo interior del suelo con runas, no la caja de árboles/braseros.
// Tres puntos separados de su circunferencia permiten recuperar el centro X/Z.
function arenaCenter(gltf: FieldGeometry, variant: string) {
  const primitive = gltf.meshes.flatMap((mesh) => mesh.primitives)
    .find((part) => gltf.materials[part.material].name === `btl_G_b_${variant}_grd03`)!
  const accessor = gltf.accessors[primitive.attributes.POSITION]
  expect([accessor.componentType, accessor.type]).toEqual([5126, 'VEC3'])
  const view = gltf.bufferViews[accessor.bufferView]
  const bytes = Buffer.from(gltf.buffers[view.buffer].uri.split(',')[1], 'base64')
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
  const points = Array.from({ length: accessor.count }, (_, i) => {
    const offset = start + i * (view.byteStride ?? 12)
    return [bytes.readFloatLE(offset), bytes.readFloatLE(offset + 4), bytes.readFloatLE(offset + 8)]
  }).filter(([x, y, z]) => Math.abs(y + .5) < .001 && Math.abs(Math.hypot(x, z) - 521.126) < .01)
  expect(points.length).toBeGreaterThanOrEqual(21)
  const a = points.reduce((best, point) => point[0] < best[0] ? point : best)
  const b = points.reduce((best, point) => point[0] > best[0] ? point : best)
  const c = points.reduce((best, point) => point[2] > best[2] ? point : best)
  const bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2]
  const determinant = 2 * (bx * cz - bz * cx)
  expect(Math.abs(determinant)).toBeGreaterThan(1)
  const bb = bx * bx + bz * bz, cc = cx * cx + cz * cz
  return [a[0] + (bb * cz - cc * bz) / determinant, a[1], a[2] + (bx * cc - cx * bb) / determinant]
}

describe('lector de ROM de 3DS', () => {
  it('pasa sus pruebas con datos sintéticos (LZ11, SARC/ALYT, texturas por teselas)', () => {
    const output = execFileSync('python3', ['-m', 'unittest', '-q', 'test_n3ds'], { cwd: fromRoot('scripts', 'rom'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    expect(output).toBe('')
  })

  // Solo con la ROM de Jose en la caché (no se versiona): vuelca las texturas de la interfaz de combate en español (343 de layouts, la hoja de iconos y 18 iconos de tipo).
  it.skipIf(!rom)('vuelca la interfaz de combate de la ROM de Ultraluna', () => {
    const out = mkdtempSync(join(tmpdir(), 'usum-ui-'))
    const script = `import sys; sys.path.insert(0, 'scripts/rom'); import usum_ui; print(len(usum_ui.dump(sys.argv[1], sys.argv[2])))`
    const count = Number(execFileSync('python3', ['-c', script, join(ROM_DIR, rom!), out], { cwd: fromRoot(), encoding: 'utf8' }).trim())
    expect(count).toBe(362)
    const index = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8')) as { name: string; png: string; width: number; height: number; sha256: string }[]
    expect(index.find((entry) => entry.name === 'timg/Battle_MainButton_All_mmj.bflim')).toMatchObject({ width: 256, height: 256 })
    expect(index.some((entry) => entry.name.endsWith('Battle_MegaButton_01.bflim'))).toBe(true)
    expect(index.filter((entry) => entry.png.startsWith('tipos/'))).toHaveLength(18)
    // Versión española del botón Z («PODER Z», con el retoque de la R y la Z), no la japonesa (primera versión de la entrada).
    const z = index.find((entry) => entry.name === 'timg/Grpfont_Battle_Zenryoku.bflim' && entry.png.startsWith('a-0-6-7-8/'))
    expect(z?.sha256).toBe('aacb2ff643637ded71bb688282d9fe58ec4a0325a8d52ba2a0c0cabb4458e082')
  }, 120_000)

  it.skipIf(!rom)('saca de la ROM las tres variantes del escenario del Árbol', () => {
    const out = mkdtempSync(join(tmpdir(), 'usum-field-'))
    const script = `import sys, json; sys.path.insert(0, 'scripts/rom'); import usum_field; print(json.dumps(usum_field.extract(sys.argv[1], sys.argv[2])))`
    const meshes = JSON.parse(execFileSync('python3', ['-c', script, join(ROM_DIR, rom!), out], { cwd: fromRoot(), encoding: 'utf8' }))
    expect(Object.keys(meshes).sort()).toEqual(['t1', 't2', 'tw'])
    expect(meshes.t1).toContain('Stage_C6_DUP')
    const gltf = JSON.parse(readFileSync(join(out, 't1.gltf'), 'utf8'))
    expect(gltf.materials.find((m: { name: string }) => m.name === 'btl_G_b_t1_grd03').extras.textures).toEqual(['btl_G_b_t1_grd03.tga', 'btl_G_b_t1_grd01.tga'])
    expect(gltf.meshes.some((m: { name: string }) => /_all_(rain|snow)/.test(m.name))).toBe(false)
    // Las runas del suelo se repiten en espejo (DEC-113): con repetición normal las piezas no casan.
    const runes = gltf.materials.find((m: { name: string }) => m.name === 'btl_G_b_t1_grd03').extras.secondTexture
    // Desde 40c6113 el glTF lleva también el filtrado de la ROM (las runas, NEAREST = 9728).
    expect(gltf.samplers[gltf.textures[runes].sampler]).toEqual({ magFilter: 9728, minFilter: 9728, wrapS: 33648, wrapT: 33648 })
    // DEC-113: el suelo de apoyo coincide en t1/t2, aunque otras piezas de t2 bajen a -90,5.
    for (const variant of ['t1', 't2']) {
      const field = JSON.parse(readFileSync(join(out, `${variant}.gltf`), 'utf8')) as FieldGeometry
      const center = arenaCenter(field, variant)
      expect(center[0]).toBeCloseTo(0, 2)
      expect(center[1]).toBeCloseTo(-.5, 3)
      expect(center[2]).toBeCloseTo(0, 2)
    }
    // DEC-113: N/F son capas geométricas separadas; no variantes nocturnas.
    for (const [variant, nearEntry, farEntry] of [['t1', 127, 149], ['t2', 128, 150], ['tw', 123, 137]]) {
      const near = JSON.parse(readFileSync(join(out, `${variant}-near.gltf`), 'utf8'))
      const far = JSON.parse(readFileSync(join(out, `${variant}-far.gltf`), 'utf8'))
      expect(near.asset.extras).toMatchObject({ entry: nearEntry, layer: 'near' })
      expect(far.asset.extras).toMatchObject({ entry: farEntry, layer: 'far' })
      expect(far.meshes.map((m: { name: string }) => m.name)).toContain('btl_F_f0uw_kumo01_OptMesh')
      expect(far.materials.find((m: { name: string }) => m.name === 'btl_A_sea_iro01').extras.textureUnits).toHaveLength(3)
    }
    const inventory = JSON.parse(readFileSync(join(out, 'rom-inventory.json'), 'utf8'))
    expect(inventory).toHaveLength(168)
    expect(readFileSync(join(out, 'environment-outside-0.bin')).subarray(0, 6).toString()).toBe('GFBENV')
  }, 120_000)
})

describe('render del fondo del Árbol', () => {
  it('t2 conserva el objetivo y la escala del suelo de t1, con la cámara delante del pebetero (DEC-113)', () => {
    const { variants } = JSON.parse(readFileSync(fromRoot('data', 'arbol', 'field-render.json'), 'utf8'))
    // Centros medidos en los glTF de las entradas 66/67; contraste ROM en el test anterior.
    const centers = { t1: [0, -.5, 0], t2: [0, -.5, 0] }
    const relative = (point: number[], origin: number[]) => point.map((value, axis) => value - origin[axis])
    expect(relative(variants.t1.camera, centers.t1)).toEqual([0, 330.5, 1450])
    expect(relative(variants.t1.target, centers.t1)).toEqual([0, 150.5, -600])
    // t2 tiene un pebetero en el eje de la cámara de t1: se acerca la cámara hasta pasarlo (z = 1000) con el mismo
    // objetivo y altura, y se abre el FOV para que el suelo del objetivo salga al mismo tamaño (Jose, 03/12/2026).
    expect(relative(variants.t2.target, centers.t2)).toEqual(relative(variants.t1.target, centers.t1))
    expect(variants.t2.camera).toEqual([0, 330, 1000])
    const distance = (v: { camera: number[]; target: number[] }) => Math.hypot(...v.camera.map((c, axis) => c - v.target[axis]))
    const halfTan = (fov: number) => Math.tan(fov * Math.PI / 360)
    expect(variants.t1.fov).toBe(34)
    expect(halfTan(variants.t2.fov) * distance(variants.t2)).toBeCloseTo(halfTan(variants.t1.fov) * distance(variants.t1), 0)
  })

  it('pasa a la página la cámara y el tono de cada variante', async () => {
    const { renderQuery } = await importScript('scripts/render-arbol-field.mjs')
    const settings = JSON.parse(readFileSync(fromRoot('data', 'arbol', 'field-render.json'), 'utf8'))
    const query = new URLSearchParams(renderQuery('t1', settings))
    expect(query.get('model')).toBe('t1.gltf')
    expect(query.get('cz')).toBe(String(settings.variants.t1.camera[2]))
    expect(query.get('tint')).toBe(settings.variants.t1.tint)
    expect(query.get('near')).toBe('t1-near.gltf')
    expect(query.get('far')).toBe('t1-far.gltf')
    expect(query.get('skyTop')).toBe(settings.variants.t1.skyTop)
    expect(() => renderQuery('t9', settings)).toThrow(/sin ajustes/)
  })
})
