import type { EngineEnd } from '../battle/protocol'
import type { Decision, GameStore, NewOfficial, VoidReason } from '../storage/gameStore'
import { accountStorageKey, LocalStorageStore } from '../storage/localStorageStore'
import { CloudError, isPermanent, type CloudApi, type StartResult } from './api'
import type { CloudAuth, Session } from './auth'
import type { GoogleCredential } from './googleIdentity'
import { CloudSync, outboxKey, type TurnState } from './cloudSync'
import { isPlayer, type AccountState } from './state'
import { AccountCampaign, AccountTower } from './campaign'

export { isPlayer, type AccountState }

export type Cloud = { api: CloudApi; auth: CloudAuth }

/**
 * Marca de que este navegador tenía abierta una sesión de Google (RF-96b). Si al abrir la web ya no está, la sesión se perdió (caducó, se
 * cerró en otro sitio o falló su renovación) y se avisa, en vez de pasar sin decir nada a jugar sin cuenta. Se quita al cerrar sesión.
 */
export const ACCOUNT_SESSION_KEY = 'daily-pwt:account-session'

/** Último nickname de la cuenta de Google de este navegador: con la sesión abierta sin conexión se enseña el que había. */
export const ACCOUNT_NICKNAME_KEY = 'daily-pwt:account-nickname'

/** Código para pasar a la cuenta lo jugado sin cuenta: se pide antes de abrir la sesión de Google y se canjea al abrirla. */
export const GUEST_CLAIM_KEY = 'daily-pwt:guest-claim'

/** Otro dispositivo ya había empezado el oficial de este día (RF-98): el de aquí no cuenta y se enseña el de la cuenta. */
export type ConflictListener = (date: string) => void

/**
 * Cuenta del jugador (F4, DEC-63): abre la sesión (anónima si no hay otra), elige el almacén que leen las pantallas (el local o la caché de
 * la cuenta) y replica el oficial en la base de datos con `CloudSync`. Nada de esto bloquea el juego: si algo falla, se sigue en local.
 */
export class Account {
  readonly campaign: AccountCampaign
  readonly tower: AccountTower
  private campaignSuspended = false
  private state: AccountState
  private readonly listeners = new Set<() => void>()
  private readonly conflictListeners = new Set<ConflictListener>()
  private cloud: Cloud | null = null
  private betaRequest = 0
  /** La sesión de Google de este navegador se perdió al abrir la web (RF-96b): App lo avisa en Hoy. */
  sessionLost = false
  private sync: CloudSync | null = null
  private accountStore: LocalStorageStore | null = null
  /** Sesión de Google abierta sin conexión (`openOffline`): al volver la red se abre de verdad (`reconnect`). */
  private offlineSession = false
  private reconnecting: Promise<void> | null = null

  constructor(
    private readonly cloudLoader: Promise<Cloud | null> | null,
    private readonly storage: Storage | null,
    private readonly localStore: GameStore,
  ) {
    this.state = cloudLoader ? { status: 'connecting' } : { status: 'disabled' }
    this.campaign = new AccountCampaign(storage)
    this.tower = new AccountTower(storage)
    if (typeof window !== 'undefined') window.addEventListener('online', () => { void this.reconnect() })
  }

  getState = (): AccountState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  onConflict(listener: ConflictListener): () => void {
    this.conflictListeners.add(listener)
    return () => this.conflictListeners.delete(listener)
  }

  private set(state: AccountState): void {
    this.state = state
    this.setProgressAccount(state)
    for (const listener of this.listeners) listener()
  }

  private setProgressAccount(state: AccountState | null) {
    const userId = !this.campaignSuspended && state?.status === 'signedIn' ? state.userId : null
    const api = userId ? this.cloud?.api ?? null : null
    this.campaign.setAccount(api, userId)
    this.tower.setAccount(api, userId)
  }

  get api(): CloudApi | null {
    return isPlayer(this.state) ? (this.cloud?.api ?? null) : null
  }

  /** El almacén que leen y escriben las pantallas: el de la cuenta con sesión de Google; si no, el local. */
  get store(): GameStore {
    return this.state.status === 'signedIn' && this.accountStore ? this.accountStore : this.localStore
  }

  async start(): Promise<void> {
    if (!this.cloudLoader) return
    try {
      this.cloud = await this.cloudLoader
      if (!this.cloud) return this.set({ status: 'disabled' })
      await this.connect()
    } catch {
      this.openOffline()
    }
  }

  /**
   * Un fallo de red al renovar la sesión no la sustituye por una anónima (perdería la de Google): lanza y `start` sigue sin conexión. Si el
   * servidor la rechaza, ya no vale: se avisa y se juega sin cuenta.
   */
  private async connect(): Promise<void> {
    const cloud = this.cloud as Cloud
    let session: Session | null
    try {
      session = await cloud.auth.getSession()
    } catch (error) {
      if (!isPermanent(error)) throw error
      session = null
    }
    if (!session) this.noteLostSession()
    await this.open(session ?? (await cloud.auth.signInAnonymously()))
  }

  /**
   * Sin conexión al abrir la web (DEC-124): si este navegador tenía abierta una sesión de Google (`ACCOUNT_SESSION_KEY`), se sigue con ella
   * sobre lo guardado en el dispositivo (historial de la cuenta, campañas y Torre), sin pedir nada al servidor; al volver la red se abre de
   * verdad (`reconnect`). Sin esa marca, `offline` como siempre: se juega en local.
   */
  private openOffline(): void {
    let userId: string | null = null
    let nickname: string | null = null
    try {
      userId = this.storage?.getItem(ACCOUNT_SESSION_KEY) ?? null
      nickname = this.storage?.getItem(ACCOUNT_NICKNAME_KEY) ?? null
    } catch {
      // Sin almacenamiento no hay nada guardado de la cuenta.
    }
    if (!userId || !this.cloud) return this.set({ status: 'offline' })
    this.offlineSession = true
    this.sync = null
    this.accountStore = new LocalStorageStore(this.storage, undefined, accountStorageKey(userId))
    this.set({ status: 'signedIn', userId, nickname, summary: null })
  }

  /** Al volver la red: si se abrió sin conexión, abre la sesión de verdad (sube lo jugado y baja lo de la cuenta). */
  private reconnect(): Promise<void> {
    if (!this.cloud || (!this.offlineSession && this.state.status !== 'offline')) return Promise.resolve()
    this.reconnecting ??= this.connect()
      .catch(() => undefined)
      .finally(() => { this.reconnecting = null })
    return this.reconnecting
  }

  private noteLostSession(): void {
    try {
      if (!this.storage || this.storage.getItem(ACCOUNT_SESSION_KEY) === null) return
      this.storage.removeItem(ACCOUNT_SESSION_KEY)
      this.sessionLost = true
    } catch {
      // Sin almacenamiento no hay marca: no se puede saber si había sesión.
    }
  }

  private async open(session: Session): Promise<void> {
    const cloud = this.cloud as Cloud
    this.offlineSession = false
    this.sync = new CloudSync(cloud.api, this.storage, outboxKey(session.userId), (result, entry) => this.started(result, entry))
    if (session.anonymous) {
      this.accountStore = null
      this.set({ status: 'guest', userId: session.userId, nickname: null, summary: null })
      void this.sync.flush()
      try {
        const profile = await cloud.api.ensureProfile()
        if (this.state.status === 'guest') this.set({ ...this.state, nickname: profile.nickname })
      } catch {
        // Sin nombre de momento: se juega igual y el oficial cuenta; el perfil se pide en la próxima carga.
      }
      await this.refreshSummary()
      return
    }
    const profile = await cloud.api.ensureProfile()
    const claimed = await this.claimGuest(cloud)
    try {
      this.storage?.setItem(ACCOUNT_SESSION_KEY, session.userId)
      if (profile.nickname) this.storage?.setItem(ACCOUNT_NICKNAME_KEY, profile.nickname)
    } catch {
      // Sin almacenamiento no se podrá avisar si la sesión se pierde; nada más.
    }
    const accountStore = new LocalStorageStore(this.storage, undefined, accountStorageKey(session.userId))
    // Primero lo pendiente de enviar; luego se sube el historial del navegador (RF-97) y se baja el de la cuenta.
    await this.sync.flush()
    const finished = this.localStore.listDays().filter((day) => day.status !== 'inProgress')
    if (finished.length > 0) await cloud.api.importDays(finished)
    let remoteDays = await cloud.api.myDays()
    // Lo terminado con la sesión abierta sin conexión (DEC-124) solo está en la caché de la cuenta: se sube como el historial del navegador
    // (RF-97, sin contar para los rankings) antes de sustituir la caché por lo de la cuenta.
    const known = new Set(remoteDays.map((day) => day.date))
    const playedOffline = accountStore.listDays().filter((day) => day.status !== 'inProgress' && !known.has(day.date))
    if (playedOffline.length > 0) {
      await cloud.api.importDays(playedOffline)
      remoteDays = await cloud.api.myDays()
    }
    this.accountStore = accountStore
    this.accountStore.replaceDays(remoteDays)
    this.set({ status: 'signedIn', userId: session.userId, nickname: claimed?.nickname ?? profile.nickname, summary: null })
    // Una consulta aparte: no retrasa la sesión, el resumen ni la ruta crítica del daily.
    void this.loadBetaModes(session.userId)
    this.prefetchProgress()
    await this.refreshSummary()
  }

  /**
   * Con red y sesión de Google, baja en segundo plano las campañas y la Torre de la cuenta (DEC-124): así el dispositivo tiene siempre la
   * última partida para jugar sin conexión, aunque se jugara en otro, sin acordarse de abrirlas antes. En reposo, fuera de la carga inicial.
   */
  private prefetchProgress(): void {
    if (typeof window === 'undefined') return
    const run = () => {
      if (this.state.status !== 'signedIn' || this.offlineSession) return
      for (const store of [this.campaign, this.tower]) if (store.getState().status === 'closed') void store.load().catch(() => undefined)
    }
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 5000 })
    else window.setTimeout(run, 2000)
  }

  private async loadBetaModes(userId: string): Promise<void> {
    const request = ++this.betaRequest
    let betaModes: string[] = []
    try {
      betaModes = await this.cloud!.api.getBetaModes()
    } catch {
      // Sin red, tabla o permiso: beta cerrada, sin conservar accesos del navegador.
    }
    if (request === this.betaRequest && this.state.status === 'signedIn' && this.state.userId === userId) {
      this.set({ ...this.state, betaModes })
    }
  }

  /** Canjea el código guardado antes de ir a Google (una sola vez: se borra aunque falle). */
  private async claimGuest(cloud: Cloud): Promise<{ days: number; nickname: string | null } | null> {
    let code: string | null = null
    try {
      code = this.storage?.getItem(GUEST_CLAIM_KEY) ?? null
      this.storage?.removeItem(GUEST_CLAIM_KEY)
    } catch {
      return null
    }
    if (!code) return null
    try {
      return await cloud.api.claimGuest(code)
    } catch {
      return null
    }
  }

  /** Vuelve a bajar el historial de la cuenta y los puntos (al volver a la pestaña: otro dispositivo pudo jugar). */
  async refresh(): Promise<void> {
    if (this.state.status === 'guest') {
      await this.sync?.flush()
      return this.refreshSummary()
    }
    if (this.state.status !== 'signedIn' || !this.cloud || !this.accountStore) return
    try {
      await this.sync?.flush()
      this.accountStore.replaceDays(await this.cloud.api.myDays())
      if (this.state.status === 'signedIn') this.set({ ...this.state })
      await this.refreshSummary()
    } catch {
      // Sin red: se queda lo que había.
    }
  }

  /** Vuelve a bajar nickname, puntos y solicitudes pendientes. */
  async refreshSummary(): Promise<void> {
    if (!isPlayer(this.state) || !this.cloud) return
    try {
      const summary = await this.cloud.api.mySummary()
      if (isPlayer(this.state)) this.set({ ...this.state, nickname: summary.nickname ?? this.state.nickname, summary })
    } catch {
      // Los puntos se verán en la próxima carga.
    }
  }

  private started(result: StartResult, entry: NewOfficial): void {
    if (result.created || result.day.battle?.seed === entry.battle.seed) return
    if (this.state.status === 'signedIn' && this.accountStore) {
      this.accountStore.replaceDays([result.day])
      for (const listener of this.conflictListeners) listener(entry.date)
    }
  }

  /**
   * Abre la sesión de Google con la credencial del botón, sin recargar. Sin cuenta, antes envía lo pendiente y pide el código para pasar a
   * la cuenta lo jugado en este navegador (`GUEST_CLAIM_KEY`); si falla, se inicia sesión igual y eso se queda en la sesión anónima.
   */
  async signIn(credential: GoogleCredential): Promise<void> {
    if (!this.cloud) throw new CloudError('disabled', true)
    if (this.state.status === 'guest') {
      try {
        await this.sync?.flush()
        this.storage?.setItem(GUEST_CLAIM_KEY, await this.cloud.api.createGuestClaim())
      } catch {
        // Sin código: se entra en la cuenta sin traspaso.
      }
    }
    let session: Session
    this.betaRequest += 1
    if (this.state.status === 'signedIn') this.set({ ...this.state, betaModes: [] })
    this.campaignSuspended = true
    this.setProgressAccount(null)
    try {
      session = await this.cloud.auth.signInWithGoogle(credential)
    } catch (error) {
      this.campaignSuspended = false
      this.setProgressAccount(this.state)
      try {
        this.storage?.removeItem(GUEST_CLAIM_KEY)
      } catch {
        // Sin almacenamiento no había código.
      }
      throw error
    }
    this.accountStore = null
    this.sync = null
    this.set({ status: 'connecting' })
    this.campaignSuspended = false
    try {
      await this.open(session)
    } catch {
      // La sesión de Google ya está guardada: la próxima carga la abre.
      this.set({ status: 'offline' })
    }
  }

  /** RF-96: vuelve al modo local (con una sesión anónima nueva); lo guardado en el navegador no se borra. */
  async signOut(): Promise<void> {
    if (!this.cloud) return
    this.betaRequest += 1
    if (this.state.status === 'signedIn') this.set({ ...this.state, betaModes: [] })
    this.campaignSuspended = true
    this.setProgressAccount(null)
    try {
      this.storage?.removeItem(ACCOUNT_SESSION_KEY)
      this.storage?.removeItem(ACCOUNT_NICKNAME_KEY)
    } catch {
      // Sin almacenamiento no hay marca que quitar.
    }
    await this.cloud.auth.signOut()
    this.accountStore = null
    this.sync = null
    this.set({ status: 'connecting' })
    this.campaignSuspended = false
    try {
      await this.open(await this.cloud.auth.signInAnonymously())
    } catch {
      this.set({ status: 'offline' })
    }
  }

  async setNickname(nickname: string): Promise<void> {
    if (!isPlayer(this.state) || !this.cloud) return
    const saved = await this.cloud.api.setNickname(nickname)
    if (isPlayer(this.state)) this.set({ ...this.state, nickname: saved, summary: this.state.summary ? { ...this.state.summary, nickname: saved, nicknameChosen: true } : null })
  }

  // Réplica del oficial (RF-100, RF-101). Sin sesión (desactivado o sin red al abrir) no se envía nada y el oficial no cuenta.

  officialStarted(entry: NewOfficial, sizes: { player: number; rival: number }): void {
    void this.sync?.enqueue({ kind: 'start', entry, sizes })
  }

  turnSettled(date: string, decisions: Decision[], state: TurnState): void {
    // El estado inicial (antes de la primera decisión) ya está en el servidor desde el empezar.
    if (decisions.length === 0) return
    void this.sync?.enqueue({ kind: 'turn', date, decisions: [...decisions], state })
  }

  officialFinished(date: string, ended: EngineEnd, decisions: Decision[]): void {
    void this.sync?.enqueue({ kind: 'finish', date, ended, decisions: [...decisions] }).then(() => this.refreshSummary())
  }

  /**
   * F5, RF-135: enlace de la repetición de ese día. Antes envía lo pendiente (la repetición puede estar aún en la cola).
   */
  async shareReplay(date: string): Promise<string> {
    const api = this.api
    if (!api) throw new CloudError('offline', false)
    await this.sync?.flush()
    if ((this.sync?.pending ?? 0) > 0) throw new CloudError('offline', false)
    return api.shareReplay(date)
  }

  /** F5: la repetición del oficial terminado (comprimida); se envía tras su final. */
  replayRecorded(date: string, data: string): void {
    void this.sync?.enqueue({ kind: 'replay', date, data })
  }

  officialVoided(date: string, reason: VoidReason): void {
    void this.sync?.enqueue({ kind: 'void', date, reason })
  }

  /** DEC-129: el oficial en curso se vuelve a empezar. Va en la cola detrás de su `start`, así que llega aunque este aún no se haya enviado. */
  officialRestarted(date: string): void {
    void this.sync?.enqueue({ kind: 'restart', date })
  }

  /** Reintenta lo pendiente (al volver la conexión). */
  retry(): void {
    void this.sync?.flush()
  }
}
