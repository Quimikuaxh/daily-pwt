import { createContext, useContext } from 'react'
import './overlayTheme.css'

/** El contexto atraviesa los portales; cada superficie publica su tema sin modificar body. */
export const OverlayTheme = createContext<'arbol' | undefined>(undefined)
export function useOverlayTheme() { return useContext(OverlayTheme) }
