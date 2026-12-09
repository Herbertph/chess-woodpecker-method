import { expect, test } from '@playwright/test'
import { Chess } from 'chess.js'
import { exercise } from './data.js'
import {
  board,
  exerciseNum,
  feedback,
  gotoTrainer,
  playExerciseOneLine,
  playMove,
  readState,
  seedAndOpen,
  seedState,
  square,
  statErrors,
  statSolved,
  status,
  STORAGE_KEY,
} from './helpers.js'

test('TC-1 (AC-1): restores the session on the next unsolved exercise', async ({ page }) => {
  await gotoTrainer(page)
  await playExerciseOneLine(page)
  await expect(statSolved(page)).toHaveText('1 / 222')

  await page.reload()
  await expect(exerciseNum(page)).toHaveText('2')
  await expect(statSolved(page)).toHaveText('1 / 222')

  const state = await readState(page)
  expect(state.exercises['1'].solvedInCycle).toBe(true)
  expect(state.current.num).toBe(2)
})

test('TC-2 (AC-2): cycle progress survives a reload', async ({ page }) => {
  const solved = [1, 2, 3, 4, 5, 6, 7, 8]
  await seedAndOpen(page, seedState({ current: 8, solved }))

  await expect(statSolved(page)).toHaveText('8 / 222')
  await expect(page.locator('#stat-accuracy')).toHaveText('100%')

  await page.reload()
  await expect(statSolved(page)).toHaveText('8 / 222')
  await expect(exerciseNum(page)).toHaveText('9')
})

test('TC-11 (AC-10): mid-sequence reload keeps moves, errors and elapsed time', async ({ page }) => {
  await gotoTrainer(page)
  await playMove(page, 'h8', 'h2')
  await expect(status(page)).toContainText('Black to move')
  await playMove(page, 'a8', 'a7')
  await expect(feedback(page)).toHaveText(/wrong move/i)
  await expect(statErrors(page)).toHaveText('1')

  // let the visible-tab clock accumulate before reloading
  await page.waitForTimeout(1200)
  const before = await readState(page)
  expect(before.exercises['1'].open.moves).toEqual(['h8h2', 'h1h2'])
  expect(before.exercises['1'].open.elapsedMs).toBeGreaterThan(0)

  await page.reload()
  const after = await readState(page)
  expect(after.exercises['1'].open.moves).toEqual(['h8h2', 'h1h2'])
  expect(after.exercises['1'].open.elapsedMs).toBeGreaterThan(0)
  expect(after.exercises['1'].errors).toBe(1)

  const expectedFen = new Chess(exercise(1).fen)
  expectedFen.move('h8h2')
  expectedFen.move('h1h2')
  await expect(board(page)).toHaveAttribute('data-fen', expectedFen.fen())
  await expect(board(page)).toHaveAttribute('data-side', 'b')
  await expect(statErrors(page)).toHaveText('1')
  await expect(page.locator('#stat-time')).not.toHaveText('0:00')
  await expect(square(page, 'h2')).toHaveAttribute('data-piece', 'wK')
})

test('TC-22 (AC-1): malformed stored state starts a clean session', async ({ page }) => {
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [STORAGE_KEY, '{"version":99,"current":'],
  )
  await page.goto('/')
  await expect(page.locator('#board [data-square]')).toHaveCount(64)
  await expect(exerciseNum(page)).toHaveText('1')
  await expect(statSolved(page)).toHaveText('0 / 222')

  const state = await readState(page)
  expect(state.version).toBe(1)
  expect(state.current.num).toBe(1)

  // the recovered app must still be playable
  await playMove(page, 'a8', 'a7')
  await expect(statErrors(page)).toHaveText('1')
})
