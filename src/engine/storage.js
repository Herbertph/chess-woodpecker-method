import { TOTAL, getExercise, isValidNum } from './exercises.js'

export const STORAGE_KEY = 'woodpecker-trainer/v1'
export const QUARANTINE_KEY = 'woodpecker-trainer/quarantine'
export const VERSION = 1
export const BACKUP_APP = 'woodpecker-trainer'

const ORIENTATIONS = ['auto', 'white', 'black']
const SQUARE_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/

export function createExerciseEntry() {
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

export function createState(now = new Date()) {
  return {
    version: VERSION,
    cycle: { current: 1, startedAt: now.toISOString() },
    exercises: {},
    history: [],
    current: { num: 1 },
    orientation: 'auto',
  }
}

/** Entry for `num`, created on first use. */
export function ensureEntry(state, num) {
  const key = String(num)
  if (!state.exercises[key]) state.exercises[key] = createExerciseEntry()
  return state.exercises[key]
}

export function entryOf(state, num) {
  return state.exercises[String(num)] ?? createExerciseEntry()
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCount(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function sanitizeOpen(open) {
  if (open === null || open === undefined) return null
  if (!isObject(open)) return undefined
  if (!Array.isArray(open.moves) || !open.moves.every((move) => typeof move === 'string' && SQUARE_RE.test(move))) {
    return undefined
  }
  if (!isCount(open.elapsedMs)) return undefined
  return { moves: [...open.moves], elapsedMs: open.elapsedMs }
}

/** A saved move list is valid only as a prefix of the exercise line (a reply may be missing). */
function isSolutionPrefix(num, moves) {
  const exercise = getExercise(num)
  if (!exercise || moves.length > exercise.uci.length) return false
  return moves.every((move, index) => move === exercise.uci[index])
}

function sanitizeEntry(value, num, { allowStaleOpen = false } = {}) {
  if (!isObject(value)) return null
  const flags = ['solvedInCycle', 'solvedClean', 'usedHint', 'usedSolution']
  for (const flag of flags) {
    if (typeof value[flag] !== 'boolean') return null
  }
  if (!isCount(value.errors) || !isCount(value.timeMs)) return null
  const open = sanitizeOpen(value.open)
  if (open === undefined) return null
  if (open && !isSolutionPrefix(num, open.moves) && !allowStaleOpen) return null
  return {
    solvedInCycle: value.solvedInCycle,
    solvedClean: value.solvedClean,
    usedHint: value.usedHint,
    usedSolution: value.usedSolution,
    errors: value.errors,
    timeMs: value.timeMs,
    open,
  }
}

/**
 * Validate and normalize a stored/imported state object.
 * Returns a clean copy, or null when the shape is not a trainer state.
 */
export function normalizeState(value) {
  return normalizeStateValue(value)
}

function normalizeStateValue(value, options = {}) {
  if (!isObject(value)) return null
  if (value.version !== VERSION) return null

  const cycle = value.cycle
  if (!isObject(cycle)) return null
  if (!Number.isInteger(cycle.current) || cycle.current < 1) return null
  if (typeof cycle.startedAt !== 'string' || Number.isNaN(Date.parse(cycle.startedAt))) return null

  const current = value.current
  if (!isObject(current) || !isValidNum(current.num)) return null

  const orientation = ORIENTATIONS.includes(value.orientation) ? value.orientation : null
  if (!orientation) return null

  if (!Array.isArray(value.history)) return null
  const history = value.history.map((item) => {
    if (!isObject(item)) return null
    if (!Number.isInteger(item.cycle) || item.cycle < 1) return null
    if (!isCount(item.solved) || !isCount(item.accuracy) || !isCount(item.totalMs)) return null
    if (typeof item.completedAt !== 'string' || Number.isNaN(Date.parse(item.completedAt))) return null
    return {
      cycle: item.cycle,
      solved: item.solved,
      accuracy: item.accuracy,
      totalMs: item.totalMs,
      completedAt: item.completedAt,
    }
  })
  if (history.includes(null)) return null

  if (!isObject(value.exercises)) return null
  const exercises = {}
  for (const [key, rawEntry] of Object.entries(value.exercises)) {
    if (!isValidNum(key)) return null
    const entry = sanitizeEntry(rawEntry, Number(key), options)
    if (!entry) return null
    exercises[String(Number(key))] = entry
  }

  return {
    version: VERSION,
    cycle: { current: cycle.current, startedAt: cycle.startedAt },
    exercises,
    history,
    current: { num: Number(current.num) },
    orientation,
  }
}

/**
 * Reset only the in-progress move sequences that no longer fit the current
 * solution (a dataset update). Everything else in the state is kept.
 * Returns true when at least one sequence was reset.
 */
export function resetStaleSessions(state) {
  let reset = false
  for (const [key, entry] of Object.entries(state.exercises)) {
    if (entry.open && !isSolutionPrefix(Number(key), entry.open.moves)) {
      entry.open = { moves: [], elapsedMs: entry.open.elapsedMs }
      reset = true
    }
  }
  return reset
}

function quarantine(storage, raw) {
  try {
    storage.setItem(QUARANTINE_KEY, raw)
  } catch {
    // Quarantine is best effort; never block loading progress on it.
  }
}

/**
 * Load state from a Storage-like object. Malformed data never throws; it starts
 * fresh. A stored sequence that no longer matches the dataset is reset, and the
 * previous raw state is quarantined before anything is changed (FR-10, AC-17).
 */
export function loadState(storage, now = new Date()) {
  let raw = null
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return createState(now)
  }
  if (!raw) return createState(now)

  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    quarantine(storage, raw)
    return createState(now)
  }

  const clean = normalizeState(parsed)
  if (clean) return clean

  const repaired = normalizeStateValue(parsed, { allowStaleOpen: true })
  if (!repaired) {
    quarantine(storage, raw)
    return createState(now)
  }

  if (resetStaleSessions(repaired)) quarantine(storage, raw)
  return repaired
}

/** Save synchronously. Returns false when storage rejects the write (quota, private mode). */
export function saveState(storage, state) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function clearState(storage, now = new Date()) {
  const state = createState(now)
  saveState(storage, state)
  return state
}

/** Full backup payload as JSON text. */
export function exportBackup(state, now = new Date()) {
  return JSON.stringify(
    { app: BACKUP_APP, version: VERSION, exportedAt: now.toISOString(), state },
    null,
    2,
  )
}

/** Parse and validate a backup payload. Accepts the wrapped export or a bare state. */
export function importBackup(text) {
  const raw = String(text ?? '').trim()
  if (!raw) return { ok: false, error: 'The backup is empty.' }

  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'That is not a valid backup.' }
  }

  const candidate = isObject(parsed) && isObject(parsed.state) ? parsed.state : parsed
  const state = normalizeState(candidate)
  if (!state) return { ok: false, error: 'That is not a Woodpecker trainer backup.' }
  return { ok: true, state }
}

export function toBase64(text) {
  const bytes = new TextEncoder().encode(String(text))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function fromBase64(code) {
  const clean = String(code ?? '').replace(/\s+/g, '')
  if (!clean) return ''
  const binary = atob(clean)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function exportBackupCode(state, now = new Date()) {
  return toBase64(exportBackup(state, now))
}

export function importBackupCode(code) {
  let text
  try {
    text = fromBase64(code)
  } catch {
    return { ok: false, error: 'That backup code is not valid base64.' }
  }
  return importBackup(text)
}

