import { parentPort } from 'node:worker_threads'
import type { RulesConfig } from '../../src/rules/types.ts'
import { slotFor } from './curve.ts'
import { findCandidates } from './search.ts'

/** Answers with the candidates. */
export interface Job { id: number; round: number; config: RulesConfig }

parentPort!.on('message', ({ id, round, config }: Job) => {
  parentPort!.postMessage(findCandidates(slotFor(id), config, round))
})
