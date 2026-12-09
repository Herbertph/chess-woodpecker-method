/**
 * Accumulates time only while the exercise is the current one and the tab is
 * visible. `now` and `isVisible` are injectable so it can be unit tested.
 */
export function createClock({
  now = () => Date.now(),
  isVisible = () => true,
  initialMs = 0,
} = {}) {
  let accumulated = Math.max(0, initialMs)
  let runningSince = null

  return {
    elapsedMs() {
      if (runningSince === null) return accumulated
      return accumulated + Math.max(0, now() - runningSince)
    },
    resume() {
      if (runningSince === null && isVisible()) runningSince = now()
    },
    pause() {
      if (runningSince !== null) {
        accumulated += Math.max(0, now() - runningSince)
        runningSince = null
      }
    },
    reset(ms = 0) {
      accumulated = Math.max(0, ms)
      runningSince = null
    },
    isRunning() {
      return runningSince !== null
    },
  }
}
