import { useSyncExternalStore } from 'react'

/** Si el navegador cree que hay red (`navigator.onLine` y sus eventos). Sin red, la cabecera enseña «Sin conexión». */
const subscribe = (listener: () => void) => {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}
const getSnapshot = () => (typeof navigator === 'undefined' ? true : navigator.onLine)

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true)
}
