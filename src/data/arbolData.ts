import trainersFile from '../../data/arbol/trainers.json'
import playerSetsFile from '../../data/arbol/player-sets.json'
import dex from '../generated/arbol/dex-gen7.json'
import names from '../generated/arbol/names-es.json'
import { DataError } from '../core/errors'
import type { ArbolGameData, ArbolPlayerSetsFile, ArbolTrainersFile } from '../core/arbol/types'
import type { DexData, NamesEs } from '../core/types'

/**
 * Datos del Daily Battle Tree (docs/ARBOL-BATALLA.md §2.1). Este módulo solo se importa desde el trozo del modo: el daily PWT no carga
 * nada de Gen 7.
 */
export function loadArbolData(): ArbolGameData {
  const trainers = trainersFile as ArbolTrainersFile
  const playerSets = playerSetsFile as ArbolPlayerSetsFile
  if (!Array.isArray(trainers.trainers) || !Array.isArray(trainers.rosterSchedule) || !Array.isArray(playerSets.sets)) {
    throw new DataError('Los datos del Árbol de Combate están dañados o incompletos.')
  }
  return {
    dataVersion: `${trainers.dataVersion}+${playerSets.dataVersion}`,
    trainers: trainers.trainers,
    rosterSchedule: trainers.rosterSchedule,
    playerSets: playerSets.sets,
    dex: dex as unknown as DexData,
    names: names as unknown as NamesEs,
  }
}
