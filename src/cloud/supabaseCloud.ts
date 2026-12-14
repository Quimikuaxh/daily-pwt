import type { SupabaseClient } from '@supabase/supabase-js'
import { CloudError, type CloudApi, type CloudDay, type FriendProfile, type HistoryItem, type PlayerRow, type PointsRow, type RankingPage, type SharedReplay, type StreakRow, type Summary, type SurvivorsRow } from './api'
import type { Cloud } from './account'
import { cloudConfig } from './config'
import { discordStartUrl } from './discordLink'
import type { CloudAuth, Session } from './auth'

/** Error de PostgREST: con código (SQLSTATE o `PGRST…`) lo rechazó el servidor; sin él, falló la red. */
function toCloudError(error: { message?: string; code?: string } | null | undefined): CloudError {
  const code = error?.code ?? ''
  const permanent = code !== ''
  return new CloudError(permanent && code === 'P0001' ? (error?.message ?? code) : code || (error?.message ?? 'network'), permanent)
}

/**
 * Postgres no admite U+0000 en `jsonb` (rechaza la petición con 400), y la semilla de cada combate de campaña (`battleSeed`) lo usa de
 * separador: guardar un combate preparado fallaba para todos (13/11/2026). Al guardar se cambia por U+2400 («␀», que no aparece en los
 * datos del juego) y al leer se deshace, así la semilla vuelve a ser la misma. Va en el transporte, no en la semilla: cambiarla
 * dejaría inservibles los guardados pendientes que ya tienen los jugadores, que se reenvían igual. Recorre solo las cadenas.
 */
const NUL = String.fromCharCode(0)
const NUL_STAND_IN = '\u2400'
function mapStrings(value: unknown, map: (text: string) => string): unknown {
  if (typeof value === 'string') return map(value)
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, map))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [map(key), mapStrings(item, map)]))
  return value
}
export const toCloudJson = <T>(value: T): T => mapStrings(value, (text) => text.replaceAll(NUL, NUL_STAND_IN)) as T
export const fromCloudJson = <T>(value: T): T => mapStrings(value, (text) => text.replaceAll(NUL_STAND_IN, NUL)) as T

/** `functionsUrl`: las Edge Functions del proyecto (`…/functions/v1`), para el aviso por Discord. */
export function supabaseApi(client: SupabaseClient, functionsUrl: string): CloudApi {
  async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    let result
    try {
      result = await client.rpc(name, args)
    } catch (error) {
      throw new CloudError(error instanceof Error ? error.message : 'network', false)
    }
    if (result.error) throw toCloudError(result.error)
    return result.data as T
  }
  const numeric = <T extends Record<string, unknown>>(rows: T[], key: keyof T) => rows.map((row) => ({ ...row, [key]: Number(row[key]) }))

  return {
    getBetaModes: async () => {
      const { data, error } = await client.from('pwt_beta_access').select('mode')
      if (error) throw toCloudError(error)
      return (data ?? []).map((row: { mode: string }) => row.mode)
    },
    getTower: async () => fromCloudJson(await rpc('get_tower')),
    saveTower: ({ operationId, expectedRevision, record }) => rpc('save_tower', {
      p_operation_id: operationId, p_expected_revision: expectedRevision,
      p_version: record.version, p_state: toCloudJson(record.state), p_battle: toCloudJson(record.battle),
    }),
    getCampaign: async () => fromCloudJson(await rpc('get_campaign')),
    saveCampaign: ({ operationId, expectedRevision, record }) => rpc('save_campaign', {
      p_operation_id: operationId, p_expected_revision: expectedRevision,
      p_version: record.version, p_state: toCloudJson(record.state), p_battle: toCloudJson(record.battle),
    }),
    ensureProfile: () => rpc('ensure_profile'),
    setNickname: (nickname) => rpc('set_nickname', { p_nickname: nickname }),
    createGuestClaim: () => rpc('create_guest_claim'),
    claimGuest: (code) => rpc('claim_guest', { p_code: code }),
    startOfficial: (entry, sizes) =>
      rpc('start_official', {
        p_date: entry.date,
        p_challenge_number: entry.challengeNumber,
        p_trainer_id: entry.trainerId,
        p_variant_id: entry.variantId,
        p_data_version: entry.dataVersion,
        p_seed: entry.battle.seed,
        p_ai: entry.battle.ai,
        p_lead_index: entry.battle.leadIndex,
        p_player_size: sizes.player,
        p_rival_size: sizes.rival,
      }),
    saveTurn: (date, decisions, state) =>
      rpc('save_turn', { p_date: date, p_decisions: decisions, p_turn: state.turn, p_player_remaining: state.playerRemaining, p_rival_remaining: state.rivalRemaining }),
    finishOfficial: (date, ended, decisions) =>
      rpc('finish_official', {
        p_date: date,
        p_result: ended.result,
        p_reason: ended.reason,
        p_turns: ended.turns,
        p_survivors: ended.playerAlive,
        p_player_fainted: ended.playerFainted,
        p_rival_fainted: ended.rivalFainted,
        p_decisions: decisions,
      }),
    voidOfficial: (date, reason) => rpc('void_official', { p_date: date, p_reason: reason }),
    restartOfficial: (date) => rpc('restart_official', { p_date: date }),
    // Solo días terminados: sin `battle` (es null), con los nombres de `DayRecord` que lee `import_days`.
    importDays: (days) => rpc('import_days', { p_days: days.map((day) => ({ ...day, battle: null })) }),
    myDays: () => rpc<CloudDay[]>('my_days'),
    mySummary: async () => {
      const summary = await rpc<Summary>('my_summary')
      return { ...summary, points: summary.points.map((day) => ({ ...day, points: Number(day.points) })) }
    },
    pointsRanking: async (month, scope, page) => {
      const result = await rpc<RankingPage<PointsRow>>('points_ranking_page', { p_month: month, p_scope: scope, p_page: page })
      return { ...result, rows: numeric(result.rows, 'points') }
    },
    streakRanking: (scope, page) => rpc<RankingPage<StreakRow>>('streak_ranking_page', { p_scope: scope, p_page: page }),
    survivorsRanking: (scope, page) => rpc<RankingPage<SurvivorsRow>>('survivors_ranking_page', { p_scope: scope, p_page: page }),
    dayWins: (date) => rpc<{ wins: number; players: number }>('day_wins', { p_date: date }),
    searchPlayers: (query) => rpc<PlayerRow[]>('search_players', { p_query: query }),
    sendFriendRequest: (nickname) => rpc('send_friend_request', { p_nickname: nickname }),
    respondFriendRequest: (nickname, accept) => rpc('respond_friend_request', { p_nickname: nickname, p_accept: accept }),
    cancelFriendRequest: (nickname) => rpc('cancel_friend_request', { p_nickname: nickname }),
    removeFriend: (nickname) => rpc('remove_friend', { p_nickname: nickname }),
    listFriends: () => rpc<PlayerRow[]>('list_friends'),
    playerProfile: async (nickname) => {
      const profile = await rpc<FriendProfile>('player_profile', { p_nickname: nickname })
      return { ...profile, points: profile.points.map((day) => ({ ...day, points: Number(day.points) })) }
    },
    getPlayerReplay: (nickname, date) => rpc<string>('get_player_replay', { p_nickname: nickname, p_date: date }),
    saveReplay: (date, data) => rpc('save_replay', { p_date: date, p_data: data }),
    myHistory: () => rpc<HistoryItem[]>('my_history'),
    getMyReplay: (date) => rpc<string>('get_my_replay', { p_date: date }),
    shareReplay: (date) => rpc<string>('share_replay', { p_date: date }),
    getSharedReplay: (id) => rpc<SharedReplay>('get_shared_replay', { p_id: id }),
    deleteSharedReplay: (id) => rpc('delete_shared_replay', { p_id: id }),
    discordReminder: () => rpc('discord_reminder'),
    discordLinkUrl: async (timeZone) => discordStartUrl(functionsUrl, await rpc<string>('discord_link_start', { p_time_zone: timeZone })),
    setDiscordReminder: (enabled, minute, timeZone) => rpc('set_discord_reminder', { p_enabled: enabled, p_minute: minute, p_time_zone: timeZone }),
    discordUnlink: () => rpc('discord_unlink'),
    requestLive: (nickname) => rpc('request_live', { p_nickname: nickname }),
    liveInbox: () => rpc('live_inbox'),
    answerLiveRequest: (nickname, accept) => rpc('answer_live_request', { p_nickname: nickname, p_accept: accept }),
    liveBattle: (nickname) => rpc('live_battle', { p_nickname: nickname }),
  }
}

function supabaseAuth(client: SupabaseClient): CloudAuth {
  const toSession = (user: { id: string; is_anonymous?: boolean } | null | undefined): Session | null =>
    user ? { userId: user.id, anonymous: user.is_anonymous ?? false } : null

  return {
    async getSession() {
      // Con la sesión caducada, `getSession` la renueva. Si falla, el error dice por qué: red (se reintenta) o sesión que ya no vale.
      const { data, error } = await client.auth.getSession()
      if (error) throw toCloudError(error)
      return toSession(data.session?.user)
    },
    async signInAnonymously() {
      const { data, error } = await client.auth.signInAnonymously()
      const session = toSession(data.user)
      if (error || !session) throw toCloudError(error)
      return session
    },
    async signInWithGoogle({ token, nonce }) {
      const { data, error } = await client.auth.signInWithIdToken({ provider: 'google', token, nonce })
      const session = toSession(data.user)
      if (error || !session) throw toCloudError(error)
      return session
    },
    async signOut() {
      await client.auth.signOut()
    },
  }
}

/** Carga `supabase-js` aparte (no entra en la ruta crítica) y crea el cliente sobre el esquema `pwt`. `null` sin configuración. */
export async function loadCloud(config = cloudConfig()): Promise<Cloud | null> {
  if (!config) return null
  const { createClient } = await import('@supabase/supabase-js')
  const client = createClient(config.url, config.key, {
    db: { schema: 'pwt' },
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'daily-pwt:auth' },
  }) as unknown as SupabaseClient
  return { api: supabaseApi(client, `${config.url}/functions/v1`), auth: supabaseAuth(client) }
}
