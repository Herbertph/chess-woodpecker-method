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
  statErrors,
  statSolved,
  status,
} from './helpers.js'

test('AC-3: a legal-but-wrong move is rejected and counted, and survives reload', async ({
  page,
}) => {
  await gotoTrainer(page)
  await playMove(page, 'a8', 'a7')

  await expect(feedback(page)).toHaveText(/wrong move/i)
  await expect(statErrors(page)).toHaveText('1')
  await expect(square(page, 'a8')).toHaveAttribute('data-piece', 'bR')
  expect(await square(page, 'a7').getAttribute('data-piece')).toBeNull()
  await expect(board(page)).toHaveAttribute('data-fen', exercise(1).fen)

  const state = await readState(page)
  expect(state.exercises['1'].errors).toBe(1)

  await page.reload()
  await expect(statErrors(page)).toHaveText('1')
  await expect(board(page)).toHaveAttribute('data-fen', exercise(1).fen)
})

test('AC-4: the exact line plays the replies automatically and ends in mate', async ({ page }) => {
  await gotoTrainer(page)
  await playMove(page, 'h8', 'h2')

  // the opponent's reply is played automatically after a short delay
  await expect(status(page)).toContainText('Black to move')
  await expect(square(page, 'h2')).toHaveAttribute('data-piece', 'wK')
  await expect(square(page, 'h1')).not.toHaveAttribute('data-piece', 'wK')

  await playMove(page, 'a8', 'h8')
  await expect(feedback(page)).toHaveText('Solved. Checkmate.')
  await expect(statSolved(page)).toHaveText('1 / 222')

  const mateFen = new Chess(exercise(1).fen)
  for (const uci of exercise(1).uci) mateFen.move(uci)
  await expect(board(page)).toHaveAttribute('data-fen', mateFen.fen())
  await expect(page.locator('#move-list')).toContainText('Rxh2+')
  await expect(page.locator('#move-list')).toContainText('Rh8#')
})

test('AC-7: the board shows the exact FEN and is oriented to the side to move', async ({
  page,
}) => {
  await gotoTrainer(page)
  await expect(board(page)).toHaveAttribute('data-fen', exercise(1).fen)
  await expect(board(page)).toHaveAttribute('data-orientation', 'black')
  await expect(square(page, 'h8')).toHaveAttribute('data-piece', 'bR')
  await expect(square(page, 'h1')).toHaveAttribute('data-piece', 'wK')
  await expect(square(page, 'h2')).toHaveAttribute('data-piece', 'wP')

  await jumpTo(page, 2)
  await expect(board(page)).toHaveAttribute('data-fen', exercise(2).fen)
  await expect(board(page)).toHaveAttribute('data-orientation', 'white')
  await expect(exerciseNum(page)).toHaveText('2')
})

test('AC-11: illegal input moves nothing and does not count as an error', async ({ page }) => {
  await gotoTrainer(page)
  // b7 pawn is blocked by its own bishop on b6
  await playMove(page, 'b7', 'b5')

  await expect(statErrors(page)).toHaveText('0')
  await expect(board(page)).toHaveAttribute('data-fen', exercise(1).fen)
  await expect(feedback(page)).toHaveText('')

  // a legal-but-wrong move does count, proving the difference
  await playMove(page, 'e4', 'e3')
  await expect(statErrors(page)).toHaveText('1')
  await expect(feedback(page)).toHaveText(/wrong move/i)

  // tapping an empty square with nothing selected changes nothing
  await square(page, 'd4').click()
  await expect(board(page)).toHaveAttribute('data-fen', exercise(1).fen)
})
