/**
 * ¿Es esta la versión publicada de la web? (Jose, 25/12/2026). Una copia antigua guardada en el dispositivo calcula el reto con sus reglas
 * (el 25/12, una de antes del 16/12 sacó a Teniente Surge en vez de a Maíz) y DEC-129 solo lo evita si el navegador ya ha visto la
 * actualización. Antes de empezar un combate se pide `version.json` a la red, sin caché: si es de otra versión, no se empieza y se
 * recarga. Sin red, con error o si tarda más de `timeoutMs`, se empieza como siempre (se puede jugar sin conexión).
 */
/** `newer` lleva el identificador publicado: se recarga una sola vez por cada uno (`shouldReloadFor`). */
export type PublishedVersion = { kind: 'same' } | { kind: 'newer'; build: string } | { kind: 'unknown' }

export const PUBLISHED_VERSION_TIMEOUT_MS = 3000

export async function checkPublishedVersion(
  buildId: string,
  fetcher: typeof fetch = fetch,
  timeoutMs = PUBLISHED_VERSION_TIMEOUT_MS,
): Promise<PublishedVersion> {
  const unknown = { kind: 'unknown' } as const
  if (!buildId) return unknown
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetcher(`version.json?t=${Date.now()}`, { cache: 'no-store', signal: controller.signal })
    if (!response.ok) return unknown
    const body: unknown = await response.json()
    const build = typeof body === 'object' && body !== null ? (body as { build?: unknown }).build : undefined
    if (typeof build !== 'string' || build === '') return unknown
    return build === buildId ? { kind: 'same' } : { kind: 'newer', build }
  } catch {
    return unknown
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Lo que usa la app. Fuera de un build (dev y tests) no hay `version.json` y no se comprueba: `start` devuelve `null` y se empieza al momento.
 * En un objeto para que los tests puedan sustituirlo.
 */
export const publishedVersion = {
  start: (): Promise<PublishedVersion> | null =>
    import.meta.env.DEV || import.meta.env.MODE === 'test' || typeof fetch !== 'function' ? null : checkPublishedVersion(__BUILD_ID__),
}

const RELOADED_KEY = 'daily-pwt:reloaded-for'

/**
 * Una sola recarga por versión publicada: mientras se despliega, la página y `version.json` pueden tardar un poco en coincidir, y sin esto
 * cada clic recargaría otra vez. Si tras recargar sigue sin coincidir, se empieza como siempre.
 */
export function shouldReloadFor(build: string, storage: Pick<Storage, 'getItem' | 'setItem'> | null = sessionStorageOrNull()): boolean {
  try {
    if (storage?.getItem(RELOADED_KEY) === build) return false
    storage?.setItem(RELOADED_KEY, build)
  } catch {
    // Sin almacenamiento, se recarga (como mucho, una vez por clic).
  }
  return true
}

function sessionStorageOrNull(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}
