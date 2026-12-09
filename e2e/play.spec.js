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

test('TC-3 (AC-3): a legal-but-wrong move is rejected and counted, and survives reload', async ({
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

test('TC-4 (AC-4): the exact line plays the replies automatically and ends in mate', async ({ page }) => {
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

test('TC-7 (AC-7): the board shows the exact FEN and is oriented to the side to move', async ({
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

test('TC-31 (AC-7): orientation stays pinned to the exercise start through every ply', async ({
  page,
}) => {
  await gotoTrainer(page)
  await expect(board(page)).toHaveAttribute('data-orientation', 'black')

  await page.evaluate(() => {
    const target = document.getElementById('board')
    let last = target.dataset.orientation
    window.__orientationChanges = []
    window.__orientationObserver = new MutationObserver(() => {
      const current = target.dataset.orientation
      if (current !== last) {
        window.__orientationChanges.push(current)
        last = current
      }
    })
    window.__orientationObserver.observe(target, {
      attributes: true,
      attributeFilter: ['data-orientation'],
    })
  })

  await playExerciseOneLine(page)
  await expect(feedback(page)).toHaveText('Solved. Checkmate.')
  await expect(board(page)).toHaveAttribute('data-orientation', 'black')

  const changes = await page.evaluate(() => {
    window.__orientationObserver.disconnect()
    return window.__orientationChanges
  })
  expect(changes).toEqual([])
})

test('TC-12 (AC-11): illegal input moves nothing and does not count as an error', async ({ page }) => {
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

test('TC-8 (AC-7): white and black pieces render with distinct ink', async ({ page }) => {
  await gotoTrainer(page)

  const ink = await page.evaluate(() => {
    const read = (name) => {
      const piece = document.querySelector(`[data-square="${name}"] .piece`)
      if (!piece) return null
      const glyph = piece.querySelector('text')
      return {
        className: piece.getAttribute('class'),
        fill: getComputedStyle(glyph).fill,
      }
    }
    return { whiteKing: read('h1'), blackRook: read('h8') }
  })

  expect(ink.whiteKing.className).toContain('piece--w')
  expect(ink.blackRook.className).toContain('piece--b')
  expect(ink.whiteKing.fill).toBe('rgb(250, 245, 232)')
  expect(ink.blackRook.fill).toBe('rgb(23, 18, 13)')
})

test('TC-19 (FR-7): keyboard alone selects, plays and keeps focus on the board', async ({
  page,
}) => {
  await gotoTrainer(page)

  // exercise 1 is black to move and auto-oriented black, so h8 is the first square
  await square(page, 'h8').focus()
  await page.keyboard.press('Enter')
  await expect(square(page, 'h8')).toHaveAttribute('aria-pressed', 'true')

  for (let i = 0; i < 6; i += 1) await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')

  await expect(status(page)).toContainText('Black to move')
  await expect(square(page, 'h2')).toHaveAttribute('data-piece', 'wK')
  const focused = await page.evaluate(() => document.activeElement?.dataset?.square ?? null)
  expect(focused).toBe('h2')
})

test('TC-20 (FR-1): selecting a piece marks exactly its legal destinations', async ({ page }) => {
  await gotoTrainer(page)
  await square(page, 'h8').click()

  await expect(square(page, 'h8')).toHaveAttribute('aria-pressed', 'true')
  await expect(square(page, 'h8')).toHaveAttribute('aria-label', 'h8, black rook, selected')
  await expect(page.locator('#board .is-target, #board .is-capture')).toHaveCount(12)
  await expect(square(page, 'h2')).toHaveClass(/is-capture/)
  await expect(square(page, 'h2')).toHaveAttribute(
    'aria-label',
    'h2, white pawn, legal capture',
  )
  await expect(square(page, 'a8')).not.toHaveClass(/is-target|is-capture/)
})

test('TC-21 (AC-3): a rapid repeated tap does not double-count the error', async ({ page }) => {
  await gotoTrainer(page)
  await square(page, 'e4').click()
  await square(page, 'e3').click()
  await square(page, 'e3').click()

  await expect(statErrors(page)).toHaveText('1')
  await page.reload()
  await expect(statErrors(page)).toHaveText('1')
})

test('TC-23 (AC-7): text and coordinate contrast meets WCAG AA', async ({ page }) => {
  await gotoTrainer(page)

  const ratios = await page.evaluate(() => {
    const parse = (color) => {
      const value = String(color ?? '').trim()
      if (/^#[0-9a-f]{6}$/i.test(value)) {
        return [1, 3, 5].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16))
      }
      const match = value.match(/rgba?\(([^)]+)\)/)
      return match ? match[1].split(',').map((part) => Number.parseFloat(part)).slice(0, 3) : null
    }
    const channel = (value) => {
      const c = value / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }
    const luminance = (rgb) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2])
    const contrast = (foreground, background) => {
      const a = luminance(parse(foreground))
      const b = luminance(parse(background))
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    }

    const root = getComputedStyle(document.documentElement)
    const variable = (name) => root.getPropertyValue(name).trim()
    const computed = (selector, property) =>
      getComputedStyle(document.querySelector(selector))[property]

    const feedback = document.querySelector('#feedback')
    const originalTone = feedback.dataset.tone
    const tones = {}
    for (const tone of ['error', 'success', 'hint']) {
      feedback.dataset.tone = tone
      tones[tone] = getComputedStyle(feedback).color
    }
    feedback.dataset.tone = originalTone

    const pairs = {
      body: [variable('--text'), variable('--bg')],
      muted: [variable('--muted'), variable('--panel')],
      accent: [variable('--accent'), variable('--panel')],
      error: [tones.error, variable('--bg')],
      success: [tones.success, variable('--bg')],
      hint: [tones.hint, variable('--bg')],
      primaryButton: [computed('#next', 'color'), computed('#next', 'backgroundColor')],
      lightCoord: [computed('.sq--light .coord', 'color'), computed('.sq--light', 'backgroundColor')],
      darkCoord: [computed('.sq--dark .coord', 'color'), computed('.sq--dark', 'backgroundColor')],
    }

    return Object.fromEntries(
      Object.entries(pairs).map(([name, [foreground, background]]) => [
        name,
        Number(contrast(foreground, background).toFixed(2)),
      ]),
    )
  })

  for (const [name, ratio] of Object.entries(ratios)) {
    expect(ratio, `${name} contrast ratio`).toBeGreaterThanOrEqual(4.5)
  }
})

test('TC-24 (AC-7): every interactive control is at least 44 px', async ({ page }) => {
  await gotoTrainer(page)

  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, input, textarea')]
      .filter((element) => {
        const style = getComputedStyle(element)
        return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0
      })
      .map((element) => {
        const rect = element.getBoundingClientRect()
        return {
          name: element.getAttribute('aria-label') || element.id || element.textContent.trim(),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        }
      })
      .filter((item) => item.width < 44 || item.height < 44),
  )

  expect(small).toEqual([])
})

test('TC-26 (FR-1): dragging a piece to its destination plays the move', async ({ page }) => {
  await gotoTrainer(page)

  const from = await square(page, 'h8').boundingBox()
  const to = await square(page, 'h2').boundingBox()
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 })
  await page.mouse.up()

  await expect(status(page)).toContainText('Black to move')
  await expect(page.locator('#move-list')).toContainText('Rxh2+')
  await expect(square(page, 'h2')).toHaveAttribute('data-piece', 'wK')
})

test('TC-28 (FR-1): a user promotion asks for the piece and completes the line', async ({
  page,
}) => {
  await gotoTrainer(page)
  await jumpTo(page, 90)

  await playMove(page, 'h4', 'f6')
  await expect(status(page)).toContainText('White to move')
  await playMove(page, 'e6', 'e7')
  await expect(status(page)).toContainText('White to move')

  // e7xd8 promotes: the app must ask which piece before committing
  await playMove(page, 'e7', 'd8')
  const promotion = page.locator('#promotion')
  await expect(promotion).toBeVisible()
  await expect(promotion.getByRole('button')).toHaveCount(4)
  await promotion.getByRole('button', { name: 'Queen' }).click()

  await expect(feedback(page)).toHaveText('Solved.')
  await expect(statSolved(page)).toHaveText('1 / 222')
  await expect(page.locator('#move-list')).toContainText('exd8=Q')
})
