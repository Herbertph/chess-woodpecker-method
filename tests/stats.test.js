import { describe, expect, it } from 'vitest'
import { createState } from '../src/engine/storage.js'
import { cycleStats, exerciseStats, formatDuration } from '../src/engine/stats.js'

function withEntry(state, num, overrides) {
  state.exercises[String(num)] = {
    solvedInCycle: false,
    solvedClean: false,
    usedHint: false,
    usedSolution: false,
    errors: 0,
    timeMs: 0,
    open: null,
    ...overrides,
  }
}

describe('stats', () => {
  it('reports zero accuracy with no finished exercises', () => {
    const stats = cycleStats(createState())
    expect(stats.solved).toBe(0)
    expect(stats.accuracy).toBe(0)
    expect(stats.total).toBe(222)
  })

  it('counts clean solves separately from helped solves (AC-2, AC-8)', () => {
    const state = createState()
    withEntry(state, 1, { solvedInCycle: true, solvedClean: true, timeMs: 1000 })
    withEntry(state, 2, { solvedInCycle: true, solvedClean: false, usedHint: true, timeMs: 3000 })
    withEntry(state, 3, { errors: 2, open: { moves: [], elapsedMs: 500 } })

    const stats = cycleStats(state)
    expect(stats.solved).toBe(2)
    expect(stats.clean).toBe(1)
    expect(stats.accuracy).toBe(50)
    expect(stats.totalMs).toBe(4500)
    expect(stats.errors).toBe(2)
  })

  it('adds the open in-progress time to the exercise and cycle totals', () => {
    const state = createState()
    withEntry(state, 1, { timeMs: 2000, open: { moves: ['h8h2'], elapsedMs: 1500 } })
    expect(exerciseStats(state, 1).timeMs).toBe(3500)
    expect(exerciseStats(state, 2)).toEqual({
      solvedInCycle: false,
      solvedClean: false,
      usedHint: false,
      usedSolution: false,
      errors: 0,
      timeMs: 0,
    })
    expect(cycleStats(state).totalMs).toBe(3500)
  })

  it('formats durations for the header', () => {
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(59000)).toBe('0:59')
    expect(formatDuration(61000)).toBe('1:01')
    expect(formatDuration(3_725_000)).toBe('1:02:05')
  })
})
