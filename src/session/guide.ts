import type { GuideStep } from '../rules/types.ts'

/** What has happened in this attempt. Undone moves do not count, previews always do. */
export interface GuideFacts { exits: number; topples: number; previews: number }

/** The first step that is not done yet, or null when all are. */
export function currentStep(steps: readonly GuideStep[], { exits, topples, previews }: GuideFacts): GuideStep | null {
  // Each step that is not about toppling takes one more exit.
  let exitsNeeded = 0
  const isDone = ({ say }: GuideStep): boolean => {
    if (say === 'topple') return topples > 0
    if (say === 'hold') return previews > 0 || topples > 0
    exitsNeeded++
    return exits >= exitsNeeded
  }
  return steps.find((step) => !isDone(step)) ?? null
}
