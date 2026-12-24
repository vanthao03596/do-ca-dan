import type { GuideStep } from '../rules/types.ts'

/** What has happened in this attempt. Undone moves do not count, previews always do. */
export interface GuideFacts { exits: number; topples: number; previews: number }

/** How many steps are done, counted from the first up to the one that is not. */
export function stepsDone(steps: readonly GuideStep[], { exits, topples, previews }: GuideFacts): number {
  // Each step that is not about toppling takes one more exit.
  let exitsNeeded = 0
  const isDone = ({ say }: GuideStep): boolean => {
    if (say === 'topple') return topples > 0
    if (say === 'hold') return previews > 0 || topples > 0
    exitsNeeded++
    return exits >= exitsNeeded
  }
  const current = steps.findIndex((step) => !isDone(step))
  return current === -1 ? steps.length : current
}

/** The first step that is not done yet, or null when all are. */
export function currentStep(steps: readonly GuideStep[], facts: GuideFacts): GuideStep | null {
  return steps[stepsDone(steps, facts)] ?? null
}
