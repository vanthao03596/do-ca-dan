/** Runs functions in the order they were added, each `delayMs` later or at the next `flush`. */
export function createDeferQueue(delayMs: number): { defer(fn: () => void): void; flush(): void } {
  const pending: { fn: () => void; timer: ReturnType<typeof setTimeout> }[] = []

  const runNext = () => {
    const next = pending.shift()
    if (!next) return
    clearTimeout(next.timer)
    next.fn()
  }

  return {
    // Every delay is the same, so the timer that fires always belongs to the oldest function.
    defer(fn) { pending.push({ fn, timer: setTimeout(runNext, delayMs) }) },
    flush() { while (pending.length > 0) runNext() },
  }
}
