import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UsumSendOut, usumSendTiming } from './UsumSendOut'

vi.mock('./usumBallAssets', () => ({ USUM_BALL_ASSETS: { spin: '/spin.webp', open: '/open.webp' } }))
afterEach(() => vi.useRealTimers())

describe('bola 3D de envío', () => {
  it('usa giro en vuelo y monta la apertura en el instante del sonido, también a x2', () => {
    vi.useFakeTimers()
    const { container } = render(<UsumSendOut kind="playerSend" side="back" speed={2}>Pokémon</UsumSendOut>)
    const ball = () => container.querySelector('.usum-send-ball')!
    expect(ball()).toHaveAttribute('src', '/spin.webp')
    act(() => vi.advanceTimersByTime(usumSendTiming('playerSend').openAt / 2 - 1))
    expect(ball()).toHaveAttribute('src', '/spin.webp')
    act(() => vi.advanceTimersByTime(1))
    expect(ball()).toHaveAttribute('src', '/open.webp')
    expect(ball()).toHaveAttribute('data-opening', 'true')
  })
  it('recupera la bola 2D si falla el giro y deja el destello si falla la apertura', () => {
    vi.useFakeTimers()
    const { container } = render(<UsumSendOut kind="switch" side="front">Pokémon</UsumSendOut>)
    fireEvent.error(container.querySelector('.usum-send-ball')!)
    expect(container.querySelector('.usum-send-ball')).toHaveAttribute('src', expect.stringContaining('/interfaz/ball.png'))
    act(() => vi.advanceTimersByTime(usumSendTiming('switch').openAt))
    fireEvent.error(container.querySelector('.usum-send-ball')!)
    expect(container.querySelector('.usum-send-ball')).toBeNull()
    expect(container.querySelector('.usum-send-flash')).toBeInTheDocument()
  })
})
