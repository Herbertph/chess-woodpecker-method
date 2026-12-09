import { expect, test } from '@playwright/test'
import { board, exerciseNum, gotoTrainer, playMove, square } from './helpers.js'

test('AC-16: the site reopens offline from the service worker cache', async ({ page }) => {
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

  await playMove(page, 'h8', 'h2')
  await expect(square(page, 'h2')).toHaveAttribute('data-piece', 'bR')

  await page.context().setOffline(false)
})
