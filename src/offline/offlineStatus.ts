import { useSyncExternalStore } from 'react'

/**
 * Estado sin conexión de cada modo (DEC-123), por id de `ModesDialog`. `daily` y `arbol` se guardan solos al abrir su reto del día;
 * el resto, con «Preparar sin conexión». `progress` va de 0 a 1; `bytes`, lo que pesa el paquete del modo.
 */
export type OfflineStatus =
  | { kind: 'unknown' }
  | { kind: 'missing'; bytes: number }
  | { kind: 'downloading'; progress: number; bytes: number }
  | { kind: 'ready'; bytes?: number }
  | { kind: 'failed'; bytes: number }

const UNKNOWN: OfflineStatus = { kind: 'unknown' }
const statuses = new Map<string, OfflineStatus>()
const listeners = new Set<() => void>()

export function setOfflineStatus(mode: string, status: OfflineStatus): void {
  statuses.set(mode, status)
  listeners.forEach((listener) => listener())
}

export const getOfflineStatus = (mode: string): OfflineStatus => statuses.get(mode) ?? UNKNOWN

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useOfflineStatus(mode: string): OfflineStatus {
  return useSyncExternalStore(subscribe, () => getOfflineStatus(mode), () => UNKNOWN)
}
