import type { Plugin } from 'vite'

export type OfflinePacks = {
  hashes: Record<string, string>
  groups: Record<string, { dir: string; pattern: string; bytes: number }>
  packs: Record<string, string[]>
}
export const PACKS: Record<string, string[]>
export function fileHash(bytes: Uint8Array): string
export function buildOfflinePacks(publicDir: string): OfflinePacks
export function offlinePacksPlugin(): Plugin
