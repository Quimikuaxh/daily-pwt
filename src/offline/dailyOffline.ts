import { useEffect } from 'react'
import { audioUrls, battleMusicFor, CRITICAL_HEALTH_MUSIC, LAST_POKEMON_MUSIC, VICTORY_MUSIC } from '../audio/audio'
import type { GameData } from '../core/types'
import type { BattleChallenge } from '../ui/battle/battleTypes'
import { challengeItemIconUrls, challengeSpriteUrls } from '../ui/battle/preloadAssets'
import { setOfflineStatus } from './offlineStatus'
import { offlineSupported, serviceWorkerReady } from './serviceWorkerReady'

/**
 * Lo que un reto del día necesita fuera del paquete base (DEC-123): sprites e iconos de objeto de los 12 Pokémon y del rival, su música
 * (con la del último Pokémon, la de vida baja y la de victoria) y los 12 gritos. Los efectos y la interfaz ya van en el paquete base.
 * `music`: el tema del rival si no es el de `battleMusicFor` (el Árbol lo trae en sus datos); `victory`, el jingle de Resultado del modo.
 */
export function challengeOfflineUrls(challenge: BattleChallenge, data: GameData, music = battleMusicFor(challenge.trainer), victory = VICTORY_MUSIC): string[] {
  const species = [...challenge.playerTeam, ...challenge.rivalTeam].map((set) => set.species)
  const cries = species.map((id) => data.dex.species[id]?.spriteId ?? id)
  return [
    ...challengeSpriteUrls(challenge, data),
    ...challengeItemIconUrls(challenge),
    ...audioUrls([music, LAST_POKEMON_MUSIC, CRITICAL_HEALTH_MUSIC, victory], cries),
  ]
}

/** URLs de los retos de hoy guardados (daily y Árbol): borrar la descarga de un modo no las quita. */
const todayUrls = new Map<string, readonly string[]>()
export const protectedUrls = (): string[] => [...todayUrls.values()].flat().map((url) => new URL(url, document.baseURI).href)

/**
 * Al abrir el reto del día con red, lo guarda en la caché en segundo plano: después se juega sin conexión. Solo el de hoy, nunca días
 * siguientes (PRD §0, «Jugar sin conexión»). `mode` es el id de Modos (`daily` o `arbol`) cuyo estado se actualiza; al acabar el del
 * reto diario marca `<html data-offline-ready="1">`, que espera el e2e de sin conexión. `urls` se calcula una vez por reto.
 */
export function useCacheChallengeForOffline(mode: 'daily' | 'arbol', urls: () => readonly string[], key: unknown): void {
  useEffect(() => {
    if (!offlineSupported() || !navigator.onLine) return
    const controller = new AbortController()
    const start = () => {
      setOfflineStatus(mode, { kind: 'downloading', progress: 0, bytes: 0 })
      const list = urls()
      todayUrls.set(mode, list)
      // Importación dinámica: `offlineCache` (manifiesto y huella) no entra en la carga inicial (presupuesto de E2E-21).
      import('./offlineCache').then(({ cacheUrls }) => cacheUrls(list, { signal: controller.signal, concurrency: 3, onProgress: ({ done, total }) => setOfflineStatus(mode, { kind: 'downloading', progress: done / total, bytes: 0 }) }))
        .then(() => {
          setOfflineStatus(mode, { kind: 'ready' })
          if (mode === 'daily') document.documentElement.dataset.offlineReady = '1'
        })
        .catch(() => {
          if (!controller.signal.aborted) setOfflineStatus(mode, { kind: 'failed', bytes: 0 })
        })
    }
    // Solo con el service worker activo, y en reposo.
    let idle: number | null = null
    void serviceWorkerReady().then(() => {
      if (controller.signal.aborted) return
      idle = typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(start, { timeout: 3000 }) : window.setTimeout(start, 500)
    })
    return () => {
      controller.abort()
      if (idle === null) return
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle)
      else window.clearTimeout(idle)
    }
    // `urls` va resumida en `key` (el reto).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, key])
}
