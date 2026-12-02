import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SummarySprite } from './UsumSummaryTop'
import { partyMembers } from '../party/partyModel'
import { realData, realRequest, realTeam, realView } from '../party/partyFixtures'
import { speciesSprite } from '../../common/spriteUrls'
import { arbolSpritePlacement } from '../../common/arbolSpritePlacement'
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

  it('usa la pose fija con la misma colocación y escala 3D', () => {
    const image = show('accelgor')
    expect(image).toHaveAttribute('src', '/sprites/arbol3d-fijo/accelgor-front.webp')
    const placement = arbolSpritePlacement(fixed['accelgor-front'], 'front')
    const scale = Math.min(170 / 215, 126 / 158)
    expect(parseFloat(image.style.width)).toBeCloseTo(placement.width * scale, 3)
    expect(parseFloat(image.style.height)).toBeCloseTo(placement.height * scale, 3)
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
