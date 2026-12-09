import { expect, test } from '@playwright/test'
import { Chess } from 'chess.js'
import { exercise } from './data.js'
import {
  board,
  exerciseNum,
  feedback,
  gotoTrainer,
  jumpTo,
  playExerciseOneLine,
  playMove,
  readState,
  square,
  statSolved,
  status,
} from './helpers.js'

test('TC-5 (AC-5): exercise 11 offers only the book-error note and Mark as read', async ({ page }) => {
  await gotoTrainer(page)
  await jumpTo(page, 11)

  await expect(page.locator('#note')).toBeVisible()
  await expect(page.locator('#note')).toContainText('Erro conhecido do livro')
  await expect(page.getByRole('button', { name: 'Hint' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Solution' })).toHaveCount(0)

  const markRead = page.getByRole('button', { name: 'Mark as read' })
  await expect(markRead).toBeVisible()
  await markRead.click()

  await expect(statSolved(page)).toHaveText('1 / 222')
  await expect(status(page)).toContainText('Solved in this cycle')
  const state = await readState(page)
  expect(state.exercises['11'].solvedInCycle).toBe(true)

  await page.getByRole('button', { name: 'Next' }).click()
  await expect(exerciseNum(page)).toHaveText('12')
})

test('TC-9 (AC-8): hint reveals only the next move and marks the exercise not clean', async ({ page }) => {
  await gotoTrainer(page)
  await page.getByRole('button', { name: 'Hint' }).click()

  await expect(feedback(page)).toHaveText('Next move: Rxh2+')
  await expect(square(page, 'h8')).toHaveClass(/is-hint/)
  await expect(square(page, 'h2')).toHaveClass(/is-hint/)
  await expect(page.locator('#move-list')).toContainText('No moves yet')
  await expect(feedback(page)).not.toContainText('Rh8')

  let state = await readState(page)
  expect(state.exercises['1'].usedHint).toBe(true)
  expect(state.exercises['1'].solvedClean).toBe(false)

  await playExerciseOneLine(page)
  await expect(page.locator('#stat-accuracy')).toHaveText('0%')
  state = await readState(page)
  expect(state.exercises['1'].solvedInCycle).toBe(true)
  expect(state.exercises['1'].solvedClean).toBe(false)
})

test('TC-10 (AC-9): solution playback finishes the line and marks it solved with help', async ({
  page,
}) => {
  await gotoTrainer(page)
  await playMove(page, 'h8', 'h2')
  await expect(status(page)).toContainText('Black to move')

  await page.getByRole('button', { name: 'Solution' }).click()
  await expect(feedback(page)).toHaveText('Solved with help.', { timeout: 10_000 })

  const mateFen = new Chess(exercise(1).fen)
  for (const uci of exercise(1).uci) mateFen.move(uci)
  await expect(board(page)).toHaveAttribute('data-fen', mateFen.fen())
  await expect(statSolved(page)).toHaveText('1 / 222')

  const state = await readState(page)
  expect(state.exercises['1'].usedSolution).toBe(true)
  expect(state.exercises['1'].solvedInCycle).toBe(true)
  expect(state.exercises['1'].solvedClean).toBe(false)
})
