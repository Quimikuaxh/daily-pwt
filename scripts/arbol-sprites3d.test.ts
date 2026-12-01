import { execFileSync } from 'node:child_process'
import { expect, it } from 'vitest'
import { fromRoot } from '../src/test-utils/paths'

it('publica sprites v1/v2 sin perder anclaje, escala ni encuadre', () => {
  const output = execFileSync('python3', ['-m', 'unittest', '-q', 'test_publish_arbol_sprites'], {
    cwd: fromRoot('scripts', 'rom'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  })
  expect(output).toContain('Procesando rotom-back')
})
