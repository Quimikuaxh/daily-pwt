import { useState } from 'react'

/**
 * Cuántas veces ha cambiado el Pokémon en el campo de cualquiera de los dos bandos. Los paneles laterales lo usan como `key`: en cada cambio,
 * del jugador o del rival, se vuelven a montar y enseñan otra vez al activo, aunque se hubiera elegido otro Pokémon o se vuelva a uno que ya
 * estuvo (Jose, 23/12/2026).
 */
export function useSwitchCount(playerActive: number | null, rivalActive: number | null): number {
  const key = `${playerActive}|${rivalActive}`
  const [tracked, setTracked] = useState({ key, count: 0 })
  if (tracked.key !== key) {
    const next = { key, count: tracked.count + 1 }
    setTracked(next)
    return next.count
  }
  return tracked.count
}
