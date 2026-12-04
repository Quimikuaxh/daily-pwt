import { itemIconUrl } from '../../common/spriteUrls'
import { useState } from 'react'
import type { GameData } from '../../../core/types'
import { es } from '../../../i18n/es'
import { esArbol } from '../../../i18n/esArbol'
import type { PartyMember } from '../party/partyModel'
import type { Sprite3d } from '../../common/arbolSpritePlacement'
import { arbolSummarySprites } from './arbolSprites3d'
import { box, HpGauge, PARTY_INK, Piece, StatusPiece, TypePiece, useUsumDescriptions } from './UsumPieces'
import { UsumText, usumTextWidth } from './UsumText'

/**
 * Sombra (centro) en el hueco del sprite de Datos, de 170 × 132. Discreta (Jose, 03/12/2026): los renders traen la cámara de combate
 * (algo de lado y desde arriba), así que una elipse ancha y nítida marcaba una base recta que no casa con ellos. Solo bajo los pies:
 * la mitad del ancho de la silueta (entre 36 y 72 px), 6 px de alto y difuminada.
 */
const SHADOW = { x: 85, y: 122, h: 6, minW: 36, maxW: 72 }
const shadowWidth = (inkWidth: number) => Math.max(SHADOW.minW, Math.min(SHADOW.maxW, inkWidth / 2))
/** Lo más que puede medir la silueta: casi todo el hueco por encima de la sombra. */
const SPRITE_BOX = { w: 156, h: 112 }

/** Posición del render 3D en Datos: la silueta escalada a SPRITE_BOX, con su base en el centro de la sombra y centrada en ella. */
export function summaryFit(metadata: Sprite3d) {
  const [left, top, right, bottom] = metadata.bounds
  const factor = Math.min(SPRITE_BOX.w / Math.max(1, right - left), SPRITE_BOX.h / Math.max(1, bottom - top))
  return {
    shadowWidth: shadowWidth((right - left) * factor),
    left: SHADOW.x - ((left + right) / 2) * factor,
    top: SHADOW.y - bottom * factor,
    width: metadata.width * factor,
    height: metadata.height * factor,
  }
}

export function SummarySprite({ mon, data }: { mon: PartyMember; data: GameData }) {
  const candidates = arbolSummarySprites(data.dex, mon.speciesId)
  const [failed, setFailed] = useState([] as string[])
  const [size, setSize] = useState(null as { width: number; height: number } | null)
  const { url: src, metadata } = candidates.find(candidate => candidate.url && !failed.includes(candidate.url)) ?? { url: null }
  // Render 3D: su silueta (unión alfa de `bounds`) llena el hueco hasta SPRITE_BOX y apoya la base en el centro de la sombra, centrada
  // en ella (Jose, 03/12/2026: salía pequeño y flotando por encima).
  const fit = metadata ? summaryFit(metadata) : null
  // El GIF conserva píxeles enteros; no se estira hasta llenar la columna como un render 3D.
  const gifScale = size ? Math.max(1, Math.floor(Math.min(170 / size.width, 120 / size.height))) : 1
  return <div data-usum-summary-sprite style={{ ...box(8, 34, 170, 132), overflow: 'hidden' }}>
    {(() => {
      const width = fit?.shadowWidth ?? shadowWidth(size ? size.width * gifScale : 0)
      return <span aria-hidden="true" data-usum-summary-shadow style={{ ...box(SHADOW.x - width / 2, SHADOW.y - SHADOW.h / 2, width, SHADOW.h), borderRadius: '50%', background: 'radial-gradient(closest-side, #31554b38, #31554b00)' }} />
    })()}
    {src && <img src={src} alt={mon.name} onError={() => { setFailed(previous => src ? [...previous, src] : previous); setSize(null) }}
      onLoad={event => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
      style={fit
        ? { position: 'absolute', left: fit.left, top: fit.top, width: fit.width, height: fit.height, maxWidth: 'none', imageRendering: 'auto' }
        : { position: 'absolute', left: size ? Math.round((170 - size.width * gifScale) / 2) : 0, bottom: 132 - SHADOW.y,
          width: size ? size.width * gifScale : undefined, height: size ? size.height * gifScale : undefined,
          maxWidth: 'none', imageRendering: 'pixelated' }} />}
  </div>
}

/** Ambos textos comparten escala: la descripción más larga fija el tamaño de las dos filas. */
function descriptionLines(text: string, scale: number) {
  const lines = ['']
  for (const word of text.split(/\s+/)) {
    const index = lines.length - 1
    const next = lines[index] ? `${lines[index]} ${word}` : word
    if (lines[index] && usumTextWidth(next) * scale > 278) lines.push(word)
    else lines[index] = next
  }
  return lines
}

function FactDescription({ text, scale }: { text: string; scale: number }) {
  return <span data-usum-summary-description style={box(90, 12, 278, 24)}>
    <span style={{ ...box(0, 0), zoom: scale }}>
      {descriptionLines(text, scale).map((line, i) => <UsumText key={i} text={line} x={0} y={i * 18} color={PARTY_INK} outline={null} />)}
    </span>
  </span>
}

/** Hermana del campo: el panel lo tapa sin desmontarlo ni reiniciar sus animaciones. */
export function UsumSummaryTop({ mon, data, onBack, onShowFact }: { mon: PartyMember; data: GameData; onBack: () => void; onShowFact: (fact: { title: string; text: string }) => void }) {
  const descriptions = useUsumDescriptions()
  const nameWidth = Math.min(usumTextWidth(mon.name), 224)
  const facts = [
    { kind: 'ability', heading: 'Habilidad', name: mon.abilityName, label: es.battle.side.showAbility(mon.abilityName), description: descriptions.abilities[mon.abilityId] ?? esArbol.noDescription },
    { kind: 'item', heading: 'Objeto', name: mon.itemName, label: es.battle.side.showItem(mon.itemName), description: descriptions.items[mon.itemId] ?? esArbol.noDescription },
  ]
  let descriptionScale = .6
  while (facts.some(fact => {
    const lines = descriptionLines(fact.description, descriptionScale)
    return lines.length > 2 || lines.some(line => usumTextWidth(line) * descriptionScale > 278)
  })) descriptionScale *= .95
  // Barra normal: la fuente de texto no tiene la ancha (／) de la de números.
  const hpText = mon.hpPercentOnly ? `${mon.hp}%` : `${mon.hp}/${mon.maxHp}`
  const percent = Math.max(0, Math.min(100, mon.maxHp ? 100 * mon.hp / mon.maxHp : 0))
  return <section onKeyDown={event => {
    if (event.key === 'Escape') { event.preventDefault(); onBack() }
  }} className="usum-summary-top" data-usum-summary-top aria-label={`${es.battle.party.options.summary}: ${mon.name}`} style={box(0, 0, 400, 240)}>
    <Piece name="lista-fondo-datos" x={0} y={0} w={400} h={240} />
    <span aria-hidden="true" data-usum-summary-panel="sprite" className="usum-summary-plate" style={box(6, 34, 174, 132)} />
    <span aria-hidden="true" data-usum-summary-panel="stats" className="usum-summary-plate" style={box(182, 34, 212, 132)} />
    <span aria-hidden="true" data-usum-summary-panel="facts" className="usum-summary-plate" style={box(6, 166, 388, 72)} />
    <div data-usum-summary-header className="usum-summary-heading" style={box(6, 4, 388, 28)}>
      <span className="sr-only">{mon.name} {mon.gender === 'M' ? '♂' : mon.gender === 'F' ? '♀' : ''} Nv. {mon.level}. {mon.types.map(type => type.label).join(', ')}.</span>
      <div style={box(5, 3, 376, 24)}>
        <UsumText text={mon.name} x={0} y={0} color={PARTY_INK} outline={null} maxWidth={224} />
        {/* El mismo símbolo que el HUD (fuente de números de la ROM); y = 4,5 centra su tinta con la del nombre. */}
        {mon.gender && <UsumText text={mon.gender} x={nameWidth + 5} y={4.5} font="numeros" color={mon.gender === 'M' ? '#4a9cff' : '#ff7ad0'} />}
        <StatusPiece status={mon.status} x={276} y={5} compact />
        <UsumText text={`Nv. ${mon.level}`} x={376} y={0} color={PARTY_INK} outline={null} align="right" />
      </div>
    </div>
    <SummarySprite key={mon.speciesId} mon={mon} data={data} />
    <div data-usum-summary-vitals style={box(188, 36, 200, 46)}>
      {mon.types.map((type, i) => <TypePiece key={type.id} type={type.id} x={i * 54} y={0} />)}
      <div data-usum-party-hp aria-label={mon.hpPercentOnly ? `${mon.hp}%` : `${mon.hp}/${mon.maxHp}`} style={box(0, 18, 200, 28)}>
        <UsumText text="PS" x={0} y={0} color={PARTY_INK} outline={null} />
        {/* Misma fuente y altura que los valores de las demás características (Jose, 03/12/2026: con la de números salían más bajos). */}
        <UsumText text={hpText} x={200} y={0} color={PARTY_INK} outline={null} align="right" />
        <div data-usum-summary-gauge style={{ ...box(0, 18, 90, 8), transform: 'scale(2.2222222222, .8)', transformOrigin: '0 0' }}><HpGauge percent={percent} x={0} y={0} /></div>
      </div>
    </div>
    {(['atk', 'def', 'spa', 'spd', 'spe'] as const).map((stat, i) => <div data-usum-summary-stat key={stat} style={box(188, 78 + i * 17, 200, 18)}>
      <span className="sr-only">{es.battle.fieldStatus.statsLong[stat]}: {mon.stats[stat]}</span>
      <UsumText text={es.battle.fieldStatus.statsLong[stat]} x={0} y={0} color={PARTY_INK} outline={null} maxWidth={150} />
      <UsumText text={String(mon.stats[stat])} x={200} y={0} color={PARTY_INK} outline={null} align="right" />
    </div>)}
    {facts.map((fact, i) => <button type="button" className="usum-control usum-summary-fact" aria-label={fact.label} data-usum-summary-top-fact={fact.kind} key={fact.kind}
      style={box(12, 166 + i * 36, 376, 36)} onClick={() => onShowFact({ title: fact.name, text: fact.description })}>
      <span className="sr-only">{fact.heading} {fact.name}: {fact.description}</span>
      <span data-usum-summary-fact-label style={{ ...box(0, 0), zoom: .75 }}>
        <UsumText text={fact.heading} x={0} y={0} color={PARTY_INK} outline={null} />
      </span>
      {/* Dibujo real del objeto (los mismos iconos que el resto del juego), no el icono genérico de bolsa. */}
      {fact.kind === 'item' && mon.itemId && <img src={itemIconUrl(mon.itemId)} alt="" width={24} height={24} style={{ ...box(64, -5, 24, 24), imageRendering: 'pixelated' }} />}
      <span data-usum-summary-fact-value style={box(90, 0, 278, 15)}>
        <span style={{ ...box(0, 0), zoom: Math.min(.75, 278 / Math.max(1, usumTextWidth(fact.name))) }}>
          <UsumText text={fact.name} x={0} y={0} color={PARTY_INK} outline={null} />
        </span>
      </span>
      <FactDescription text={fact.description} scale={descriptionScale} />
    </button>)}
  </section>
}
