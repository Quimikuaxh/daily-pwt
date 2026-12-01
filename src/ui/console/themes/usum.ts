/** USUM conserva los anchos distintos de las pantallas de 3DS (DEC-116). */
import type { ConsoleTheme } from '../theme'

export const usumTheme: ConsoleTheme = {
  id: 'usum',
  name: 'Ultrasol / Ultraluna',
  screen: { w: 400, h: 240 },
  screens: 2,
  screenSizes: [{ w: 400, h: 240 }, { w: 320, h: 240 }],
  font: { kind: 'atlas' },
  frame: null,
  colors: { ventana: ['#ffffff', null] },
  asset: name => `${import.meta.env.BASE_URL}ui/usum/${name}.png`,
}
