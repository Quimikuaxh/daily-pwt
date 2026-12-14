import { vi } from 'vitest'
import type { Cloud } from '../cloud/account'
import { CloudError, type CloudApi, type CloudDay, type RankingPage } from '../cloud/api'
import type { CloudAuth, Session } from '../cloud/auth'

/** Rechazo del servidor (`raise exception` de una función) y fallo de red, como los da `supabaseCloud.ts`. */
export const serverError = (code: string) => new CloudError(code, true)
export const networkError = () => new CloudError('Failed to fetch', false)

/** `CloudApi` falsa: todo responde bien y vacío; cada método es un `vi.fn` que los tests cambian. */
export function fakeApi(over: Partial<CloudApi> = {}): CloudApi & { [K in keyof CloudApi]: ReturnType<typeof vi.fn> } {
  const api: CloudApi = {
    getBetaModes: async () => [],
    getTower: async () => null,
    saveTower: async ({ operationId, record }) => ({ operationId, revision: record.revision }),
    getCampaign: async () => null,
    saveCampaign: async ({ operationId, record }) => ({ operationId, revision: record.revision }),
    ensureProfile: async () => ({ nickname: 'entrenador_00001', created: true, registered: true }),
    setNickname: async (nickname) => nickname,
    createGuestClaim: async () => 'codigo-1',
    claimGuest: async () => ({ days: 0, nickname: null }),
    startOfficial: async (entry) => ({ created: true, day: cloudDay({ date: entry.date, battle: { ...entry.battle, decisions: [], checkpoint: null } }) }),
    saveTurn: async () => undefined,
    finishOfficial: async () => ({ validated: true }),
    voidOfficial: async () => undefined,
    restartOfficial: async () => undefined,
    importDays: async (days) => days.length,
    myDays: async () => [],
    mySummary: async () => ({ nickname: null, registered: false, points: [], incomingRequests: 0 }),
    pointsRanking: async () => rankingPage([]),
    streakRanking: async () => rankingPage([]),
    survivorsRanking: async () => rankingPage([]),
    dayWins: async () => ({ wins: 0, players: 0 }),
    searchPlayers: async () => [],
    sendFriendRequest: async () => 'outgoing',
    respondFriendRequest: async () => undefined,
    cancelFriendRequest: async () => undefined,
    removeFriend: async () => undefined,
    listFriends: async () => [],
    playerProfile: async (nickname) => ({ nickname, days: [], points: [], history: [] }),
    getPlayerReplay: async () => '',
    saveReplay: async () => undefined,
    myHistory: async () => [],
    getMyReplay: async () => '',
    shareReplay: async () => 'abcdefghij',
    getSharedReplay: async (id) => ({ id, nickname: 'Jose', date: '2026-10-29', challengeNumber: 6, trainerId: 'misty', data: '', mine: false }),
    deleteSharedReplay: async () => undefined,
    discordReminder: async () => null,
    discordLinkUrl: async () => 'https://proyecto.supabase.co/functions/v1/pwt-discord?start=estado',
    setDiscordReminder: async () => undefined,
    discordUnlink: async () => undefined,
    requestLive: async () => 'pending',
    liveInbox: async () => ({ pending: [], watching: 0 }),
    answerLiveRequest: async () => undefined,
    liveBattle: async () => ({ state: 'void', date: '2026-11-04' }),
    ...over,
  }
  return Object.fromEntries(Object.entries(api).map(([name, method]) => [name, vi.fn(method)])) as never
}

export function fakeAuth(session: Session | null, over: Partial<CloudAuth> = {}): CloudAuth & { [K in keyof CloudAuth]: ReturnType<typeof vi.fn> } {
  let anonymous = 0
  const auth: CloudAuth = {
    getSession: async () => session,
    signInAnonymously: async () => ({ userId: `anon-${++anonymous}`, anonymous: true }),
    signInWithGoogle: async () => ({ userId: 'g1', anonymous: false }),
    signOut: async () => undefined,
    ...over,
  }
  return Object.fromEntries(Object.entries(auth).map(([name, method]) => [name, vi.fn(method)])) as never
}

export const fakeCloud = (session: Session | null, api = fakeApi(), auth = fakeAuth(session)): Cloud & { api: typeof api; auth: typeof auth } => ({ api, auth })

/** Una sola página con estas filas (`myPage` la del jugador si sale). */
export function rankingPage<Row extends { me: boolean }>(rows: Row[], over: Partial<RankingPage<Row>> = {}): RankingPage<Row> {
  return { page: 1, pages: 1, total: rows.length, myPage: rows.some((row) => row.me) ? 1 : null, rows, ...over }
}

/** Día de la cuenta terminado, con lo que devuelve `my_days`. */
export function cloudDay(over: Partial<CloudDay> = {}): CloudDay {
  return {
    date: '2026-10-20', challengeNumber: 1, trainerId: 'misty', variantId: 'misty-1', dataVersion: 'v1', status: 'won',
    startedAt: '2026-10-20T10:00:00.000Z', finishedAt: '2026-10-20T10:10:00.000Z', turns: 10, survivors: 3,
    playerFainted: [true, true, true, false, false, false], rivalFainted: 6, endReason: 'faint', voidReason: null, battle: null,
    imported: false, validated: true, ...over,
  }
}
