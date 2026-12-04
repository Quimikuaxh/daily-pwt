import type { Plugin } from 'vite'

export type OfflinePacks = { groups: Record<string, { files: string[]; bytes: number }>; packs: Record<string, string[]> }
export const PACKS: Record<string, string[]>
export function buildOfflinePacks(publicDir: string): OfflinePacks
export function offlinePacksPlugin(): Plugin
