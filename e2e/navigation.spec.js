import { expect, test } from '@playwright/test'
import {
  board,
  exerciseNum,
  feedback,
  gotoTrainer,
  jumpTo,
  playMove,
  readState,
  square,
  statCycle,
  statSolved,
  status,
} from './helpers.js'

test('TC-13 (AC-12): advancing after exercise 222 closes the cycle and starts the next one', async ({
  page,
}) => {
  await gotoTrainer(page)
  await jumpTo(page, 222)

  await page.getByRole('button', { name: 'Solution' }).click()
  await expect(feedback(page)).toHaveText('Solved with help.', { timeout: 10_000 })
  await expect(statSolved(page)).toHaveText('1 / 222')

  await page.getByRole('button', { name: 'Next' }).click()
  await expect(statCycle(page)).toHaveText('2')
  await expect(exerciseNum(page)).toHaveText('1')
  await expect(statSolved(page)).toHaveText('0 / 222')
  await expect(feedback(page)).toHaveText(/cycle 1 complete/i)

  const state = await readState(page)
  expect(state.history).toHaveLength(1)
  expect(state.history[0]).toMatchObject({ cycle: 1, solved: 1 })
  expect(state.cycle.current).toBe(2)
  expect(Object.values(state.exercises).some((entry) => entry.solvedInCycle)).toBe(false)
})

test('TC-15 (AC-14): jump opens a valid exercise and rejects out-of-range input', async ({ page }) => {
  await gotoTrainer(page)
  await jumpTo(page, 100)
  expect((await readState(page)).current.num).toBe(100)

  await page.getByLabel('Go to exercise').fill('500')
  await page.getByRole('button', { name: 'Go', exact: true }).click()
  await expect(page.locator('#jump-error')).toHaveText('Enter a whole number from 1 to 222.')
  await expect(exerciseNum(page)).toHaveText('100')
  expect((await readState(page)).current.num).toBe(100)

  await page.getByLabel('Go to exercise').fill('0')
  await page.getByRole('button', { name: 'Go', exact: true }).click()
  await expect(exerciseNum(page)).toHaveText('100')

  // jumping away keeps the previous exercise's in-progress state as-is
  await jumpTo(page, 1)
  await playMove(page, 'h8', 'h2')
  await expect(status(page)).toContainText('Black to move')
  await jumpTo(page, 50)
  await jumpTo(page, 1)
  await expect(page.locator('#move-list')).toContainText('Rxh2+')
  await expect(square(page, 'h2')).toHaveAttribute('data-piece', 'wK')
})

test('TC-17 (AC-15): the flip is remembered across reloads and auto-orientation wins on a new side', async ({
  page,
}) => {
  await gotoTrainer(page)
  await expect(board(page)).toHaveAttribute('data-orientation', 'black')

  await page.getByRole('button', { name: 'Flip board' }).click()
  await expect(board(page)).toHaveAttribute('data-orientation', 'white')

  await page.reload()
  await expect(board(page)).toHaveAttribute('data-orientation', 'white')

  await page.getByRole('button', { name: 'Flip board' }).click()
  await expect(board(page)).toHaveAttribute('data-orientation', 'black')

  // exercise 2 has white to move, so auto-orientation wins at its start
  await jumpTo(page, 2)
  await expect(board(page)).toHaveAttribute('data-orientation', 'white')

  await page.reload()
  await expect(board(page)).toHaveAttribute('data-orientation', 'white')
})

test('TC-16 (AC-14): jump accepts the boundaries and rejects fractional, huge and text input', async ({
  page,
}) => {
  await gotoTrainer(page)

  await jumpTo(page, 222)
  expect((await readState(page)).current.num).toBe(222)
  await jumpTo(page, 1)
  expect((await readState(page)).current.num).toBe(1)

  const input = page.getByLabel('Go to exercise')
  const go = page.getByRole('button', { name: 'Go', exact: true })
  const invalidMessage = 'Enter a whole number from 1 to 222.'

  for (const value of ['1.5', '99999999']) {
    await input.fill(value)
    await go.click()
    await expect(page.locator('#jump-error')).toHaveText(invalidMessage)
    await expect(exerciseNum(page)).toHaveText('1')
  }

  // input[type=number] drops letters, so this submits an empty value
  await input.fill('')
  await input.pressSequentially('abc')
  await go.click()
  await expect(page.locator('#jump-error')).toHaveText(invalidMessage)
  await expect(exerciseNum(page)).toHaveText('1')
  expect((await readState(page)).current.num).toBe(1)
})

test('TC-25 (FR-5): the header shows the daily quota guidance', async ({ page }) => {
  await gotoTrainer(page)
  await expect(page.locator('#quota')).toHaveText('Today: exercises 1–8 of cycle 1')
})

