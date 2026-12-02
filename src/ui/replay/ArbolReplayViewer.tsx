import { loadArbolData } from '../../data/arbolData'
import { arbolPresentationData } from '../arbol/arbolModel'
import { ReplayViewer } from './ReplayViewer'
import { useEffect, type ComponentProps } from 'react'
import spriteBoxes from '../../generated/arbol/sprite-boxes.json'
import audioIndex from '../../generated/arbol/audio-index.json'
import cries from '../../generated/arbol/cries-index.json'
import { getAudio } from '../../audio/audio'
import type { AudioIndex } from '../../audio/audioEngine'
import { BattleDescriptions } from '../battle/side/BattleDetailCard'
import descriptions from '../../generated/arbol/descriptions-es.json'

const source = loadArbolData()
const data = arbolPresentationData(source)
export default function ArbolReplayViewer(props: ComponentProps<typeof ReplayViewer>) {
  useEffect(() => { getAudio().register({ ...audioIndex, cries } as Partial<AudioIndex>) }, [])
  const musicOverride = source.trainers.find(trainer => { return trainer.id === props.replay.challenge.trainer.id })?.music ?? undefined
  return <BattleDescriptions.Provider value={descriptions}><ReplayViewer {...props} data={data} battlePresentation={{ spriteBoxes, musicOverride }} /></BattleDescriptions.Provider>
}
