import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import {
  applyUserMove,
  classifyUserMove,
  currentFen,
  fullSanLine,
  isCheckmate,
  isComplete,
  legalTargets,
  nextExpectedMove,
  playedSanLine,
  positionAfter,
  resumeMoves,
  sanForMove,
  uciToMove,
} from '../src/engine/solve-state.js'
import { EXERCISES, getExercise } from '../src/engine/exercises.js'

const exercise1 = getExercise(1) // black to move: Rxh2+ Kxh2 Rh8#
const exercise11 = getExercise(11) // no solution

describe('solve-state', () => {
  it('starts from the exercise FEN with the side to move', () => {
    const chess = positionAfter(exercise1)
    expect(chess.fen()).toBe(exercise1.fen)
    expect(chess.turn()).toBe('b')
  })

  it('uses UCI strings for the position history', () => {
    expect(uciToMove('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' })
    expect(uciToMove('h8h2')).toEqual({ from: 'h8', to: 'h2' })
    const expected = new Chess(exercise1.fen)
    expected.move('h8h2')
    expected.move('h1h2')
    expect(currentFen(exercise1, ['h8h2', 'h1h2'])).toBe(expected.fen())
  })

  it('accepts only the exact solution move', () => {
    expect(classifyUserMove(exercise1, [], 'h8', 'h2')).toBe('correct')
  })

  it('classifies legal-but-wrong moves as wrong', () => {
    expect(classifyUserMove(exercise1, [], 'a8', 'a7')).toBe('wrong')
    // a legal move by the wrong piece, still wrong
    expect(classifyUserMove(exercise1, [], 'g7', 'g8')).toBe('wrong')
  })

  it('classifies illegal moves as illegal and never as wrong (AC-11)', () => {
    // b7 pawn is blocked by the bishop on b6
    expect(classifyUserMove(exercise1, [], 'b7', 'b5')).toBe('illegal')
    // empty square as origin
    expect(classifyUserMove(exercise1, [], 'a7', 'a6')).toBe('illegal')
  })

  it('offers the legal destinations of a piece for the selection UI', () => {
    const targets = legalTargets(exercise1, [], 'h8').map((move) => move.to)
    expect(targets).toContain('h2')
    expect(targets).not.toContain('g2')
  })

  it('reports the opponent reply for the caller to play automatically', () => {
    const step = applyUserMove(exercise1, [], 'h8', 'h2')
    expect(step).not.toBeNull()
    expect(step.moves).toEqual(['h8h2'])
    expect(step.reply).toEqual({ from: 'h1', to: 'h2' })
    expect(step.replyUci).toBe('h1h2')
    expect(step.done).toBe(false)
  })

  it('completes the line on the last move and detects mate', () => {
    const step = applyUserMove(exercise1, ['h8h2', 'h1h2'], 'a8', 'h8')
    expect(step.moves).toEqual(['h8h2', 'h1h2', 'a8h8'])
    expect(step.reply).toBeNull()
    expect(step.done).toBe(true)
    expect(isComplete(exercise1, step.moves)).toBe(true)
    expect(isCheckmate(exercise1, step.moves)).toBe(true)
  })

  it('also reports a closing opponent reply when the line ends on it', () => {
    // Dataset-independent: pick any even-length line, whose last move is the reply.
    const evenExercise = EXERCISES.find((item) => item.uci.length > 0 && item.uci.length % 2 === 0)
    const played = evenExercise.uci.slice(0, -2)
    const lastUserMove = evenExercise.uci.at(-2)
    const closingReply = evenExercise.uci.at(-1)
    const promotion = lastUserMove.length > 4 ? lastUserMove[4] : null

    const step = applyUserMove(
      evenExercise,
      played,
      lastUserMove.slice(0, 2),
      lastUserMove.slice(2, 4),
      promotion,
    )
    expect(step.replyUci).toBe(closingReply)
    expect(step.moves).toHaveLength(evenExercise.uci.length - 1)
    expect(isComplete(evenExercise, [...step.moves, step.replyUci])).toBe(true)
  })

  it('exposes the next expected move and its SAN for hints', () => {
    expect(nextExpectedMove(exercise1, [])).toBe('h8h2')
    expect(sanForMove(exercise1, [], 'h8h2')).toBe('Rxh2+')
    expect(nextExpectedMove(exercise1, ['h8h2', 'h1h2'])).toBe('a8h8')
    expect(nextExpectedMove(exercise1, exercise1.uci)).toBeNull()
  })

  it('resumes a saved sequence and fills a missing opponent reply', () => {
    expect(resumeMoves(exercise1, ['h8h2'])).toEqual(['h8h2', 'h1h2'])
    expect(resumeMoves(exercise1, ['h8h2', 'h1h2'])).toEqual(['h8h2', 'h1h2'])
  })

  it('never treats the exercise 11 book error as solvable (AC-5)', () => {
    expect(nextExpectedMove(exercise11, [])).toBeNull()
    expect(isComplete(exercise11, [])).toBe(false)
    expect(fullSanLine(exercise11)).toEqual([])
    expect(applyUserMove(exercise11, [], 'e1', 'e2')).toBeNull()
  })

  it('renders move text from UCI, never from the stored SAN', () => {
    expect(playedSanLine(exercise1, ['h8h2', 'h1h2'])).toEqual(['Rxh2+', 'Kxh2'])
    expect(fullSanLine(exercise1)).toEqual(['Rxh2+', 'Kxh2', 'Rh8#'])
  })
})
