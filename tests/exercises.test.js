import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import data from '../src/data/woodpecker-easy-222.json'
import { EXERCISES, TOTAL, getExercise, isValidNum } from '../src/engine/exercises.js'
import { fullSanLine } from '../src/engine/solve-state.js'

const SQUARE_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/

function kings(chess) {
  const board = chess.board().flat().filter(Boolean)
  return {
    white: board.filter((piece) => piece.type === 'k' && piece.color === 'w').length,
    black: board.filter((piece) => piece.type === 'k' && piece.color === 'b').length,
  }
}

describe('exercise dataset', () => {
  it('has the 222 easy exercises in book order', () => {
    expect(EXERCISES).toHaveLength(222)
    expect(TOTAL).toBe(222)
    expect(data.map((exercise) => exercise.num)).toEqual(
      Array.from({ length: 222 }, (_, index) => index + 1),
    )
  })

  it('keeps every record shaped as the spec requires', () => {
    for (const exercise of data) {
      expect(Number.isInteger(exercise.num)).toBe(true)
      expect(typeof exercise.title).toBe('string')
      expect(exercise.title.length).toBeGreaterThan(0)
      expect(exercise.side === 'w' || exercise.side === 'b').toBe(true)
      expect(Array.isArray(exercise.san)).toBe(true)
      expect(Array.isArray(exercise.uci)).toBe(true)
      expect(typeof exercise.mate).toBe('boolean')
      expect(typeof exercise.note).toBe('string')
      expect(exercise.uci.every((uci) => SQUARE_RE.test(uci))).toBe(true)
    }
  })

  it('parses every FEN as a legal position with one king per side', () => {
    for (const exercise of data) {
      const chess = new Chess(exercise.fen)
      expect(kings(chess), `exercise ${exercise.num}`).toEqual({ white: 1, black: 1 })
      expect(chess.turn(), `exercise ${exercise.num}`).toBe(exercise.side)
    }
  })

  it('plays every solution legally move by move', () => {
    for (const exercise of data) {
      const chess = new Chess(exercise.fen)
      for (const uci of exercise.uci) {
        expect(
          () => chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }),
          `exercise ${exercise.num} move ${uci}`,
        ).not.toThrow()
      }
    }
  })

  it('ends every mate line in checkmate and no other line in checkmate', () => {
    for (const exercise of data) {
      if (exercise.uci.length === 0) continue
      const chess = new Chess(exercise.fen)
      for (const uci of exercise.uci) {
        chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      }
      expect(chess.isCheckmate(), `exercise ${exercise.num}`).toBe(exercise.mate)
    }
  })

  it('stores SAN that matches the UCI line apart from + and # marks', () => {
    const strip = (san) => san.replace(/[+#]/g, '')
    for (const exercise of data) {
      if (exercise.uci.length === 0) continue
      expect(fullSanLine(exercise).map(strip), `exercise ${exercise.num}`).toEqual(
        exercise.san.map(strip),
      )
    }
  })

  it('ships exercise 11 as the documented no-solution book error', () => {
    const exercise = getExercise(11)
    expect(exercise.uci).toEqual([])
    expect(exercise.san).toEqual([])
    expect(exercise.mate).toBe(false)
    expect(exercise.note.length).toBeGreaterThan(0)
  })

  it('has solutions for every other exercise', () => {
    for (const exercise of data) {
      if (exercise.num === 11) continue
      expect(exercise.uci.length, `exercise ${exercise.num}`).toBeGreaterThan(0)
    }
  })

  it('resolves exercise numbers and rejects out-of-range ones', () => {
    expect(getExercise(1).num).toBe(1)
    expect(getExercise(222).num).toBe(222)
    expect(getExercise(0)).toBeNull()
    expect(getExercise(223)).toBeNull()
    expect(isValidNum(1)).toBe(true)
    expect(isValidNum(222)).toBe(true)
    expect(isValidNum(0)).toBe(false)
    expect(isValidNum(223)).toBe(false)
    expect(isValidNum(1.5)).toBe(false)
    expect(isValidNum('abc')).toBe(false)
  })
})
