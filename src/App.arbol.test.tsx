import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { makeGameData } from './test-utils/fixtures'
import { mockClient } from './test-utils/clientMock'

vi.mock('./ui/battle-tower/TowerScreen', () => ({ default: () => null }))
vi.mock('./ui/campaign/CampaignScreen', () => ({ default: () => null }))
vi.mock('./ui/campaign-unova/unovaKit', () => ({ unovaKit: {} }))
vi.mock('./ui/arbol/ArbolScreen', () => ({ default: () => <h1>Árbol beta cargado</h1> }))
beforeEach(() => { window.history.replaceState(null, '', '/'); localStorage.clear() })
afterEach(() => window.history.replaceState(null, '', '/'))

describe('entrada beta del Árbol', () => {
  it('acepta ?modo=arbol sin alterar la entrada normal del PWT', async () => {
    window.history.replaceState(null, '', '/?modo=arbol')
    render(<App data={makeGameData()} createClient={mockClient} />)
    expect(await screen.findByRole('heading', { name: 'Árbol beta cargado' })).toBeInTheDocument()
  })

  it('ofrece el Árbol siempre en Modos con las ilustraciones aprobadas y lo abre', async () => {
    const user = userEvent.setup()
    const { container } = render(<App data={makeGameData()} createClient={mockClient} />)
    await user.click(screen.getByRole('button', { name: /Modos de juego/i }))
    const entry = await screen.findByRole('button', { name: /^Daily Battle Tree \(beta\)/ })
    expect(container.querySelector('img[src$="ui/usum/vs/rojo.png"]')).toBeInTheDocument()
    expect(container.querySelector('img[src$="ui/usum/vs/azul.png"]')).toBeInTheDocument()
    await user.click(entry)
    expect(await screen.findByRole('heading', { name: 'Árbol beta cargado' })).toBeInTheDocument()
  })
})
