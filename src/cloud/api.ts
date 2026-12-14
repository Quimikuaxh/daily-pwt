import type { AiKind, EndReason, EngineEnd } from '../battle/protocol'
import type { DayRecord, Decision, NewOfficial, VoidReason } from '../storage/gameStore'
import type { CampaignRecord } from '../storage/campaignStore'

import type { TowerRecord } from '../storage/towerStore'

export type ProgressOperation<Record> = { operationId: string; expectedRevision: number; record: Record }
export type CampaignOperation = ProgressOperation<CampaignRecord>
export type CampaignReceipt = { operationId: string; revision: number }

/**
 * Llamadas a las funciones del esquema `pwt` (supabase/migrations, DEC-63). La aplicación solo conoce esta interfaz: la implementación
 * con `supabase-js` está en `supabaseCloud.ts` y los tests usan una falsa.
 */

/** Día de la cuenta: un `DayRecord` más lo que solo sabe el servidor. */
export type CloudDay = DayRecord & { imported: boolean; validated: boolean }

export type StartResult = { created: boolean; day: CloudDay }

export type DayPoints = { date: string; points: number; provisional: boolean }

/** `nicknameChosen`: si ha elegido su nombre o sigue con el provisional (RF-94b); falta si el servidor aún no tiene esa migración. */
export type Summary = { nickname: string | null; nicknameChosen?: boolean; registered: boolean; points: DayPoints[]; incomingRequests: number }

export type RankingScope = 'global' | 'friends'
/** `verified`: jugador con cuenta (tick). `nickname` es `null` si era sin cuenta y su nombre se liberó (RF-113). */
export type PointsRow = { rank: number; nickname: string | null; verified: boolean; points: number; provisional: boolean; me: boolean }
export type StreakRow = { rank: number; nickname: string | null; verified: boolean; streak: number; me: boolean }
/** «Vivos hoy» (Jose, 27/11/2026): Pokémon en pie al acabar el oficial de hoy; `rank` y `survivors` a `null` si aún no lo ha terminado. */
export type SurvivorsRow = { rank: number | null; nickname: string | null; verified: boolean; survivors: number | null; me: boolean }
/** Una página de 20 de un ranking (RF-108). `myPage`: la página del jugador, o `null` si no aparece. */
export type RankingPage<Row> = { page: number; pages: number; total: number; myPage: number | null; rows: Row[] }

/** Un oficial del historial (F5, RF-124): su resultado y, si se compartió, el id del enlace. */
export type HistoryItem = {
  mode?: 'pwt' | 'arbol'
  date: string
  challengeNumber: number
  trainerId: string
  variantId: string
  status: 'won' | 'lost'
  turns: number | null
  survivors: number | null
  /** Debilitados al acabar, en el orden del equipo; `null` en los días que no lo tienen. */
  playerFainted: boolean[] | null
  sharedId: string | null
  /**
   * Solo en el historial de un amigo: si se puede ver su repetición (las de días cerrados y, desde el 04/11/2026, la de hoy si quien mira
   * ya terminó su oficial de hoy). Un servidor anterior no lo trae: entonces, solo las de días cerrados.
   */
  watchable?: boolean
}

/** Repetición compartida (RF-132). `mine`: la compartió quien la está viendo (puede borrarla, RF-133). */
export type SharedReplay = { id: string; nickname: string | null; date: string; challengeNumber: number; trainerId: string; data: string; mine: boolean }

/** Vista de un amigo (decisión de Jose, 29/10/2026): sus días ya cerrados, los puntos de esos días y su historial (sin enlaces). */
export type FriendProfile = { nickname: string; days: CloudDay[]; points: DayPoints[]; history: HistoryItem[] }

/** Relación con otro jugador: amigo, solicitud recibida, solicitud enviada o ninguna. */
export type Relation = 'friend' | 'incoming' | 'outgoing' | 'none'
/**
 * `playing`, `live` y `unfinished` solo en los amigos (RF-111c): si juega ahora su oficial (ha guardado un turno hace poco), cómo va la
 * solicitud de verlo en directo de hoy y si lo tiene a medias sin tocarlo hace rato (DEC-82).
 */
export type PlayerRow = { nickname: string; relation: Relation; playing?: boolean; live?: LiveStatus | null; unfinished?: boolean }

export type LiveStatus = 'pending' | 'accepted' | 'rejected'

/** Para quien juega: quién pide verle (por contestar) y cuántos le ven. */
export type LiveInbox = { pending: string[]; watching: number }

/**
 * El oficial de un amigo que ha aceptado (RF-111c): en curso, con lo guardado hasta el último turno; terminado, con las decisiones finales
 * y el motivo; o anulado.
 */
export type LiveBattle =
  | { state: 'live'; date: string; seed: string; ai: AiKind; leadIndex: number; decisions: Decision[]; turn: number }
  | { state: 'ended'; date: string; seed: string; ai: AiKind; leadIndex: number; decisions: Decision[]; reason: EndReason }
  | { state: 'void'; date: string }

export interface CloudApi {
  /** Modos beta concedidos a la sesión; RLS limita la lectura a sus filas. */
  getBetaModes(): Promise<string[]>
  getTower(): Promise<unknown>
  saveTower(operation: ProgressOperation<TowerRecord>): Promise<CampaignReceipt>
  getCampaign(): Promise<unknown>
  saveCampaign(operation: CampaignOperation): Promise<CampaignReceipt>
  ensureProfile(): Promise<{ nickname: string; created: boolean; registered: boolean }>
  setNickname(nickname: string): Promise<string>
  /** Sesión anónima: código de un solo uso (una hora) para pasar lo jugado a la cuenta al iniciar sesión. */
  createGuestClaim(): Promise<string>
  /** Cuenta: canjea el código; recibe los días que no tenga y, si es nueva, el nombre de la sesión anónima. */
  claimGuest(code: string): Promise<{ days: number; nickname: string | null }>
  startOfficial(entry: NewOfficial, sizes: { player: number; rival: number }): Promise<StartResult>
  saveTurn(date: string, decisions: Decision[], state: { turn: number; playerRemaining: number; rivalRemaining: number }): Promise<void>
  finishOfficial(date: string, ended: EngineEnd, decisions: Decision[]): Promise<{ validated: boolean }>
  voidOfficial(date: string, reason: VoidReason): Promise<void>
  /** DEC-129: borra el oficial en curso de hoy para volver a empezarlo (una vez por día). */
  restartOfficial(date: string): Promise<void>
  importDays(days: DayRecord[]): Promise<number>
  myDays(): Promise<CloudDay[]>
  mySummary(): Promise<Summary>
  /** `page` null: la del jugador (o la primera, si no aparece). */
  pointsRanking(month: string, scope: RankingScope, page: number | null): Promise<RankingPage<PointsRow>>
  streakRanking(scope: RankingScope, page: number | null): Promise<RankingPage<StreakRow>>
  survivorsRanking(scope: RankingScope, page: number | null): Promise<RankingPage<SurvivorsRow>>
  /** «Victorias de jugadores: X/Y» bajo el rival de Hoy: oficiales de ese día terminados y validados, y cuántos de ellos ganaron. */
  dayWins(date: string): Promise<{ wins: number; players: number }>
  searchPlayers(query: string): Promise<PlayerRow[]>
  sendFriendRequest(nickname: string): Promise<Relation>
  respondFriendRequest(nickname: string, accept: boolean): Promise<void>
  cancelFriendRequest(nickname: string): Promise<void>
  removeFriend(nickname: string): Promise<void>
  listFriends(): Promise<PlayerRow[]>
  /** Solo de un amigo (`not_friends` si no lo es) y sin el día de hoy hasta que se cierre. */
  playerProfile(nickname: string): Promise<FriendProfile>
  getPlayerReplay(nickname: string, date: string): Promise<string>
  /** F5: repetición comprimida del oficial de ese día (`encodeReplay`). */
  saveReplay(date: string, data: string): Promise<void>
  myHistory(): Promise<HistoryItem[]>
  getMyReplay(date: string): Promise<string>
  /** Crea el enlace (o devuelve el que hay) y da su id. */
  shareReplay(date: string): Promise<string>
  getSharedReplay(id: string): Promise<SharedReplay>
  deleteSharedReplay(id: string): Promise<void>
  /** Aviso por Discord (RF-115 a RF-119), o `null` sin Discord vinculado. Solo con cuenta. */
  discordReminder(): Promise<DiscordReminder | null>
  /** Empieza la vinculación y da la dirección a la que ir (la Edge Function, que lleva a Discord). */
  discordLinkUrl(timeZone: string): Promise<string>
  setDiscordReminder(enabled: boolean, minute: number, timeZone: string): Promise<void>
  discordUnlink(): Promise<void>
  /** Ver en directo (RF-111c). */
  requestLive(nickname: string): Promise<LiveStatus>
  liveInbox(): Promise<LiveInbox>
  answerLiveRequest(nickname: string, accept: boolean): Promise<void>
  liveBattle(nickname: string): Promise<LiveBattle>
}

/** Aviso por Discord: hora en minutos desde medianoche de `timeZone`; `failed`, el último mensaje no llegó. */
export type DiscordReminder = { name: string; enabled: boolean; minute: number; timeZone: string; failed: boolean }

/**
 * Error de una llamada. `permanent`: el servidor la rechazó (`raise exception` de las funciones, con `code` = el mensaje, p. ej.
 * `nickname_taken`); repetirla no sirve. Si no, es de red o del servicio y se puede reintentar.
 */
export class CloudError extends Error {
  constructor(readonly code: string, readonly permanent: boolean) {
    super(code)
    this.name = 'CloudError'
  }
}

export const isPermanent = (error: unknown): boolean => error instanceof CloudError && error.permanent
