/**
 * Versión nueva de la web (DEC-129). El service worker actualiza sin recargar (DEC-123): la primera vez que se abre la web tras un despliegue
 * corre el código anterior, y si el despliegue cambia las reglas del reto, Hoy enseña un equipo que no es el de hoy. Aquí se sabe si hay una
 * versión nueva descargándose (`pending`) o ya al mando (`ready`) para recargar en Hoy antes de empezar, nunca a mitad de un combate.
 *
 * Solo cuenta si la página ya estaba controlada al abrirse: la primera instalación también toma el control y no trae código distinto.
 */
export type UpdateStatus = 'none' | 'pending' | 'ready'

let status: UpdateStatus = 'none'
const listeners = new Set<(status: UpdateStatus) => void>()

function set(next: UpdateStatus): void {
  if (status === next || status === 'ready') return
  status = next
  for (const listener of listeners) listener(status)
}

export function updateStatus(): UpdateStatus {
  return status
}

/** Avisa de cada cambio de estado; devuelve la baja. */
export function onUpdateStatus(listener: (status: UpdateStatus) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function watchWorker(worker: ServiceWorker): void {
  set('pending')
  // Si la instalación falla, el código actual sigue siendo el bueno.
  worker.addEventListener('statechange', () => {
    if (worker.state === 'redundant') set('none')
  })
}

/** Lo llama `registerOffline` al arrancar, antes de registrar: la versión nueva puede tomar el control en cualquier momento. */
export function watchController(container: ServiceWorkerContainer): void {
  if (!container.controller) return
  container.addEventListener('controllerchange', () => set('ready'))
}

/** Lo llama `registerOffline` con el registro del service worker y si la página ya estaba controlada al abrirse. */
export function watchUpdates(registration: ServiceWorkerRegistration, wasControlled: boolean): void {
  if (!wasControlled) return
  const incoming = registration.installing ?? registration.waiting
  if (incoming) watchWorker(incoming)
  registration.addEventListener('updatefound', () => {
    if (registration.installing) watchWorker(registration.installing)
  })
}

/** Recarga para que entre la versión nueva. En un objeto para que los tests puedan sustituirla. */
export const updateReload = { reload: () => window.location.reload() }

export function reloadForUpdate(): void {
  updateReload.reload()
}

/** Solo para los tests. */
export function resetUpdateStatusForTests(): void {
  status = 'none'
  listeners.clear()
}
