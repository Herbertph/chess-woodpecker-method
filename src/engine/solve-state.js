import { Chess } from 'chess.js'

export function uciToMove(uci) {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    ...(uci.length > 4 ? { promotion: uci[4] } : {}),
  }
}

/** Position after playing `uciMoves` from the exercise FEN. */
export function positionAfter(exercise, uciMoves = []) {
  const chess = new Chess(exercise.fen)
  for (const uci of uciMoves) chess.move(uciToMove(uci))
  return chess
}

export function currentFen(exercise, uciMoves = []) {
  return positionAfter(exercise, uciMoves).fen()
}

/** Legal destinations from `square`, with promotion pieces when relevant. */
export function legalTargets(exercise, uciMoves = [], square) {
  const chess = positionAfter(exercise, uciMoves)
  return chess.moves({ square, verbose: true }).map((move) => ({
    from: move.from,
    to: move.to,
    promotion: move.promotion ?? null,
  }))
}

/**
 * Classify a user attempt against the solution.
 * 'illegal' moves are not part of the game and never count as errors (AC-11).
 */
export function classifyUserMove(exercise, uciMoves, from, to, promotion = null) {
  const legal = legalTargets(exercise, uciMoves, from).find(
    (move) => move.to === to && (!move.promotion || move.promotion === promotion),
  )
  if (!legal) return 'illegal'

  const candidate = legal.from + legal.to + (legal.promotion ?? '')
  const expected = exercise.uci[uciMoves.length]
  return candidate === expected ? 'correct' : 'wrong'
}

/**
 * Apply a correct user move. The opponent's reply is returned for the caller to
 * play after its own animation delay. Call only after classifyUserMove says 'correct'.
 */
export function applyUserMove(exercise, uciMoves, from, to, promotion = null) {
  if (uciMoves.length >= exercise.uci.length) return null

  const legal = legalTargets(exercise, uciMoves, from).find(
    (move) => move.to === to && (!move.promotion || move.promotion === promotion),
  )
  if (!legal) return null

  const candidate = legal.from + legal.to + (legal.promotion ?? '')
  if (candidate !== exercise.uci[uciMoves.length]) return null

  const moves = [...uciMoves, candidate]
  // User moves sit at even indexes; the opponent answers every odd index.
  const replyUci =
    moves.length % 2 === 1 && moves.length < exercise.uci.length
      ? exercise.uci[moves.length]
      : null

  return {
    moves,
    reply: replyUci ? uciToMove(replyUci) : null,
    replyUci,
    done: moves.length >= exercise.uci.length,
  }
}

export function isComplete(exercise, uciMoves) {
  return exercise.uci.length > 0 && uciMoves.length >= exercise.uci.length
}

export function nextExpectedMove(exercise, uciMoves) {
  if (isComplete(exercise, uciMoves)) return null
  return exercise.uci[uciMoves.length] ?? null
}

/** Complete a restored mid-sequence list if a reply was never played. */
export function resumeMoves(exercise, uciMoves) {
  const moves = uciMoves.slice(0, exercise.uci.length)
  while (moves.length % 2 === 1 && moves.length < exercise.uci.length) {
    moves.push(exercise.uci[moves.length])
  }
  return moves
}

/** SAN list for the whole solution, generated from the authoritative UCI moves. */
export function fullSanLine(exercise) {
  const chess = new Chess(exercise.fen)
  const line = []
  for (const uci of exercise.uci) line.push(chess.move(uciToMove(uci)).san)
  return line
}

/** SAN for the moves already played. */
export function playedSanLine(exercise, uciMoves) {
  const chess = new Chess(exercise.fen)
  const line = []
  for (const uci of uciMoves) line.push(chess.move(uciToMove(uci)).san)
  return line
}

/** Next move rendered as SAN, for hints. */
export function sanForMove(exercise, uciMoves, uci) {
  if (!uci) return ''
  const chess = positionAfter(exercise, uciMoves)
  return chess.move(uciToMove(uci)).san
}

export function isCheckmate(exercise, uciMoves) {
  return positionAfter(exercise, uciMoves).isCheckmate()
}
