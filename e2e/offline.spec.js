import { expect, test } from '@playwright/test'
import { board, exerciseNum, feedback, gotoTrainer, playMove, square, status } from './helpers.js'

test('TC-18 (AC-16): the site reopens offline from the service worker cache', async ({ page }) => {
  await gotoTrainer(page)
  await expect(exerciseNum(page)).toHaveText('1')

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })
      })
    }
  })

  await page.context().setOffline(true)
  await page.reload()

  await expect(page.locator('#board [data-square]')).toHaveCount(64)
  await expect(exerciseNum(page)).toHaveText('1')
  await expect(board(page)).toHaveAttribute('data-side', 'b')

  // Play the whole line offline. Wait for the automatic reply before asserting
  // on the target square, otherwise the assertion races the reply animation.
  await playMove(page, 'h8', 'h2')
  await expect(status(page)).toContainText('Black to move')
  await expect(square(page, 'h2')).toHaveAttribute('data-piece', 'wK')
  await expect(page.locator('#move-list')).toContainText('Rxh2+')

  await playMove(page, 'a8', 'h8')
  await expect(feedback(page)).toHaveText('Solved. Checkmate.')

  await page.context().setOffline(false)
})
