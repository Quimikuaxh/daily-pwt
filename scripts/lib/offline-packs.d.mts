import type { Plugin } from 'vite'

export type OfflinePacks = {
  /** Ruta dentro del sitio → [huella, bytes]. */
  files: Record<string, [hash: string, bytes: number]>
  groups: Record<string, { dir: string; pattern: string }>
  packs: Record<string, string[]>
}
export const PACKS: Record<string, string[]>
export function fileHash(bytes: Uint8Array): string
export function buildOfflinePacks(publicDir: string): OfflinePacks
export function offlinePacksPlugin(): Plugin
