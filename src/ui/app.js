import './styles.css'
import { Chess } from 'chess.js'
import { TOTAL, getExercise, isNoSolutionExercise, isValidNum } from '../engine/exercises.js'
import {
  applyUserMove,
  classifyUserMove,
  currentFen,
  isCheckmate,
  isComplete,
  legalTargets,
  nextExpectedMove,
  playedSanLine,
  resumeMoves,
  sanForMove,
} from '../engine/solve-state.js'
import {
  clearState,
  createExerciseEntry,
  exportBackup,
  exportBackupCode,
  importBackup,
  importBackupCode,
  loadState,
  saveState,
} from '../engine/storage.js'
import { cycleStats, formatDuration } from '../engine/stats.js'
import { closeCycle, dailyQuota, shouldRollover } from '../engine/cycles.js'
import { createClock } from '../engine/clock.js'
import { renderBoard, resolvedOrientation } from './board.js'
import { MOVE_DELAY, wait } from './effects.js'

const PIECE_LABEL = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }
const WRONG_MOVE_MS = 800
const SETTINGS_TICK_MS = 5000

const SHELL = `
  <div class="app">
    <header class="hud">
      <div class="hud__top">
        <p class="hud__eyebrow">Exercise <strong id="exercise-num">1</strong> <span class="muted">of ${TOTAL}</span></p>
        <button type="button" id="open-settings" class="btn btn--ghost" aria-label="Settings" aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <path fill="currentColor" d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 6a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z"/>
            <path fill="currentColor" d="M10.6 2h2.8l.5 2.3 1.6.9 2.2-.9 2 2-1 2.2.9 1.6 2.4.5v2.8l-2.4.5-.9 1.6 1 2.2-2 2-2.2-1-1.6.9-.5 2.3h-2.8l-.5-2.3-1.6-.9-2.2 1-2-2 1-2.2-.9-1.6L2 13.4v-2.8l2.3-.5.9-1.6-1-2.2 2-2 2.3 1 1.6-.9.5-2.3Zm1.4 2-.3 1.6a6 6 0 0 0-2 1.1l-1.5-.7-1 1 .7 1.5a6 6 0 0 0-1.1 2L5.2 11v1.4l1.6.3a6 6 0 0 0 1.1 2l-.7 1.5 1 1 1.5-.7a6 6 0 0 0 2 1.1l.3 1.6h1.4l.3-1.6a6 6 0 0 0 2-1.1l1.5.7 1-1-.7-1.5a6 6 0 0 0 1.1-2l1.6-.3V11l-1.6-.3a6 6 0 0 0-1.1-2l.7-1.5-1-1-1.5.7a6 6 0 0 0-2-1.1L13.4 4h-1.4Z"/>
          </svg>
        </button>
      </div>
      <h1 id="exercise-title" class="hud__title">Loading…</h1>
      <dl class="hud__stats">
        <div><dt>Cycle</dt><dd id="stat-cycle">1</dd></div>
        <div><dt>Solved</dt><dd id="stat-solved">0 / ${TOTAL}</dd></div>
        <div><dt>Accuracy</dt><dd id="stat-accuracy">—</dd></div>
        <div><dt>Time</dt><dd id="stat-time">0:00</dd></div>
        <div><dt>Errors</dt><dd id="stat-errors">0</dd></div>
      </dl>
      <p class="hud__quota" id="quota"></p>
    </header>

    <main class="stage">
      <div class="board-frame">
        <div id="board" class="board" role="group" aria-label="Chess board"></div>
      </div>
      <p id="status" class="status" role="status"></p>
      <p id="note" class="note" lang="pt-BR" hidden></p>
      <p id="feedback" class="feedback" aria-live="polite"></p>
      <div id="promotion" class="promotion" hidden></div>
      <div class="controls">
        <button type="button" id="flip" class="btn">Flip board</button>
        <button type="button" id="hint" class="btn">Hint</button>
        <button type="button" id="solution" class="btn">Solution</button>
        <button type="button" id="mark-read" class="btn btn--primary" hidden>Mark as read</button>
        <button type="button" id="prev" class="btn">Previous</button>
        <button type="button" id="next" class="btn btn--primary">Next</button>
      </div>
      <form id="jump-form" class="jump" novalidate>
        <label for="jump-input">Go to exercise</label>
        <input id="jump-input" name="jump" type="number" inputmode="numeric" min="1" max="${TOTAL}" step="1" autocomplete="off" />
        <button type="submit" class="btn">Go</button>
      </form>
      <p id="jump-error" class="error" role="alert"></p>
      <section class="moves" aria-label="Moves played">
        <h2 class="moves__title">Moves</h2>
        <ol id="move-list" class="moves__list"></ol>
      </section>
    </main>
  </div>

  <dialog id="settings" class="settings" aria-labelledby="settings-title">
    <div class="settings__head">
      <h2 id="settings-title">Settings</h2>
      <button type="button" id="close-settings" class="btn btn--ghost" aria-label="Close settings">Close</button>
    </div>

    <section class="settings__section">
      <h3>Backup</h3>
      <p class="settings__copy">Progress lives in this browser only. Download a copy before clearing it or switching devices.</p>
      <div class="row">
        <button type="button" id="download-backup" class="btn">Download backup</button>
        <button type="button" id="make-code" class="btn">Create backup code</button>
      </div>
      <label class="label" for="backup-code">Backup code</label>
      <textarea id="backup-code" class="code" rows="4" readonly spellcheck="false"></textarea>
    </section>

    <section class="settings__section">
      <h3>Restore</h3>
      <label class="label" for="restore-file">Backup file</label>
      <input id="restore-file" type="file" accept=".json,application/json,text/plain" />
      <label class="label" for="restore-code">Or paste a backup code</label>
      <textarea id="restore-code" class="code" rows="4" spellcheck="false"></textarea>
      <button type="button" id="restore-code-btn" class="btn">Restore from code</button>
      <p id="restore-message" class="message" role="alert"></p>
    </section>

    <section class="settings__section">
      <h3>Cycle history</h3>
      <ol id="history-list" class="history"></ol>
    </section>

    <section class="settings__section settings__section--danger">
      <h3>Progress</h3>
      <p class="settings__copy">Clearing removes every cycle and exercise from this browser.</p>
      <button type="button" id="clear-progress" class="btn btn--danger">Clear progress</button>
      <div id="clear-confirm" class="confirm" hidden>
        <p>This deletes all progress on this device. Continue?</p>
        <div class="row">
          <button type="button" id="clear-confirm-yes" class="btn btn--danger">Yes, clear progress</button>
          <button type="button" id="clear-cancel" class="btn">Cancel</button>
        </div>
      </div>
    </section>
  </dialog>
`

const els = {}
let state = null
let exercise = null
let entry = null
let moves = []
let clock = null
let selected = null
let hint = null
let wrongSquare = null
let feedback = { tone: 'info', text: '' }
let busy = false
let animateSquare = null
let playback = 0
let moveToken = 0
let wrongTimer = null
let dragFrom = null
let ignoreClickUntil = 0
let tickCount = 0
let boardFocus = null
let boardOrientation = 'white'

function $(id) {
  return document.getElementById(id)
}

function buildShell() {
  document.body.insertAdjacentHTML('afterbegin', SHELL)
  for (const id of [
    'exercise-num', 'exercise-title', 'stat-cycle', 'stat-solved', 'stat-accuracy', 'stat-time',
    'stat-errors', 'quota', 'board', 'status', 'note', 'feedback', 'promotion', 'flip', 'hint',
    'solution', 'mark-read', 'prev', 'next', 'jump-form', 'jump-input', 'jump-error', 'move-list',
    'open-settings', 'settings', 'close-settings', 'download-backup', 'make-code', 'backup-code',
    'restore-file', 'restore-code', 'restore-code-btn', 'restore-message', 'history-list',
    'clear-progress', 'clear-confirm', 'clear-confirm-yes', 'clear-cancel',
  ]) {
    els[id.replaceAll('-', '_')] = $(id)
  }
}

function displayFen() {
  if (!exercise) return '8/8/8/8/8/8/8/8 w - - 0 1'
  if (isNoSolutionExercise(exercise)) return exercise.fen
  return currentFen(exercise, moves)
}

function sideToMove() {
  return new Chess(displayFen()).turn()
}

function persist() {
  if (!state) return
  if (exercise && entry?.open && clock) entry.open.elapsedMs = clock.elapsedMs()
  saveState(window.localStorage, state)
}

function pauseCurrentClock() {
  if (!exercise || !entry || !clock) return
  if (entry.open) entry.open.elapsedMs = clock.elapsedMs()
  clock.pause()
}

function resumeNum(fromNum) {
  let num = fromNum
  while (num < TOTAL) {
    const stored = state.exercises[String(num)]
    if (!stored?.solvedInCycle) break
    num += 1
  }
  return num
}

function openExercise(num, { keepOrientation = false } = {}) {
  playback += 1
  moveToken += 1
  clearTimeout(wrongTimer)
  pauseCurrentClock()

  const next = getExercise(num)
  if (!next) return

  const sideChanged = exercise !== null && exercise.side !== next.side
  exercise = next
  state.current = { num: next.num }
  if (!keepOrientation && state.orientation !== 'auto' && sideChanged) state.orientation = 'auto'
  // Auto-orientation is resolved once, from the starting FEN, and pinned for the
  // whole line: later positions must not flip the board mid-exercise (AC-7).
  boardOrientation = resolvedOrientation(new Chess(next.fen).turn(), state.orientation)

  entry = state.exercises[String(next.num)] ?? (state.exercises[String(next.num)] = createExerciseEntry())
  if (!entry.open && !entry.solvedInCycle) entry.open = { moves: [], elapsedMs: 0 }
  moves = entry.open ? resumeMoves(next, entry.open.moves) : []
  if (entry.open) {
    entry.open.moves = moves
    clock = createClock({
      initialMs: entry.open.elapsedMs,
      isVisible: () => document.visibilityState === 'visible',
    })
    clock.resume()
  } else {
    clock = createClock({ isVisible: () => document.visibilityState === 'visible' })
  }

  selected = null
  hint = null
  wrongSquare = null
  animateSquare = null
  busy = false
  boardFocus = null
  feedback =
    !isNoSolutionExercise(next) && entry.solvedInCycle
      ? { tone: 'success', text: 'Solved in this cycle.' }
      : { tone: 'info', text: '' }

  els.jump_input.value = ''
  els.jump_error.textContent = ''
  els.promotion.hidden = true
  els.promotion.replaceChildren()

  persist()
  render()
}

/* ---------------------------------------------------------------- render -- */

function updateTimeLabel() {
  if (!exercise || !entry) return
  els.stat_time.textContent = formatDuration(entry.timeMs + (entry.open && clock ? clock.elapsedMs() : 0))
}

function renderHeader() {
  const stats = cycleStats(state)
  const quota = dailyQuota(state)
  els.exercise_num.textContent = String(exercise.num)
  els.exercise_title.textContent = exercise.title
  els.stat_cycle.textContent = String(state.cycle.current)
  els.stat_solved.textContent = `${stats.solved} / ${stats.total}`
  els.stat_accuracy.textContent = stats.solved === 0 ? '—' : `${stats.accuracy}%`
  els.stat_errors.textContent = String(entry.errors)
  els.stat_errors.classList.toggle('is-alert', entry.errors > 0)
  els.quota.textContent = `Today: exercises ${quota.start}–${quota.end} of cycle ${quota.cycle}`
  updateTimeLabel()
}

function renderStage() {
  const fen = displayFen()
  const side = new Chess(fen).turn()
  const targets = selected ? legalTargets(exercise, moves, selected) : []
  const solved = entry.solvedInCycle
  const interactive = !busy && !solved && !isNoSolutionExercise(exercise)
  // The board is rebuilt on every render, so remember where keyboard focus was.
  const focused = document.activeElement
  const hadBoardFocus = els.board.contains(focused)
  const previousSquare = hadBoardFocus ? focused.dataset.square : null

  renderBoard(els.board, {
    fen,
    sideToMove: side,
    orientation: boardOrientation,
    selected,
    targets,
    hint,
    lastMove: moves.length ? moves[moves.length - 1] : null,
    wrongSquare,
    animateSquare,
    interactive,
    focusSquare: selected ?? previousSquare ?? boardFocus,
  })
  els.board.setAttribute('aria-busy', String(busy))

  if (hadBoardFocus) {
    const wanted = selected ?? previousSquare ?? boardFocus
    els.board.querySelector(`[data-square="${wanted}"]`)?.focus({ preventScroll: true })
  }

  if (isNoSolutionExercise(exercise)) {
    els.note.textContent = exercise.note
    els.note.hidden = exercise.note.length === 0
  } else {
    els.note.hidden = true
  }

  if (solved) {
    els.status.textContent = 'Solved in this cycle. Continue with Next.'
  } else if (isNoSolutionExercise(exercise)) {
    els.status.textContent = 'No board solution · mark as read to finish.'
  } else if (busy) {
    els.status.textContent = 'Playing the line…'
  } else {
    const remaining = Math.ceil((exercise.uci.length - moves.length) / 2)
    const sideName = side === 'w' ? 'White' : 'Black'
    els.status.textContent = `${sideName} to move · ${remaining} move${remaining === 1 ? '' : 's'} to play`
  }
}

function renderControls() {
  const noSolution = isNoSolutionExercise(exercise)
  const solved = entry.solvedInCycle
  els.hint.hidden = noSolution
  els.solution.hidden = noSolution
  els.mark_read.hidden = !noSolution
  els.hint.disabled = busy || solved
  els.solution.disabled = busy || solved
  els.mark_read.disabled = busy || solved
  els.prev.disabled = exercise.num === 1
  els.next.disabled = false
}

function renderMoves() {
  const list = els.move_list
  list.replaceChildren()
  if (isNoSolutionExercise(exercise) || moves.length === 0) {
    const empty = document.createElement('li')
    empty.className = 'moves__empty'
    empty.textContent = isNoSolutionExercise(exercise) ? 'No solution to show.' : 'No moves yet.'
    list.append(empty)
    return
  }
  const sans = playedSanLine(exercise, moves)
  for (let index = 0; index < sans.length; index += 2) {
    const item = document.createElement('li')
    const number = index / 2 + 1
    item.textContent = sans[index + 1]
      ? `${number}. ${sans[index]} ${sans[index + 1]}`
      : `${number}. ${sans[index]}`
    list.append(item)
  }
}

function renderFeedback() {
  els.feedback.textContent = feedback.text
  els.feedback.dataset.tone = feedback.tone
  els.feedback.setAttribute('aria-live', feedback.tone === 'error' ? 'assertive' : 'polite')
}

function renderSettingsStats() {
  els.history_list.replaceChildren()
  if (state.history.length === 0) {
    const empty = document.createElement('li')
    empty.className = 'history__empty'
    empty.textContent = 'No finished cycles yet.'
    els.history_list.append(empty)
    return
  }
  for (const cycle of state.history) {
    const item = document.createElement('li')
    item.textContent = `Cycle ${cycle.cycle} — ${cycle.solved}/${TOTAL} solved · ${cycle.accuracy}% clean · ${formatDuration(cycle.totalMs)}`
    els.history_list.append(item)
  }
}

function render() {
  if (!exercise) return
  renderHeader()
  renderStage()
  renderControls()
  renderMoves()
  renderFeedback()
  renderSettingsStats()
}

/* ------------------------------------------------------------- gameplay -- */

function registerError(square) {
  entry.errors += 1
  if (!entry.open) entry.open = { moves: [], elapsedMs: 0 }
  entry.open.moves = moves
  wrongSquare = square
  selected = null
  feedback = { tone: 'error', text: 'Wrong move. That is not the solution.' }
  persist()
  render()
  clearTimeout(wrongTimer)
  wrongTimer = setTimeout(() => {
    wrongSquare = null
    renderStage()
  }, WRONG_MOVE_MS)
}

function completeExercise({ byReading = false } = {}) {
  if (!entry || entry.solvedInCycle) return
  const elapsed = entry.open && clock ? clock.elapsedMs() : 0
  entry.solvedInCycle = true
  entry.solvedClean = byReading
    ? true
    : entry.errors === 0 && !entry.usedHint && !entry.usedSolution
  entry.timeMs += Math.max(0, elapsed)
  entry.open = null
  clock?.pause()
  clock?.reset(0)
  hint = null
  selected = null
  busy = false
  const mate = !byReading && isCheckmate(exercise, moves)
  const text = !entry.solvedClean
    ? 'Solved with help.'
    : mate
      ? 'Solved. Checkmate.'
      : 'Solved.'
  feedback = { tone: 'success', text }
  persist()
  render()
}

function showPromotionPicker(from, to, options) {
  els.promotion.replaceChildren()
  for (const promotion of options) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'btn'
    button.textContent = PIECE_LABEL[promotion] ?? promotion
    button.addEventListener(
      'click',
      () => {
        els.promotion.hidden = true
        els.promotion.replaceChildren()
        commitMove(from, to, promotion)
        els.board.querySelector(`[data-square="${to}"]`)?.focus({ preventScroll: true })
      },
      { once: true },
    )
    els.promotion.append(button)
  }
  els.promotion.hidden = false
  selected = null
  renderStage()
  els.promotion.querySelector('button')?.focus()
}

async function commitMove(from, to, promotion = null) {
  if (!exercise || busy || entry.solvedInCycle || isNoSolutionExercise(exercise)) return
  selected = null

  const verdict = classifyUserMove(exercise, moves, from, to, promotion)
  if (verdict === 'illegal') {
    renderStage()
    return
  }
  if (verdict === 'wrong') {
    registerError(to)
    return
  }

  const step = applyUserMove(exercise, moves, from, to, promotion)
  if (!step) {
    renderStage()
    return
  }

  const token = ++moveToken
  moves = step.moves
  entry.open.moves = moves
  hint = null
  wrongSquare = null
  animateSquare = moves[moves.length - 1].slice(2, 4)
  persist()
  render()

  if (step.replyUci) {
    busy = true
    renderStage()
    renderControls()
    await wait(MOVE_DELAY)
    if (token !== moveToken) return
    moves = [...moves, step.replyUci]
    entry.open.moves = moves
    animateSquare = step.replyUci.slice(2, 4)
    busy = false
    persist()
    render()
  }

  if (isComplete(exercise, moves)) completeExercise()
}

function handleSquare(square) {
  if (!exercise || busy || entry.solvedInCycle || isNoSolutionExercise(exercise)) return
  const side = sideToMove()
  const chess = new Chess(displayFen())
  const piece = chess.get(square)

  if (selected) {
    if (square === selected) {
      selected = null
      renderStage()
      return
    }
    if (piece && piece.color === side) {
      selected = square
      renderStage()
      return
    }
    tryMove(selected, square)
    return
  }

  if (piece && piece.color === side) {
    selected = square
    renderStage()
  }
}

function tryMove(from, to) {
  if (!exercise || busy || entry.solvedInCycle || isNoSolutionExercise(exercise)) return
  const options = legalTargets(exercise, moves, from).filter((target) => target.to === to)
  if (options.length === 0) {
    selected = null
    renderStage()
    return
  }
  const promotions = [...new Set(options.map((target) => target.promotion).filter(Boolean))]
  if (promotions.length > 1) {
    showPromotionPicker(from, to, promotions)
    return
  }
  commitMove(from, to, promotions[0] ?? null)
}

function useHint() {
  if (!exercise || busy || entry.solvedInCycle || isNoSolutionExercise(exercise)) return
  const uci = nextExpectedMove(exercise, moves)
  if (!uci) return
  hint = { from: uci.slice(0, 2), to: uci.slice(2, 4) }
  entry.usedHint = true
  entry.solvedClean = false
  feedback = { tone: 'hint', text: `Next move: ${sanForMove(exercise, moves, uci)}` }
  persist()
  render()
}

async function useSolution() {
  if (!exercise || busy || entry.solvedInCycle || isNoSolutionExercise(exercise)) return
  if (isComplete(exercise, moves)) return

  const token = ++playback
  busy = true
  entry.usedSolution = true
  entry.solvedClean = false
  hint = null
  selected = null
  feedback = { tone: 'info', text: '' }
  persist()
  render()

  while (moves.length < exercise.uci.length) {
    await wait(MOVE_DELAY)
    if (token !== playback) return
    const uci = exercise.uci[moves.length]
    moves = [...moves, uci]
    entry.open.moves = moves
    animateSquare = uci.slice(2, 4)
    persist()
    render()
  }

  busy = false
  if (isComplete(exercise, moves)) completeExercise()
}

function goNext() {
  if (!exercise) return
  if (shouldRollover(state)) {
    const closed = state.cycle.current
    state = closeCycle(state)
    saveState(window.localStorage, state)
    exercise = null
    entry = null
    clock = null
    moves = []
    openExercise(1)
    feedback = { tone: 'success', text: `Cycle ${closed} complete. Cycle ${state.cycle.current} started.` }
    render()
    return
  }
  if (state.current.num === TOTAL) {
    feedback = { tone: 'error', text: `Finish exercise ${TOTAL} to close this cycle.` }
    render()
    return
  }
  openExercise(state.current.num + 1)
}

function goPrev() {
  if (!exercise || state.current.num <= 1) return
  openExercise(state.current.num - 1)
}

function flip() {
  if (!exercise) return
  boardOrientation = boardOrientation === 'white' ? 'black' : 'white'
  state.orientation = boardOrientation
  persist()
  renderStage()
}

function markAsRead() {
  if (!exercise || busy || !isNoSolutionExercise(exercise)) return
  completeExercise({ byReading: true })
}

/* --------------------------------------------------------------- backup -- */

function showRestoreMessage(text, tone) {
  els.restore_message.textContent = text
  els.restore_message.dataset.tone = tone
}

function applyImportedState(imported) {
  state = imported
  saveState(window.localStorage, state)
  exercise = null
  entry = null
  clock = null
  moves = []
  openExercise(state.current.num)
  els.settings.close()
  feedback = { tone: 'success', text: 'Progress restored.' }
  render()
}

function downloadBackup() {
  persist()
  const blob = new Blob([exportBackup(state)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `woodpecker-progress-${new Date().toISOString().slice(0, 10)}.json`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function makeBackupCode() {
  persist()
  els.backup_code.value = exportBackupCode(state)
  els.backup_code.focus()
  els.backup_code.select()
}

function restoreFromFile() {
  const file = els.restore_file.files?.[0]
  if (!file) return
  file
    .text()
    .then((text) => {
      const result = importBackup(text)
      if (!result.ok) {
        showRestoreMessage(result.error, 'error')
        return
      }
      showRestoreMessage('', 'info')
      applyImportedState(result.state)
    })
    .catch(() => showRestoreMessage('That file could not be read.', 'error'))
    .finally(() => {
      els.restore_file.value = ''
    })
}

function restoreFromCode() {
  const result = importBackupCode(els.restore_code.value)
  if (!result.ok) {
    showRestoreMessage(result.error, 'error')
    return
  }
  showRestoreMessage('', 'info')
  els.restore_code.value = ''
  applyImportedState(result.state)
}

/* ----------------------------------------------------------------- init -- */

function handleBoardClick(event) {
  if (Date.now() < ignoreClickUntil) return
  const square = event.target.closest('[data-square]')
  if (!square) return
  handleSquare(square.dataset.square)
}

/** Arrow keys move between squares (reading order matches the drawn grid). */
function handleBoardKeydown(event) {
  const square = event.target.closest('[data-square]')
  if (!square) return
  const delta = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[event.key]
  if (!delta) return
  const buttons = [...els.board.querySelectorAll('[data-square]')]
  const index = buttons.indexOf(square)
  const nextIndex = index + delta
  if (index < 0 || nextIndex < 0 || nextIndex >= buttons.length) return
  if (delta === -1 && index % 8 === 0) return
  if (delta === 1 && index % 8 === 7) return
  event.preventDefault()
  const next = buttons[nextIndex]
  square.tabIndex = -1
  next.tabIndex = 0
  boardFocus = next.dataset.square
  next.focus({ preventScroll: true })
}

function handlePointerDown(event) {
  const square = event.target.closest('[data-square]')
  dragFrom = square ? square.dataset.square : null
}

function handlePointerUp(event) {
  if (!dragFrom) return
  const from = dragFrom
  dragFrom = null
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-square]')
  if (!target || target.dataset.square === from) return
  ignoreClickUntil = Date.now() + 350
  tryMove(from, target.dataset.square)
}

function handleVisibility() {
  if (!clock) return
  if (document.visibilityState === 'visible') {
    if (!entry?.open) return
    clock.resume()
    updateTimeLabel()
  } else {
    clock.pause()
    persist()
    updateTimeLabel()
  }
}

function tick() {
  if (!exercise) return
  updateTimeLabel()
  tickCount += 1
  if (tickCount % SETTINGS_TICK_MS === 0 && entry?.open) persist()
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}

function bindEvents() {
  els.board.addEventListener('click', handleBoardClick)
  els.board.addEventListener('keydown', handleBoardKeydown)
  els.board.addEventListener('focusin', (event) => {
    const square = event.target.closest('[data-square]')
    if (square) boardFocus = square.dataset.square
  })
  els.board.addEventListener('pointerdown', handlePointerDown)
  els.board.addEventListener('pointerup', handlePointerUp)
  $('flip').addEventListener('click', flip)
  $('hint').addEventListener('click', useHint)
  $('solution').addEventListener('click', useSolution)
  $('mark-read').addEventListener('click', markAsRead)
  $('prev').addEventListener('click', goPrev)
  $('next').addEventListener('click', goNext)
  $('jump-form').addEventListener('submit', (event) => {
    event.preventDefault()
    const value = els.jump_input.value.trim()
    if (!isValidNum(value)) {
      els.jump_error.textContent = `Enter a whole number from 1 to ${TOTAL}.`
      return
    }
    els.jump_error.textContent = ''
    openExercise(Number(value))
    els.jump_input.blur()
  })

  $('open-settings').addEventListener('click', () => {
    renderSettingsStats()
    els.settings.showModal()
  })
  $('close-settings').addEventListener('click', () => els.settings.close())
  $('download-backup').addEventListener('click', downloadBackup)
  $('make-code').addEventListener('click', makeBackupCode)
  $('restore-file').addEventListener('change', restoreFromFile)
  $('restore-code-btn').addEventListener('click', restoreFromCode)

  $('clear-progress').addEventListener('click', () => {
    $('clear-confirm').hidden = false
    $('clear-progress').hidden = true
    $('clear-cancel').focus()
  })
  $('clear-cancel').addEventListener('click', () => {
    $('clear-confirm').hidden = true
    $('clear-progress').hidden = false
    $('clear-progress').focus()
  })
  $('clear-confirm-yes').addEventListener('click', () => {
    state = clearState(window.localStorage)
    exercise = null
    entry = null
    clock = null
    moves = []
    $('clear-confirm').hidden = true
    $('clear-progress').hidden = false
    els.settings.close()
    openExercise(1)
    feedback = { tone: 'success', text: 'Progress cleared.' }
    render()
  })

  document.addEventListener('visibilitychange', handleVisibility)
  window.addEventListener('pagehide', () => {
    clock?.pause()
    persist()
  })
}

function init() {
  buildShell()
  bindEvents()

  state = loadState(window.localStorage)
  const previous = getExercise(state.current.num)
  const num = resumeNum(state.current.num)
  if (previous && num !== previous.num && getExercise(num)?.side !== previous.side) {
    state.orientation = 'auto'
  }
  state.current = { num }
  saveState(window.localStorage, state)

  openExercise(num)
  setInterval(tick, 1000)
  registerServiceWorker()
}

init()
