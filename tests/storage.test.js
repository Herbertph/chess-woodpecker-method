import { beforeEach, describe, expect, it } from 'vitest'
import {
  BACKUP_APP,
  QUARANTINE_KEY,
  STORAGE_KEY,
  VERSION,
  createState,
  ensureEntry,
  exportBackup,
  exportBackupCode,
  fromBase64,
  importBackup,
  importBackupCode,
  loadState,
  normalizeState,
  saveState,
  toBase64,
} from '../src/engine/storage.js'

function memoryStorage() {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    raw: map,
  }
}

const NOW = new Date('2026-12-09T10:00:00.000Z')

function seededState() {
  const state = createState(NOW)
  state.current = { num: 2 }
  state.orientation = 'black'
  state.cycle = { current: 2, startedAt: '2026-11-20T08:00:00.000Z' }
  state.exercises['1'] = {
    solvedInCycle: true,
    solvedClean: false,
    usedHint: false,
    usedSolution: true,
    errors: 2,
    timeMs: 65000,
    open: null,
  }
  state.exercises['2'] = {
    solvedInCycle: false,
    solvedClean: false,
    usedHint: false,
    usedSolution: false,
    errors: 1,
    timeMs: 0,
    open: { moves: ['f3f8', 'd6f8'], elapsedMs: 12000 },
  }
  state.history = [
    { cycle: 1, solved: 222, accuracy: 84, totalMs: 7200000, completedAt: '2026-11-20T07:00:00.000Z' },
  ]
  return state
}

describe('storage', () => {
  let storage
  beforeEach(() => {
    storage = memoryStorage()
  })

  it('starts fresh when nothing is stored', () => {
    const state = loadState(storage, NOW)
    expect(state.version).toBe(VERSION)
    expect(state.current.num).toBe(1)
    expect(state.cycle.current).toBe(1)
    expect(state.exercises).toEqual({})
    expect(state.history).toEqual([])
    expect(state.orientation).toBe('auto')
  })

  it('round-trips a full state through storage', () => {
    const state = seededState()
    expect(saveState(storage, state)).toBe(true)
    expect(storage.raw.has(STORAGE_KEY)).toBe(true)
    expect(loadState(storage, NOW)).toEqual(state)
  })

  it('recovers from malformed stored data instead of crashing', () => {
    storage.setItem(STORAGE_KEY, '{not json')
    expect(() => loadState(storage, NOW)).not.toThrow()
    expect(loadState(storage, NOW)).toEqual(createState(NOW))

    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 99, current: 'nope' }))
    expect(loadState(storage, NOW)).toEqual(createState(NOW))
  })

  it('creates an entry only once per exercise', () => {
    const state = createState(NOW)
    const entry = ensureEntry(state, 5)
    entry.errors = 3
    expect(ensureEntry(state, 5)).toBe(entry)
    expect(state.exercises['5'].errors).toBe(3)
  })

  it('exports a labelled backup and imports it back exactly (AC-6)', () => {
    const state = seededState()
    const text = exportBackup(state, NOW)
    const parsed = JSON.parse(text)
    expect(parsed.app).toBe(BACKUP_APP)
    expect(parsed.version).toBe(VERSION)
    expect(parsed.exportedAt).toBe(NOW.toISOString())

    const result = importBackup(text)
    expect(result.ok).toBe(true)
    expect(result.state).toEqual(state)
  })

  it('accepts a bare state payload too', () => {
    const state = seededState()
    const result = importBackup(JSON.stringify(state))
    expect(result).toEqual({ ok: true, state })
  })

  it('rejects corrupt JSON and non-trainer payloads without touching progress (AC-13)', () => {
    expect(importBackup('{"broken":').ok).toBe(false)
    expect(importBackup('null').ok).toBe(false)
    expect(importBackup('[]').ok).toBe(false)
    expect(importBackup('').ok).toBe(false)
    expect(importBackup(JSON.stringify({ version: 2 })).ok).toBe(false)
    expect(importBackup(JSON.stringify({ ...createState(NOW), current: { num: 999 } })).ok).toBe(
      false,
    )
    expect(importBackup(JSON.stringify({ ...createState(NOW), orientation: 'sideways' })).ok).toBe(
      false,
    )
  })

  it('rejects a state with a damaged exercise entry', () => {
    const state = createState(NOW)
    state.exercises['1'] = { solvedInCycle: 'yes' }
    expect(normalizeState(state)).toBeNull()

    const other = createState(NOW)
    other.exercises['1'] = { ...createExerciseEntryForTest(), open: { moves: ['e2e4'], elapsedMs: -1 } }
    expect(normalizeState(other)).toBeNull()
  })

  it('accepts only in-progress move lists that are a prefix of the solution (AC-13, AC-17)', () => {
    const bad = createState(NOW)
    bad.exercises['1'] = { ...createExerciseEntryForTest(), open: { moves: ['a1a8'], elapsedMs: 0 } }
    expect(normalizeState(bad)).toBeNull()
    expect(importBackup(JSON.stringify(bad)).ok).toBe(false)

    const good = createState(NOW)
    good.exercises['1'] = { ...createExerciseEntryForTest(), open: { moves: ['h8h2'], elapsedMs: 500 } }
    const result = importBackup(JSON.stringify(good))
    expect(result.ok).toBe(true)
    expect(result.state.exercises['1'].open).toEqual({ moves: ['h8h2'], elapsedMs: 500 })
  })

  it('keeps all progress and resets only the stale sequence on a dataset update (AC-17)', () => {
    const previous = seededState()
    previous.exercises['2'] = {
      ...previous.exercises['2'],
      open: { moves: ['f3f8', 'd6f8', 'd5d7'], elapsedMs: 9000 },
    }
    const raw = JSON.stringify(previous)
    storage.setItem(STORAGE_KEY, raw)

    const loaded = loadState(storage, NOW)

    expect(loaded.exercises['2']).toEqual({
      ...previous.exercises['2'],
      open: { moves: [], elapsedMs: 9000 },
    })
    expect(loaded.exercises['1']).toEqual(previous.exercises['1'])
    expect(loaded.cycle).toEqual(previous.cycle)
    expect(loaded.history).toEqual(previous.history)
    expect(loaded.current).toEqual(previous.current)
    expect(loaded.orientation).toBe('black')
    expect(storage.getItem(QUARANTINE_KEY)).toBe(raw)
  })

  it('does not quarantine a state that loads as-is', () => {
    saveState(storage, seededState())
    loadState(storage, NOW)
    expect(storage.getItem(QUARANTINE_KEY)).toBeNull()
  })

  it('quarantines a state it cannot use before starting fresh', () => {
    storage.setItem(STORAGE_KEY, '{not json')
    expect(loadState(storage, NOW)).toEqual(createState(NOW))
    expect(storage.getItem(QUARANTINE_KEY)).toBe('{not json')
  })

  it('encodes and decodes unicode backup codes', () => {
    const state = seededState()
    state.exercises['1'].open = { moves: [], elapsedMs: 0 }
    const text = exportBackup(state, NOW)
    const code = toBase64(text)
    expect(code).toMatch(/^[A-Za-z0-9+/=]+$/)
    expect(fromBase64(code)).toBe(text)

    const result = importBackupCode(code)
    expect(result.ok).toBe(true)
    expect(result.state).toEqual(state)
    expect(exportBackupCode(state, NOW)).toBe(code)
  })

  it('rejects a backup code that is not valid base64', () => {
    expect(importBackupCode('!!!not base64!!!').ok).toBe(false)
    expect(importBackupCode('').ok).toBe(false)
    expect(importBackupCode(toBase64('hello world')).error).toMatch(/backup/i)
  })
})

function createExerciseEntryForTest() {
  return {
    solvedInCycle: false,
    solvedClean: false,
    usedHint: false,
    usedSolution: false,
    errors: 0,
    timeMs: 0,
    open: null,
  }
}
