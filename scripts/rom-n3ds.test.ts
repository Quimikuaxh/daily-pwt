import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fromRoot, importScript } from '../src/test-utils/paths'

// DEC-112: lector de ROM de 3DS (scripts/rom/n3ds.py) e interfaz de combate de USUM (scripts/rom/usum_ui.py).
const ROM_DIR = fromRoot('scripts', '.cache', 'arbol', 'rom')
const rom = existsSync(ROM_DIR) ? readdirSync(ROM_DIR).find((name) => name.endsWith('.3ds')) : undefined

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
