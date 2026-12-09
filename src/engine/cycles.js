import { TOTAL } from './exercises.js'
import { entryOf } from './storage.js'
import { cycleStats } from './stats.js'

/**
 * Default schedule. Cycles 3–6 are derived from 222/days, as guidance only.
 */
export const SCHEDULE = [
  { cycle: 1, days: 28, perDay: 8 },
  { cycle: 2, days: 14, perDay: 16 },
  { cycle: 3, days: 7, perDay: 32 },
  { cycle: 4, days: 4, perDay: 56 },
  { cycle: 5, days: 2, perDay: 111 },
  { cycle: 6, days: 1, perDay: 222 },
]

export function scheduleFor(cycle) {
  return SCHEDULE[Math.min(Math.max(cycle, 1), SCHEDULE.length) - 1]
}

const DAY_MS = 24 * 60 * 60 * 1000

export function dayOfCycle(startedAt, now = new Date(), cycle = 1) {
  const start = Date.parse(startedAt)
  const elapsed = Number.isNaN(start) ? 0 : Math.floor((now.getTime() - start) / DAY_MS)
  const days = scheduleFor(cycle).days
  return Math.min(Math.max(elapsed + 1, 1), days)
}

/** Suggested exercises for today: "today: exercises N–M of cycle X". */
export function dailyQuota(state, now = new Date()) {
  const { current, startedAt } = state.cycle
  const { perDay, days } = scheduleFor(current)
  const day = dayOfCycle(startedAt, now, current)
  const start = Math.min((day - 1) * perDay + 1, TOTAL)
  const end = Math.min(day * perDay, TOTAL)
  return { cycle: current, day, days, start, end }
}

export function isLastExercise(num) {
  return num === TOTAL
}

/** A cycle closes after the last exercise of the set is solved. */
export function shouldRollover(state) {
  return state.current.num === TOTAL && entryOf(state, TOTAL).solvedInCycle
}

/** Close the current cycle, archive its stats and open exercise 1 of the next one. */
export function closeCycle(state, now = new Date()) {
  const summary = cycleStats(state)
  return {
    ...structuredClone(state),
    history: [
      ...state.history,
      {
        cycle: state.cycle.current,
        solved: summary.solved,
        accuracy: summary.accuracy,
        totalMs: summary.totalMs,
        completedAt: now.toISOString(),
      },
    ],
    cycle: { current: state.cycle.current + 1, startedAt: now.toISOString() },
    exercises: {},
    current: { num: 1 },
  }
}
