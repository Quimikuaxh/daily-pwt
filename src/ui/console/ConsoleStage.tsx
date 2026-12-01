/**
 * Lienzo de consola de un tema (DEC-95): las pantallas del juego apiladas en píxeles lógicos y escaladas con la regla del reto diario
 * (`consoleScale`: entera desde x2, fraccionaria por debajo). Da el tema a GameText y GameWindow por contexto. Lo de dentro se coloca en
 * píxeles del juego con `position: absolute` (console.css).
 */
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { consoleScale } from '../battle/useStageScale'
import type { ConsoleTheme } from './theme'
import './console.css'

const ThemeContext = createContext(null as ConsoleTheme | null)

/**
 * Contenedor que da el ancho disponible: el primer antepasado con caja. Un envoltorio con `display: contents` (RevealWhenLoaded de la
 * campaña) mide 0 de ancho y dejaba la consola a x1 en escritorio.
 */
function layoutParent(element: HTMLElement | null): HTMLElement | null {
  let parent = element?.parentElement ?? null
  while (parent && getComputedStyle(parent).display === 'contents') parent = parent.parentElement
  return parent
}

export function useConsoleTheme(): ConsoleTheme {
  const theme = useContext(ThemeContext)
  if (!theme) throw new Error('useConsoleTheme fuera de ConsoleStage')
  return theme
}

type ConsoleStageProps = {
  theme: ConsoleTheme
  /** Una pantalla por elemento, de arriba abajo (tantas como `theme.screens`). */
  screens: readonly ReactNode[]
  /** Alto que no puede usar el lienzo (cabecera, barra del portal…), en píxeles de la ventana. */
  reservedHeight?: number
  /** Escala fija (capturas y tests); si no, la que quepa en el contenedor y la ventana. */
  scale?: number
  /**
   * Pantallas cuyo contenido se coloca solo (un componente del diario, como la pantalla de datos): no reciben la regla de colocar todo en
   * absoluto de `.console-screen`, solo su tamaño y el recorte.
   */
  freeScreens?: readonly number[]
  /** Un solo contenido libre que ocupa el lienzo entero (todas las pantallas), como la pantalla de datos del diario completa. */
  whole?: ReactNode
}

export function ConsoleStage({ theme, screens, reservedHeight = 0, scale: fixedScale, freeScreens = [], whole }: ConsoleStageProps) {
  const ref = useRef(null as HTMLDivElement | null)
  const [fitted, setFitted] = useState(2)
  const { w, h } = theme.screen
  const totalHeight = theme.screenSizes?.reduce((sum, size) => sum + size.h, 0) ?? h * theme.screens

  useEffect(() => {
    if (fixedScale) return
    const update = () => {
      const width = layoutParent(ref.current)?.clientWidth ?? window.innerWidth
      // La pantalla superior de 3DS mide 400 px: en móvil debe poder bajar de x1.
      setFitted(consoleScale(width, window.innerHeight - reservedHeight, w, totalHeight, theme.screenSizes ? 0.01 : 1))
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [fixedScale, reservedHeight, w, totalHeight, theme.screenSizes])

  const scale = fixedScale ?? fitted
  const style = {
    '--screen-w': `${w}px`,
    '--screen-h': `${h}px`,
    '--screens': theme.screens,
    '--console-height': `${totalHeight}px`,
    '--k': scale,
    // URL absoluta: con `base: './'`, una relativa en una variable CSS se resuelve contra la hoja de estilos (assets/) y el marco no carga.
    ...(theme.frame && { '--frame': `url("${new URL(theme.frame.image, document.baseURI).href}")`, '--frame-px': `${theme.frame.tile}px`, '--frame-slice': theme.frame.slice }),
  } as CSSProperties

  return (
    <ThemeContext.Provider value={theme}>
      <div ref={ref} className="console-stage" data-theme={theme.id} data-scale={scale} style={style}>
        <div className="console-canvas">
          {whole !== undefined ? <section className="console-screen-free" style={{ height: totalHeight }}>{whole}</section> : screens.map((content, i) => (
            <section key={i} className={freeScreens.includes(i) ? 'console-screen-free' : 'console-screen'} style={theme.screenSizes ? { width: theme.screenSizes[i]?.w, height: theme.screenSizes[i]?.h, marginInline: 'auto' } : undefined}>
              {content}
            </section>
          ))}
        </div>
      </div>
    </ThemeContext.Provider>
  )
}
