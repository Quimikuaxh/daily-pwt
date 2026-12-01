/** Pistas sintéticas para objetos; nunca se aplican a Pokémon ni entrenadores. */
export function ballTrack(track) {
  if (!track || !['rotation', 'opening'].includes(track.kind) ||
    !Number.isFinite(track.duration) || track.duration <= 0 ||
    !Array.isArray(track.axis) || track.axis.length !== 3 || !track.axis.every(Number.isFinite) ||
    Math.hypot(...track.axis) === 0 ||
    (track.kind === 'rotation' && !Number.isFinite(track.turns)) ||
    (track.kind === 'opening' && (track.bone !== 'UpperParts' || !Number.isFinite(track.angle)))) {
    throw new Error('Pista de bola inválida')
  }
  if (track.envelope !== undefined) {
    if (!Array.isArray(track.envelope) || !track.envelope.length) throw new Error('Envolvente de bola inválida')
    for (const sample of track.envelope) {
      if (sample.envelope !== undefined) throw new Error('Envolvente de bola anidada')
      ballTrack(sample)
    }
  }
  return track
}

export function ballAngle(track, time) {
  ballTrack(track)
  const progress = Math.max(0, Math.min(1, time / track.duration))
  if (progress === 0) return 0
  return track.kind === 'rotation' ? progress * track.turns * Math.PI * 2
    : (progress * progress * (3 - 2 * progress)) * track.angle * Math.PI / 180
}

/** Conserva el albedo ROM: la proyección aproximada de los dos reflejos lava el rojo. */
export const BALL_SURFACE_GLSL = 'gfOutput.rgb = gfTex0.rgb * (0.65 + 0.35 * gfNL);'
