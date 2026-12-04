import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SummarySprite, summaryFit } from './UsumSummaryTop'
import { partyMembers } from '../party/partyModel'
import { realData, realRequest, realTeam, realView } from '../party/partyFixtures'
import { speciesSprite } from '../../common/spriteUrls'
import fixed from '../../../generated/arbol/sprites3dFijos.json'

const data = { ...realData, dex: { ...realData.dex, spriteMode: 'arbol' as const } }
const member = partyMembers(realRequest(), realView(), realData, realTeam)[0]
function show(speciesId: string) {
  render(<SummarySprite mon={{ ...member, speciesId }} data={data} />)
  return screen.getByRole('img', { name: member.name })
}

describe('frontal de Datos USUM', () => {
  it('prefiere el frontal animado publicado', () => {
    const image = show('garchomp')
    expect(image).toHaveAttribute('src', '/sprites/arbol3d/garchomp-front.webp')
    expect(image).toHaveStyle({ imageRendering: 'auto' })
  })

  // UT-261 · Cambio de requisito (Jose, 03/12/2026): más grande y con la base de la silueta en el centro de la sombra, centrada en ella.
  it('usa la pose fija, grande y apoyada en la sombra, centrada en ella', () => {
    const image = show('accelgor')
    expect(image).toHaveAttribute('src', '/sprites/arbol3d-fijo/accelgor-front.webp')
    const metadata = fixed['accelgor-front']
    const fit = summaryFit(metadata)
    expect(parseFloat(image.style.width)).toBeCloseTo(fit.width, 3)
    expect(parseFloat(image.style.left)).toBeCloseTo(fit.left, 3)
    const [left, top, right, bottom] = metadata.bounds
    const factor = fit.width / metadata.width
    // Base de la silueta en el centro de la sombra (85, 122) y centrada; llena el hueco (156 × 112) por una de sus dos medidas.
    expect(fit.top + bottom * factor).toBeCloseTo(122, 3)
    expect(fit.left + ((left + right) / 2) * factor).toBeCloseTo(85, 3)
    expect(Math.max((right - left) * factor / 156, (bottom - top) * factor / 112)).toBeCloseTo(1, 3)
    expect(image).toHaveStyle({ imageRendering: 'auto' })
    fireEvent.error(image)
    expect(image).toHaveAttribute('src', speciesSprite(data.dex, 'accelgor', 'front'))
    expect(image).toHaveStyle({ imageRendering: 'pixelated' })
  })

  it('mantiene GIF para los rechazados', () => {
    const image = show('torkoal')
    expect(image).toHaveAttribute('src', speciesSprite(data.dex, 'torkoal', 'front'))
    expect(image).toHaveStyle({ imageRendering: 'pixelated' })
  })

  it('si falla el frontal animado pasa a GIF y deja de reintentar si también falla', () => {
    const image = show('garchomp')
    fireEvent.error(image)
    expect(image).toHaveAttribute('src', speciesSprite(data.dex, 'garchomp', 'front'))
    fireEvent.error(image)
    expect(screen.queryByRole('img', { name: member.name })).not.toBeInTheDocument()
  })

  it('no usa los frontales fijos fuera del Árbol', () => {
    render(<SummarySprite mon={{ ...member, speciesId: 'accelgor' }} data={realData} />)
    expect(screen.getByRole('img', { name: member.name })).toHaveAttribute('src', speciesSprite(realData.dex, 'accelgor', 'front'))
  })
})
