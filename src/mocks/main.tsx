/**
 * Maquetas de la Liga de la campaña (solo desarrollo: `maquetas.html?v=…`, fuera del build). Opciones para elegir la evolución de los
 * Pokémon con varias formas finales y pantallas de objetos (dar desde el PC y canje de Puntos Batalla), para que Jose elija antes de
 * implementarlas. Textos de ejemplo escritos aquí a propósito: no es interfaz de la app.
 */
import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'
import { ConsoleStage } from '../ui/console/ConsoleStage'
import { GameText } from '../ui/console/GameText'
import { GameWindow } from '../ui/console/GameWindow'
import { emeraldSprite, emeraldTheme } from '../ui/console/themes/emerald'
import { PartySlot } from '../ui/campaign/PartySlot'
import { slotBox } from '../ui/campaign/partySlotModel'
import { hallOfFameSpots } from '../ui/campaign/resultModel'
import { ShareScreen } from '../ui/campaign/ShareScreen'
import { MovesScreen } from '../ui/campaign/MovesScreen'
import { Modal } from '../ui/common/Modal'
import { RouteScreen } from '../ui/campaign/RouteScreen'
import { routePlaces } from '../ui/campaign/hoennRoute'
import catalog from '../../data/nuzlocke/hoenn-emerald.json'
import unovaCatalog from '../../data/nuzlocke/unova-n2b2.json'
import namesEs from '../generated/names-es.json'
import { UnovaRouteScreen } from '../ui/campaign-unova/UnovaRouteScreen'
import { UNOVA_PLACES } from '../ui/campaign-unova/unovaRoute'
import { UnovaCampaignCard, UnovaTeamPanel } from '../ui/campaign-unova/UnovaSide'
import { UnovaEvolutionScene } from '../ui/campaign-unova/UnovaEvolutionScene'
import { UnovaLeagueScreen } from '../ui/campaign-unova/UnovaLeagueScreen'
import { UnovaResultScreen } from '../ui/campaign-unova/UnovaResultScreen'
import { UnovaShareScreen } from '../ui/campaign-unova/UnovaShareScreen'
import { loadGameData } from '../data/gameData'
import { BattlePanelsMock, SidePanelsMock, StatusMock } from './sidePanels'
import { TowerVictoryMock } from './towerVictory'
import { ArbolBattleMock, ArbolDesktopBattleMock, ArbolMainMenuMock, ArbolResultMock, ArbolStatusMock, ArbolIntroAnimatedMock, ArbolIntroMock, ArbolSwitchMock, ArbolTodayMock } from './arbol'
import '../index.css'
import '../ui/campaign/campaign.css'

const team = [
  { species: 'gloom', name: 'GLOOM', level: 40, hp: 120, maxHp: 120 },
  { species: 'kirlia', name: 'KIRLIA', level: 40, hp: 110, maxHp: 110 },
  { species: 'grovyle', name: 'GROVYLE', level: 40, hp: 115, maxHp: 115 },
  { species: 'wingull', name: 'WINGULL', level: 40, hp: 98, maxHp: 98 },
]

function Party({ active = 0, message = 'Elige un POKéMON.', descriptions = {} as Record<number, string> }) {
  return (
    <>
      <img src={emeraldTheme.asset('equipo-fondo')} alt="" style={{ left: 0, top: 0 }} />
      {Array.from({ length: 6 }, (_, i) => {
        const r = slotBox(i)
        return (
          <div key={i} style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>
            <PartySlot i={i} mon={team[i] ?? null} state={i === active ? 'activa' : 'normal'} bounce={i === active} description={descriptions[i]} />
          </div>
        )
      })}
      <GameWindow x={1} y={17} width={21} height={2}><GameText text={message} y={1} width={168} fit /></GameWindow>
    </>
  )
}

/** Lista con cursor ▶ en la fila `cursor`, como el menú del juego. */
function Menu({ x, y, width, items, cursor = 0 }: { x: number; y: number; width: number; items: string[]; cursor?: number }) {
  return (
    <GameWindow x={x} y={y} width={width} height={items.length * 2}>
      {items.map((item, i) => (
        <span key={item}>
          {i === cursor && <GameText text={'▶'} y={1 + i * 16} />}
          <GameText text={item} x={8} y={1 + i * 16} />
        </span>
      ))}
    </GameWindow>
  )
}

/** A · Escena de evolución (evolution_scene.c): fondo negro, el Pokémon y la caja de mensajes; ventana con las formas. */
function EvoScene() {
  return [
    <div key="t">
      <div style={{ inset: 0, background: '#000' }} />
      <img className="mon-front" src={emeraldSprite('front', 'gloom')} alt="" style={{ left: 88, top: 24 }} />
      <img src={emeraldTheme.asset('combate-caja-mensaje')} alt="" style={{ left: 0, top: 112 }} />
      <GameText text="¿En qué debería evolucionar" x={16} y={121} color="combate-mensaje" />
      <GameText text="GLOOM?" x={16} y={137} color="combate-mensaje" />
      <Menu x={18} y={7} width={10} items={['VILEPLUME', 'BELLOSSOM']} />
    </div>,
    <div key="b"><Party message="GLOOM tiene dos evoluciones." /></div>,
  ]
}

/** B · Datos del Pokémon, como en el Draft: una Poké Ball por forma y su ficha abajo. */
function EvoData() {
  return [
    <div key="t">
      <img src={emeraldTheme.asset('fabrica-fondo')} alt="" style={{ left: 0, top: 0 }} />
      <GameText text="EVOLUCIÓN DE GLOOM" x={2} y={17} width={140} color="fabrica" />
      <GameText text="VILEPLUME" x={152} y={17} width={86} align="right" color="especie" />
      {[0, 1].map((i) => <span key={i} className="draft-ball-sprite" style={{ left: 48 + 48 * i - 16, top: 48, width: 32, height: 32, backgroundImage: `url("${emeraldTheme.asset(i === 0 ? 'fabrica-ball-activa' : 'fabrica-ball-gris')}")` }} />)}
      <img src={emeraldTheme.asset('fabrica-flecha')} alt="" style={{ left: 40, top: 80 }} />
      <GameText text="Elige la evolución." x={2} y={125} width={156} color="fabrica" />
      <img className="draft-highlight-on" src={emeraldTheme.asset('fabrica-resalte-izda')} alt="" style={{ left: 176, top: 112 }} />
      <img src={emeraldTheme.asset('fabrica-resalte-dcha')} alt="" style={{ left: 208, top: 112 }} />
      <GameText text="DATOS" x={183} y={113} color="fabrica-menu" />
      <GameText text="ELEGIR" x={183} y={129} color="fabrica-menu" />
      <GameText text="OTROS" x={183} y={145} color="fabrica-menu" />
    </div>,
    <div key="b">
      <img src={emeraldTheme.asset('datos-info')} alt="" style={{ left: 0, top: 0 }} />
      <GameText text="INFO POKéMON" x={2} y={1} width={88} color="datos-rotulo" />
      <GameText text="{NO}045" x={8} y={17} color="datos-rotulo" />
      <img className="mon-front" src={emeraldSprite('front', 'vileplume')} alt="" style={{ left: 8, top: 32 }} />
      <GameText text="VILEPLUME" x={8} y={97} color="datos-rotulo" />
      <GameText text="/VILEPLUME" x={8} y={113} width={72} color="datos-rotulo" />
      <GameText text="{LV}40" x={32} y={129} color="datos-rotulo" />
      <GameText text="PERFIL" x={98} y={20} face="small" color="tira" />
      <GameText text="HABILIDAD" x={98} y={60} face="small" color="tira" />
      <GameText text="NOTAS" x={98} y={100} face="small" color="tira" />
      <GameText text="EVOLUCIÓN DE GLOOM" x={88} y={33} width={144} color="datos-rotulo" />
      <GameText text="TIPO/" x={88} y={49} color="datos" />
      <img src={emeraldTheme.asset('tipo-grass')} alt="" style={{ left: 120, top: 48 }} />
      <img src={emeraldTheme.asset('tipo-poison')} alt="" style={{ left: 160, top: 48 }} />
      <GameText text="CLOROFILA" x={88} y={73} width={144} color="datos-rotulo" />
      <GameText text="Evoluciona con la PIEDRA" x={88} y={113} width={144} color="datos" />
      <GameText text="HOJA (la tienes)." x={88} y={129} width={144} color="datos" />
    </div>,
  ]
}

/** C · Sin pantalla nueva: EVOLUCIONAR en el menú del PC y una ventana con las formas. */
function EvoPc() {
  return [
    <div key="t">
      <img src={emeraldTheme.asset('pc-fondo')} alt="" style={{ left: 0, top: 0 }} />
      <GameText text="CAJA 1" x={80} y={20} width={160} align="center" color="pc-caja" />
      <img className="mon-front" src={emeraldSprite('front', 'gloom')} alt="" style={{ left: 8, top: 16 }} />
      <GameText text="GLOOM" x={6} y={88} color="pc-datos" />
      <GameText text="/GLOOM" x={6} y={103} face="short" color="pc-datos" />
      <GameText text=" {LV_2}40" x={10} y={117} face="short" color="pc-nivel" />
      <Menu x={16} y={7} width={13} items={['MOVER', 'MOVIMIENTOS', 'EVOLUCIONAR', 'CANCELAR']} cursor={2} />
      <Menu x={1} y={14} width={10} items={['VILEPLUME', 'BELLOSSOM']} />
    </div>,
    <div key="b"><Party message="¿En qué evolucionará GLOOM?" /></div>,
  ]
}

const icon = (id: string) => emeraldTheme.asset(`objeto-${id}`)

/** Objetos desde el PC: OBJETO en el menú del PC; lista de la Mochila con cantidades, icono y descripción, y DAR/QUITAR. */
function ItemsPc() {
  const items: [string, string, string][] = [['RESTOS', 'leftovers', '×1'], ['BAYA ZIDRA', 'sitrusberry', ''], ['CINTA FOCUS', 'focusband', '×1'], ['GARRA RÁPIDA', 'quickclaw', '×1'], ['IMÁN', 'magnet', '×1'], ['SALIR', '', '']]
  return [
    <div key="t">
      <div style={{ inset: 0, background: '#000' }} />
      <GameWindow x={1} y={1} width={16} height={12}>
        <img src={icon('leftovers')} alt="" style={{ left: 0, top: 4 }} />
        <GameText text="RESTOS" x={30} y={9} />
        <GameText text="Lo lleva: nadie." x={0} y={33} />
        <GameText text="Restaura PS poco a poco" x={0} y={65} face="narrow" />
        <GameText text="en cada turno." x={0} y={81} face="narrow" />
      </GameWindow>
      <GameWindow x={19} y={1} width={10} height={12}>
        {items.map(([name, , count], i) => (
          <span key={name}>
            {i === 0 && <GameText text={'▶'} y={1} />}
            <GameText text={name} x={8} y={1 + i * 16} width={56} fit />
            <GameText text={count} x={64} y={1 + i * 16} width={16} align="right" />
          </span>
        ))}
      </GameWindow>
      <GameWindow x={4} y={15} width={22} height={4}>
        <GameText text="¿Qué objeto debería llevar" y={1} />
        <GameText text="GROVYLE?" y={17} />
      </GameWindow>
    </div>,
    <div key="b"><Party active={2} message="GROVYLE: sin objeto." /></div>,
  ]
}

/** Canje de Puntos Batalla (mostrador del Frente Batalla, field_specials.c): PB arriba, lista con precios, icono y descripción. */
function Exchange() {
  const items: [string, string][] = [['RESTOS', '48 PB'], ['HIERBA BLANCA', '48 PB'], ['GARRA RÁPIDA', '48 PB'], ['HIERBA MENTAL', '48 PB'], ['POLVO BRILLO', '64 PB'], ['CINTA ELEGIDA', '64 PB'], ['SALIR', '']]
  return [
    <div key="t">
      <img src={emeraldTheme.asset('fabrica-fondo')} alt="" style={{ left: 0, top: 0, filter: 'brightness(.55)' }} />
      <GameWindow x={1} y={1} width={8} height={2}><GameText text="PB" y={1} /><GameText text="56" x={24} y={1} width={40} align="right" /></GameWindow>
      <GameWindow x={13} y={1} width={16} height={13}>
        {items.map(([name, price], i) => (
          <span key={name}>
            {i === 5 && <GameText text={'▶'} y={1 + i * 16} />}
            <GameText text={name} x={8} y={1 + i * 16} width={80} fit />
            <GameText text={price} x={88} y={1 + i * 16} width={40} align="right" />
          </span>
        ))}
      </GameWindow>
      <GameWindow x={1} y={5} width={3} height={3}><img src={icon('choiceband')} alt="" style={{ left: 0, top: 0 }} /></GameWindow>
      <GameWindow x={1} y={16} width={28} height={3}>
        <GameText text="Aumenta el ATAQUE, pero solo deja" y={1} />
        <GameText text="usar un movimiento." y={17} />
      </GameWindow>
    </div>,
    <div key="b"><Party active={-1} message="Canje: 56 PB. Precios 48 y 64." /></div>,
  ]
}

/** Mochila de Esmeralda (item_menu.c): bolsillo OBJETOS, lista a la derecha (14,2), icono en (24,88) y descripción (0,13). */
function Bag() {
  const items: [string, string][] = [['RESTOS', '×1'], ['CINTA FOCUS', '×1'], ['GARRA RÁPIDA', '×1'], ['IMÁN', '×1'], ['CARBÓN', '×1'], ['ROCA DEL REY', '×1'], ['CERRAR MOCHILA', '']]
  return [
    <div key="t">
      <img src={emeraldTheme.asset('mochila-fondo-brendan')} alt="" style={{ left: 0, top: 0 }} />
      <div style={{ left: 36, top: 34, width: 64, height: 64, overflow: 'hidden' }}>
        <img src={emeraldTheme.asset('mochila-brendan')} alt="" style={{ left: 0, top: -64 }} />
      </div>
      <GameText text="OBJETOS" x={32} y={9} width={64} align="center" color="mochila-bolsillo" />
      {items.map(([name, count], i) => (
        <span key={name}>
          {i === 0 && <GameText text={'\u25b6'} x={112} y={17 + i * 16} color="ventana" />}
          <GameText text={name} x={120} y={17 + i * 16} width={88} fit color="ventana" />
          <GameText text={count} x={208} y={17 + i * 16} width={24} align="right" face="narrow" color="ventana" />
        </span>
      ))}
      <img src={icon('leftovers')} alt="" style={{ left: 12, top: 76 }} />
      <GameText text="Restaura PS poco a" x={4} y={105} color="ventana" />
      <GameText text="poco en cada turno." x={4} y={121} color="ventana" />
    </div>,
    <div key="b"><Party active={2} message="¿Qué objeto llevará GROVYLE?" /></div>,
  ]
}


/** Pantalla final para compartir (12/11/2026): los seis que ganaron la Liga y el resumen; la imagen que se exporta son las dos pantallas. */
const champions = [
  { species: 'sceptile', name: 'SCEPTILE', level: 52, hp: 150, maxHp: 150 },
  { species: 'gardevoir', name: 'GARDEVOIR', level: 51, hp: 140, maxHp: 140 },
  { species: 'swampert', name: 'SWAMPERT', level: 51, hp: 170, maxHp: 170 },
  { species: 'manectric', name: 'MANECTRIC', level: 50, hp: 128, maxHp: 128 },
  { species: 'altaria', name: 'ALTARIA', level: 50, hp: 135, maxHp: 135 },
  { species: 'aggron', name: 'AGGRON', level: 50, hp: 132, maxHp: 132 },
]

function Hall({ text }: { text: string }) {
  return (
    <>
      <img src={emeraldTheme.asset('resultado-salon')} alt="" style={{ left: 0, top: 0 }} />
      {[...champions].reverse().map((member, k) => {
        const i = champions.length - 1 - k
        const [x, y] = hallOfFameSpots(6)[i]
        return <img key={member.species} className="mon-front" src={emeraldSprite('front', member.species)} alt="" style={{ left: x - 32, top: y - 32 }} />
      })}
      <GameText text={text} x={16} y={121} width={208} align="center" color="salon" />
    </>
  )
}

/** A · Salón de la Fama arriba y Ficha de Entrenador abajo, con BAJAS en lugar de DINERO y las ocho medallas. */
function ShareA() {
  const stats: [string, string, number][] = [['POKéDEX', '41', 65], ['BAJAS', '3', 81], ['TIEMPO', '4:12', 97]]
  return [
    <div key="t"><Hall text="¡BRUNO, CAMPEÓN DE HOENN!" /></div>,
    <div key="b">
      <img src={emeraldTheme.asset('resultado-tarjeta')} alt="" style={{ left: 0, top: 0 }} />
      <GameText text="NOMBRE: BRUNO" x={24} y={41} />
      <GameText text="Nº ID 40213" x={128} y={17} width={96} align="center" />
      {stats.map(([label, value, y]) => (
        <span key={label}>
          <GameText text={label} x={24} y={y} />
          <GameText text={value} x={24} y={y} width={112} align="right" />
        </span>
      ))}
      <img src={emeraldTheme.asset('entrenador-brendan')} alt="" style={{ left: 153, top: 40 }} />
      {Array.from({ length: 8 }, (_, i) => <img key={i} src={emeraldTheme.asset(`medalla-${i + 1}`)} alt="" style={{ left: 32 + 24 * i, top: 120 }} />)}
    </div>,
  ]
}

/** B · Salón de la Fama con el resumen en una línea y, abajo, los seis en la pantalla de equipo con nombre y nivel. */
function ShareB() {
  return [
    <div key="t"><Hall text="BRUNO · 4:12 · 3 BAJAS · 12/11/2026" /></div>,
    <div key="b">
      <img src={emeraldTheme.asset('equipo-fondo')} alt="" style={{ left: 0, top: 0 }} />
      {champions.map((member, i) => {
        const r = slotBox(i)
        return <div key={i} style={{ left: r.x, top: r.y, width: r.w, height: r.h }}><PartySlot i={i} mon={member} state={i === 0 ? 'activa' : 'normal'} /></div>
      })}
      <GameWindow x={1} y={17} width={28} height={2}><GameText text="Campeón de Hoenn: Nuzlocke completada." y={1} width={224} fit /></GameWindow>
    </div>,
  ]
}


/** Maquetas de «Modos de juego» más vistosa (Jose, 12/11/2026): A, lista con miniatura; B, dos tarjetas con imagen grande. */
const pixel = { imageRendering: 'pixelated' as const }
function DailyArt({ w, h }: { w: number; h: number }) {
  return (
    <span style={{ position: 'relative', display: 'block', width: w, height: h, overflow: 'hidden', borderRadius: 6, flex: 'none' }}>
      <img src="ui/battle/pwt-stage.png" alt="" style={{ ...pixel, position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <img src="sprites/trainers/misty-vs.png" alt="" style={{ ...pixel, position: 'absolute', left: '12%', bottom: 0, height: '90%' }} />
      <img src="ui/battle/vs-logo.png" alt="" style={{ ...pixel, position: 'absolute', right: '8%', top: '18%', width: '42%' }} />
    </span>
  )
}
function LockeArt({ w, h }: { w: number; h: number }) {
  return (
    <span style={{ position: 'relative', display: 'block', width: w, height: h, overflow: 'hidden', borderRadius: 6, flex: 'none' }}>
      <img src="ui/emerald/mapa-hoenn.png" alt="" style={{ ...pixel, position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <img src="ui/emerald/entrenador-brendan.png" alt="" style={{ ...pixel, position: 'absolute', left: '50%', bottom: 0, height: '95%', transform: 'translateX(-50%)' }} />
      <img src="ui/emerald/medalla-1.png" alt="" style={{ ...pixel, position: 'absolute', right: 6, top: 6, width: 22 }} />
    </span>
  )
}
function ModesA() {
  const row = (art: ReactNode, title: string, hint: string, current = false) => (
    <li>
      <button type="button" className="btn modes-option" style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 8, textAlign: 'left', height: 'auto' }}>
        {art}
        <span style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
          <span style={{ fontSize: '1.15em' }}>{title} {current && <span className="modes-current">· Estás aquí</span>}</span>
          <span className="settings-hint" style={{ margin: 0 }}>{hint}</span>
        </span>
      </button>
    </li>
  )
  return (
    <Modal title="Modos de juego" onClose={() => undefined} className="modes-dialog">
      <ul className="modes-list">
        {row(<DailyArt w={112} h={84} />, 'Reto diario', 'Un combate al día contra un entrenador del PWT.', true)}
        {row(<LockeArt w={112} h={84} />, 'Nuzlocke de Hoenn', 'Campaña con draft de Pokémon contra los gimnasios y la Liga de Esmeralda.')}
      </ul>
    </Modal>
  )
}
/** Miniatura del Árbol para Modos: Rojo y Azul (ilustraciones VS) sobre los rayos de la intro (Jose, 30/11/2026). Solo para la beta (ARBOL-BATALLA §2.1): al público le llegará
 * como rotación del daily. */
function TreeArt({ w, h }: { w: number; h: number }) {
  return (
    <span style={{ position: 'relative', display: 'block', width: w, height: h, overflow: 'hidden', borderRadius: 6, flex: 'none' }}>
      {/* Como la del reto diario (su pancarta VS): la ilustración de Cintia sobre los rayos de la intro del Árbol. El escenario nocturno
          con el modelo 3D quedaba demasiado oscuro a este tamaño. */}
      <span style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(-14deg, rgba(255,255,255,0) 0 5px, rgba(255,255,255,0.55) 5px 6px, rgba(255,255,255,0) 6px 12px), linear-gradient(-14deg, #f06a10 0%, #ffb21e 30%, #fff4c0 48%, #ffffff 52%, #ffd04a 66%, #f07a14 100%)' }} />
      {/* Rojo y Azul, los Campeones Legendarios del Árbol, cada uno en su mitad; las ilustraciones (400 × 240) se recortan sin estirarse. */}
      {['rojo', 'azul'].map((id, i) => (
        <span key={id} style={{ position: 'absolute', top: 0, bottom: 0, left: `${i * 50}%`, width: '50%', overflow: 'hidden' }}>
          <img src={`/scripts/.cache/arbol/vs/${id}.png`} alt="" style={{ position: 'absolute', left: '50%', top: 0, height: '140%', width: 'auto', maxWidth: 'none', transform: 'translateX(-50%)' }} />
        </span>
      ))}
    </span>
  )
}
function ModesArbol() {
  const row = (art: ReactNode, title: string, hint: string, current = false) => (
    <li>
      <button type="button" className="btn modes-option" style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 8, textAlign: 'left', height: 'auto' }}>
        {art}
        <span style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
          <span style={{ fontSize: '1.15em' }}>{title} {current && <span className="modes-current">· Estás aquí</span>}</span>
          <span className="settings-hint" style={{ margin: 0 }}>{hint}</span>
        </span>
      </button>
    </li>
  )
  return (
    <Modal title="Modos de juego" onClose={() => undefined} className="modes-dialog">
      <ul className="modes-list">
        {row(<DailyArt w={112} h={84} />, 'Reto diario', 'Un combate al día contra un entrenador del PWT.', true)}
        {row(<TreeArt w={112} h={84} />, 'Daily Battle Tree (beta)', 'Un combate al día contra un rival del Árbol de Combate de Ultrasol y Ultraluna.')}
        {row(<LockeArt w={112} h={84} />, 'Nuzlocke de Hoenn', 'Campaña con draft de Pokémon contra los gimnasios y la Liga de Esmeralda.')}
      </ul>
    </Modal>
  )
}
function ModesB() {
  const card = (art: ReactNode, title: string, hint: string, current = false) => (
    <li style={{ flex: 1, minWidth: 0 }}>
      <button type="button" className="btn modes-option" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 8, height: '100%', alignItems: 'stretch', textAlign: 'left' }}>
        {art}
        <span style={{ fontSize: '1.15em' }}>{title}</span>
        <span className="settings-hint" style={{ margin: 0 }}>{hint}</span>
        {current && <span className="modes-current">Estás aquí</span>}
      </button>
    </li>
  )
  return (
    <Modal title="Modos de juego" onClose={() => undefined} className="modes-dialog">
      <ul className="modes-list" style={{ flexDirection: 'row' }}>
        {card(<DailyArt w={'100%' as unknown as number} h={120} />, 'Reto diario', 'Un combate al día contra un entrenador del PWT.', true)}
        {card(<LockeArt w={'100%' as unknown as number} h={120} />, 'Nuzlocke de Hoenn', 'Campaña con draft contra los gimnasios y la Liga de Esmeralda.')}
      </ul>
    </Modal>
  )
}

const views: Record<string, () => ReactNode[]> = { 'compartir-a': ShareA, 'compartir-b': ShareB, mochila: Bag, 'evo-a': EvoScene, 'evo-b': EvoData, 'evo-c': EvoPc, 'objetos-pc': ItemsPc, canje: Exchange }
const view = views[new URLSearchParams(location.search).get('v') ?? ''] ?? EvoScene
// La pantalla real (no una maqueta), para revisar la imagen que exporta: `?v=compartir` (gana) o `?v=compartir-perdida`.
const shareMode = new URLSearchParams(location.search).get('v')
if (shareMode === 'ataques') {
  // Menú de ataques del combate con nombres largos: arriba la fuente comprimida de antes, abajo la estrecha del juego (FONT_NARROW).
  const names = ['PISTOLA AGUA', 'PERSECUCIÓN', 'GRUÑIDO', 'PLACAJE']
  const menu = (narrow: boolean) => (
    <div key={String(narrow)} style={{ left: 0, top: 0, width: 240, height: 160, background: '#000' }}>
      <img src={emeraldTheme.asset('combate-caja-movimientos')} alt="" style={{ left: 0, top: 112 }} />
      {names.map((name, i) => (
        <div key={name} style={{ left: 16 + 72 * (i % 2), top: 120 + 16 * Math.floor(i / 2), width: 64, height: 16 }}>
          <GameText text={name} y={1} width={64} fit face={narrow ? 'narrow' : undefined} color="combate-menu" />
        </div>
      ))}
    </div>
  )
  createRoot(document.getElementById('root')!).render(<ConsoleStage theme={emeraldTheme} scale={3} screens={[menu(false), menu(true)]} />)
} else if (shareMode === 'ruta-liga') {
  // La Ruta en la Liga, con la ficha que recorre los cinco rivales (para revisar las flechas).
  const encounters = catalog.encounters as never[] as { kind: string }[]
  createRoot(document.getElementById('root')!).render(
    <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}>
      <RouteScreen places={routePlaces(catalog.encounters as never)} badges={8} speciesName={(id) => id} scale={3}
        league={{ rivals: encounters.filter((encounter) => encounter.kind !== 'gym') as never, next: 1 }} />
    </div>,
  )
} else if (shareMode === 'ruta-teselia') {
  // La Ruta de Teselia con el catálogo real: `&medallas=n` y `&liga=n` (rivales de la Liga vencidos).
  const query = new URLSearchParams(location.search)
  const unova = unovaCatalog.encounters as never as Parameters<typeof routePlaces>[0]
  createRoot(document.getElementById('root')!).render(
    <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}>
      <UnovaRouteScreen places={routePlaces(unova, UNOVA_PLACES)} badges={Number(query.get('medallas') ?? 0)} speciesName={(id) => (namesEs.species as Record<string, string>)[id] ?? id}
        league={{ rivals: unova.filter((encounter) => encounter.kind !== 'gym'), next: Number(query.get('liga') ?? 0) }} scale={2} />
    </div>,
  )
} else if (shareMode === 'paneles-teselia') {
  // Paneles laterales de Teselia con datos de ejemplo (maqueta «escritorio-paneles-2»).
  const name = (id: string) => (namesEs.species as Record<string, string>)[id] ?? id
  const mon = (species: string, level: number, hp: number, item: string | null) => ({ species, name: name(species), level, hp, maxHp: 40, item })
  createRoot(document.getElementById('root')!).render(
    <div style={{ display: 'flex', gap: 24, padding: 8, alignItems: 'flex-start' }}>
      <UnovaCampaignCard points={11} minutes={84} fainted={0} species={5} box={12} next="HIEDRA · Nv18" badges={1} />
      <UnovaTeamPanel party={[mon('oshawott', 14, 40, 'airballoon'), mon('patrat', 13, 18, null), mon('carracosta', 49, 6, 'leftovers'), null, null, null]} limit={6}
        itemName={(id) => id} box={['lillipup', 'purrloin', 'sewaddle', 'pidove', 'tympole', 'venipede', 'cottonee', 'petilil', 'darumaka', 'dwebble', 'zorua', 'axew']
          .map((species, i) => ({ species, name: name(species), fainted: i === 2 }))} />
    </div>,
  )
} else if (shareMode === 'evolucion-teselia') {
  // Evolución de Teselia: Eevee (varias formas: elegir) y después Tepig. `&paso=` no hace falta: se avanza tocando.
  const data = loadGameData()
  const name = (id: string) => (namesEs.species as Record<string, string>)[id] ?? id
  createRoot(document.getElementById('root')!).render(
    <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}>
      <UnovaEvolutionScene data={data} nameOf={name} hpOf={() => 50} onDone={() => undefined} scale={2}
        evolutions={[{ id: 'a', species: 'eevee', targets: ['vaporeon', 'jolteon', 'flareon', 'espeon'], level: 40 }, { id: 'b', species: 'tepig', targets: ['pignite'], level: 40 }] as never} />
    </div>,
  )
} else if (shareMode === 'liga-teselia') {
  // Liga de Teselia: Catleya, con dos participantes elegidos (verde, 1.º y 2.º), uno sin elegir (azul) y uno caído (rojo).
  const name = (id: string) => (namesEs.species as Record<string, string>)[id] ?? id
  const unova = unovaCatalog.encounters as never as Parameters<typeof routePlaces>[0]
  const mon = (id: string, species: string, fainted = false) => ({ id, species, name: name(species), level: 52, hp: 160, fainted })
  createRoot(document.getElementById('root')!).render(
    <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}>
      <UnovaLeagueScreen rival={unova[10]} beaten={2} roster={null} speciesName={name} onAccept={() => undefined} onCancel={() => undefined} scale={2}
        members={[mon('a', 'samurott'), mon('b', 'excadrill'), mon('c', 'zoroark'), mon('d', 'chandelure', true)]} />
    </div>,
  )
} else if (shareMode === 'resultado-teselia' || shareMode === 'salon-teselia' || shareMode === 'compartir-teselia') {
  // Resultado (medalla de Hiedra: mensaje y, tocando, la Ficha), Salón de la Fama y compartir (`&perdida=1`: derrota ante Lirio) de Teselia.
  const data = loadGameData()
  const name = (id: string) => ((namesEs.species as Record<string, string>)[id] ?? id).toUpperCase()
  const species = ['samurott', 'excadrill', 'zoroark', 'chandelure', 'haxorus', 'braviary']
  const team = species.map((id, i) => ({ species: id, name: name(id), level: 50 + i, hp: 150, fainted: i === 3 }))
  const lost = new URLSearchParams(location.search).get('perdida') === '1'
  const props = { data, player: 'RIZZO', protagonist: 'brendan' as const, badges: 8, badgeNames: [], card: { id: '20417', points: 64, pokedex: 31, minutes: 312 },
    team, trainer: 'lider-hiedra', onDone: () => undefined, scale: 2 }
  createRoot(document.getElementById('root')!).render(
    <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}>
      {shareMode === 'compartir-teselia' ? (
        <UnovaShareScreen data={data} won={!lost} player="RIZZO" protagonist="brendan" rival="Lirio" date="2026-11-14" scale={2}
          team={team.filter((member) => lost || !member.fainted)} card={{ id: '20417', pokedex: 31, fainted: 1, minutes: 312, badges: lost ? 7 : 8 }} />
      ) : shareMode === 'salon-teselia' ? (
        <UnovaResultScreen {...props} mode="hallOfFame" message="" />
      ) : (
        <UnovaResultScreen {...props} badges={2} mode="medal" message="¡RIZZO recibió la MEDALLA TOXIN de HIEDRA!" />
      )}
    </div>,
  )
} else if (shareMode === 'torre-final') {
  createRoot(document.getElementById('root')!).render(<TowerVictoryMock final />)
} else if (shareMode === 'torre-victoria') {
  createRoot(document.getElementById('root')!).render(<TowerVictoryMock />)
} else if (shareMode === 'arbol-combate') {
  createRoot(document.getElementById('root')!).render(<ArbolBattleMock />)
} else if (shareMode === 'arbol-intro') {
  createRoot(document.getElementById('root')!).render(<ArbolIntroMock />)
} else if (shareMode === 'arbol-resultado') {
  createRoot(document.getElementById('root')!).render(<ArbolResultMock />)
} else if (shareMode === 'arbol-modos') {
  createRoot(document.getElementById('root')!).render(<ModesArbol />)
} else if (shareMode === 'arbol-estado') {
  createRoot(document.getElementById('root')!).render(<ArbolStatusMock />)
} else if (shareMode === 'arbol-menu') {
  createRoot(document.getElementById('root')!).render(<ArbolMainMenuMock />)
} else if (shareMode === 'arbol-escritorio') {
  createRoot(document.getElementById('root')!).render(<ArbolDesktopBattleMock />)
} else if (shareMode === 'arbol-cambio') {
  createRoot(document.getElementById('root')!).render(<ArbolSwitchMock />)
} else if (shareMode === 'arbol-hoy') {
  createRoot(document.getElementById('root')!).render(<ArbolTodayMock />)
} else if (shareMode === 'arbol-intro-animada') {
  createRoot(document.getElementById('root')!).render(<ArbolIntroAnimatedMock />)
} else if (shareMode === 'estados') {
  createRoot(document.getElementById('root')!).render(<StatusMock />)
} else if (shareMode === 'paneles-combate') {
  createRoot(document.getElementById('root')!).render(<BattlePanelsMock />)
} else if (shareMode === 'paneles') {
  createRoot(document.getElementById('root')!).render(<SidePanelsMock />)
} else if (shareMode === 'modos-a' || shareMode === 'modos-b') {
  createRoot(document.getElementById('root')!).render(shareMode === 'modos-a' ? <ModesA /> : <ModesB />)
} else if (shareMode === 'movimientos') {
  // La pantalla real de Movimientos con datos de ejemplo, para revisar SALIR y las flechas.
  const legal = ['tackle', 'growl', 'ember', 'leer', 'bite', 'flamewheel', 'rage', 'scaryface', 'slash', 'flamethrower'].map((id, i) => ({
    id, name: id.toUpperCase(), type: i === 0 ? 'electric' : 'fire', typeName: i === 0 ? 'ELÉCTRICO' : 'FUEGO', category: 'Special' as const, power: 40, accuracy: i === 0 ? 0 : 100, pp: 25, text: 'Línea uno\nlínea dos.', source: { level: i + 1 },
  }))
  createRoot(document.getElementById('root')!).render(
    <MovesScreen mon={{ species: 'cyndaquil', name: 'CYNDAQUIL', level: 15, dex: 155 }} legal={legal} equipped={['tackle', 'growl', 'ember', 'leer']} onChange={() => undefined} onExit={() => undefined} scale={2} />,
  )
} else if (shareMode === 'compartir' || shareMode === 'compartir-perdida') {
  const won = shareMode === 'compartir'
  createRoot(document.getElementById('root')!).render(
    <ShareScreen won={won} player="BRUNO" protagonist="brendan" rival="Sixto" team={won ? champions : champions.slice(0, 3)}
      card={{ id: '40213', pokedex: 41, fainted: 3, minutes: 252, badges: won ? 8 : 5 }} date="2026-11-12" reservedHeight={120} />,
  )
} else createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}>
    <ConsoleStage theme={emeraldTheme} scale={2} screens={view()} />
  </div>,
)
