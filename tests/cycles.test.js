import { describe, expect, it } from 'vitest'
import { createState } from '../src/engine/storage.js'
import {
  SCHEDULE,
  closeCycle,
  dailyQuota,
  dayOfCycle,
  scheduleFor,
  shouldRollover,
} from '../src/engine/cycles.js'

const START = new Date('2026-12-01T08:00:00.000Z')

describe('cycle schedule', () => {
  it('matches the six-cycle plan', () => {
    expect(SCHEDULE.map((item) => item.perDay)).toEqual([8, 16, 32, 56, 111, 222])
    expect(SCHEDULE.map((item) => item.days)).toEqual([28, 14, 7, 4, 2, 1])
    expect(scheduleFor(1).perDay).toBe(8)
    expect(scheduleFor(6).perDay).toBe(222)
    expect(scheduleFor(99).perDay).toBe(222)
  })

  it('derives the first day of a cycle', () => {
    const state = createState(START)
    expect(dailyQuota(state, START)).toEqual({ cycle: 1, day: 1, days: 28, start: 1, end: 8 })
  })

  it('moves the quota forward with the days of the cycle', () => {
    const state = createState(START)
    const later = new Date(START.getTime() + 3 * 24 * 60 * 60 * 1000)
    expect(dailyQuota(state, later)).toMatchObject({ day: 4, start: 25, end: 32 })
  })

  it('clamps the quota at the last day and at 222 exercises', () => {
    const state = createState(START)
    state.cycle.current = 6
    const farFuture = new Date(START.getTime() + 30 * 24 * 60 * 60 * 1000)
    expect(dayOfCycle(state.cycle.startedAt, farFuture, 6)).toBe(1)
    expect(dailyQuota(state, farFuture)).toEqual({ cycle: 6, day: 1, days: 1, start: 1, end: 222 })

    expect(dayOfCycle(state.cycle.startedAt, new Date('2026-11-01T00:00:00Z'), 1)).toBe(1)
  })
})

describe('cycle rollover (AC-12)', () => {
  function stateWithLastSolved() {
    const state = createState(START)
    state.current = { num: 222 }
    state.exercises['11'] = {
      solvedInCycle: true,
      solvedClean: true,
      usedHint: false,
      usedSolution: false,
      errors: 0,
      timeMs: 4000,
      open: null,
    }
    state.exercises['222'] = {
      solvedInCycle: true,
      solvedClean: false,
      usedHint: false,
      usedSolution: true,
      errors: 1,
      timeMs: 9000,
      open: null,
    }
    return state
  }

  it('does not roll over before exercise 222 is solved', () => {
    expect(shouldRollover(createState(START))).toBe(false)
    const state = stateWithLastSolved()
    state.exercises['222'].solvedInCycle = false
    expect(shouldRollover(state)).toBe(false)
  })

  it('rolls over once the last exercise of the set is solved', () => {
    expect(shouldRollover(stateWithLastSolved())).toBe(true)
  })

  it('archives cycle stats and resets per-cycle progress', () => {
    const now = new Date('2027-01-04T09:00:00.000Z')
    const state = stateWithLastSolved()
    const next = closeCycle(state, now)

    expect(next.cycle).toEqual({ current: 2, startedAt: now.toISOString() })
    expect(next.current.num).toBe(1)
    expect(next.exercises).toEqual({})
    expect(next.history).toHaveLength(1)
    expect(next.history[0]).toMatchObject({
      cycle: 1,
      solved: 2,
      accuracy: 50,
      totalMs: 13000,
      completedAt: now.toISOString(),
    })
    expect(next.version).toBe(1)
    // original state untouched
    expect(state.cycle.current).toBe(1)
    expect(state.exercises['222']).toBeDefined()
  })
})
