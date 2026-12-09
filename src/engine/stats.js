import { TOTAL } from './exercises.js'
import { entryOf } from './storage.js'

export function exerciseStats(state, num) {
  const entry = entryOf(state, num)
  return {
    solvedInCycle: entry.solvedInCycle,
    solvedClean: entry.solvedClean,
    usedHint: entry.usedHint,
    usedSolution: entry.usedSolution,
    errors: entry.errors,
    timeMs: entry.timeMs + (entry.open ? entry.open.elapsedMs : 0),
  }
}

/**
 * Current-cycle aggregation. Accuracy is the share of finished exercises that
 * were solved cleanly (no error, no hint, no solution view) in this cycle.
 */
export function cycleStats(state) {
  let solved = 0
  let clean = 0
  let totalMs = 0
  let errors = 0

  for (const entry of Object.values(state.exercises)) {
    if (entry.solvedInCycle) {
      solved += 1
      if (entry.solvedClean) clean += 1
    }
    totalMs += entry.timeMs + (entry.open ? entry.open.elapsedMs : 0)
    errors += entry.errors
  }

  return {
    solved,
    clean,
    total: TOTAL,
    accuracy: solved === 0 ? 0 : Math.round((clean / solved) * 100),
    totalMs,
    errors,
  }
}

export function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (value) => String(value).padStart(2, '0')
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`
}
