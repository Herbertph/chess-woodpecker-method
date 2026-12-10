import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import {
  exerciseNum,
  feedback,
  gotoTrainer,
  openSettings,
  playExerciseOneLine,
  playMove,
  readState,
  square,
  statErrors,
  statSolved,
  status,
} from './helpers.js'

const RESTORED_STATE_KEYS = ['version', 'cycle', 'current', 'exercises']

async function downloadBackup(page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download backup' }).click(),
  ])
  const path = test.info().outputPath('woodpecker-backup.json')
  await download.saveAs(path)
  return { path, text: readFileSync(path, 'utf8') }
}

async function clearProgress(page) {
  await page.getByRole('button', { name: 'Clear progress' }).click()
  await page.getByRole('button', { name: 'Yes, clear progress' }).click()
  await expect(statSolved(page)).toHaveText('0 / 222')
}

test('TC-6 (AC-6): backup download and restore from file and from base64 code round-trip', async ({
  page,
}) => {
  // Two download/restore round-trips are the heaviest UI flow; give them room under load (#10).
  test.slow()
  await gotoTrainer(page)
  await playExerciseOneLine(page)
  await expect(statSolved(page)).toHaveText('1 / 222')

  await openSettings(page)
  const backup = await downloadBackup(page)
  const payload = JSON.parse(backup.text)
  expect(payload.app).toBe('woodpecker-trainer')
  expect(payload.state.exercises['1'].solvedInCycle).toBe(true)

  await page.getByRole('button', { name: 'Create backup code' }).click()
  const code = await page.locator('#backup-code').inputValue()
  expect(code.length).toBeGreaterThan(100)
  await page.getByRole('button', { name: 'Close settings' }).click()

  await openSettings(page)
  await clearProgress(page)
  await expect(exerciseNum(page)).toHaveText('1')
  await expect(statSolved(page)).toHaveText('0 / 222')

  // restore from the downloaded file
  await openSettings(page)
  await page.locator('#restore-file').setInputFiles(backup.path)
  await expect(page.locator('#settings')).toBeHidden()
  await expect(statSolved(page)).toHaveText('1 / 222')
  await expect(feedback(page)).toHaveText('Progress restored.')
  let state = await readState(page)
  for (const key of RESTORED_STATE_KEYS) expect(state[key]).toEqual(payload.state[key])

  // restore from the base64 code
  await openSettings(page)
  await clearProgress(page)
  await openSettings(page)
  await page.locator('#restore-code').fill(code)
  await page.getByRole('button', { name: 'Restore from code' }).click()
  await expect(page.locator('#settings')).toBeHidden()
  await expect(statSolved(page)).toHaveText('1 / 222')
  state = await readState(page)
  for (const key of RESTORED_STATE_KEYS) expect(state[key]).toEqual(payload.state[key])
  expect(state.exercises['1'].solvedClean).toBe(true)
})

test('TC-14 (AC-13): corrupt file or invalid base64 leaves progress untouched', async ({ page }) => {
  await gotoTrainer(page)
  await playMove(page, 'a8', 'a7')
  await expect(statErrors(page)).toHaveText('1')

  const before = await readState(page)

  const corruptPath = test.info().outputPath('corrupt.json')
  writeFileSync(corruptPath, '{not valid json', 'utf8')
  const wrongShapePath = test.info().outputPath('wrong-shape.json')
  writeFileSync(wrongShapePath, JSON.stringify({ version: 1, current: { num: 999 } }), 'utf8')

  await openSettings(page)
  await page.locator('#restore-file').setInputFiles(corruptPath)
  await expect(page.locator('#restore-message')).toHaveText(/not a valid backup/i)
  expect(await readState(page)).toEqual(before)

  await page.locator('#restore-file').setInputFiles(wrongShapePath)
  await expect(page.locator('#restore-message')).toHaveText(/woodpecker trainer backup/i)
  expect(await readState(page)).toEqual(before)

  await page.locator('#restore-code').fill('!!!not base64!!!')
  await page.getByRole('button', { name: 'Restore from code' }).click()
  await expect(page.locator('#restore-message')).toHaveText(/not valid base64/i)
  expect(await readState(page)).toEqual(before)

  await page.getByRole('button', { name: 'Close settings' }).click()
  await expect(statErrors(page)).toHaveText('1')
})

test('TC-27 (AC-6): cancelling the clear-progress confirmation keeps the data', async ({
  page,
}) => {
  await gotoTrainer(page)
  await playExerciseOneLine(page)
  await expect(statSolved(page)).toHaveText('1 / 222')

  await openSettings(page)
  await page.getByRole('button', { name: 'Clear progress' }).click()
  await expect(page.locator('#clear-confirm')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Yes, clear progress' })).toBeVisible()

  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('#clear-confirm')).toBeHidden()
  await page.getByRole('button', { name: 'Close settings' }).click()

  await expect(statSolved(page)).toHaveText('1 / 222')
  const state = await readState(page)
  expect(state.exercises['1'].solvedInCycle).toBe(true)
})

test('TC-29 (AC-13): a shape-valid backup with an illegal in-progress move is rejected', async ({
  page,
}) => {
  await gotoTrainer(page)
  await playMove(page, 'a8', 'a7')
  await expect(statErrors(page)).toHaveText('1')
  const before = await readState(page)

  const badState = {
    version: 1,
    cycle: { current: 1, startedAt: '2026-12-09T10:00:00.000Z' },
    exercises: {
      '1': {
        solvedInCycle: false,
        solvedClean: false,
        usedHint: false,
        usedSolution: false,
        errors: 0,
        timeMs: 0,
        open: { moves: ['a1a8'], elapsedMs: 0 },
      },
    },
    history: [],
    current: { num: 1 },
    orientation: 'auto',
  }
  const badPath = test.info().outputPath('illegal-open-move.json')
  writeFileSync(
    badPath,
    JSON.stringify({ app: 'woodpecker-trainer', version: 1, state: badState }),
    'utf8',
  )

  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))

  await openSettings(page)
  await page.locator('#restore-file').setInputFiles(badPath)

  await expect(page.locator('#restore-message')).not.toHaveText('')
  expect(pageErrors).toEqual([])
  expect(await readState(page)).toEqual(before)
})

test('TC-30 (AC-6): a mid-sequence backup restores the played moves and the error count', async ({
  page,
}) => {
  // Download + restore is slow under parallel load; give it room (#10).
  test.slow()
  await gotoTrainer(page)
  await playMove(page, 'h8', 'h2')
  await expect(status(page)).toContainText('Black to move')
  await playMove(page, 'a8', 'a7')
  await expect(statErrors(page)).toHaveText('1')

  await openSettings(page)
  const backup = await downloadBackup(page)
  await clearProgress(page)

  await openSettings(page)
  await page.locator('#restore-file').setInputFiles(backup.path)
  await expect(page.locator('#settings')).toBeHidden()

  await expect(status(page)).toContainText('Black to move')
  await expect(square(page, 'h2')).toHaveAttribute('data-piece', 'wK')
  await expect(page.locator('#move-list')).toContainText('Rxh2+')
  await expect(statErrors(page)).toHaveText('1')

  const state = await readState(page)
  expect(state.exercises['1'].open.moves).toEqual(['h8h2', 'h1h2'])
  expect(state.exercises['1'].errors).toBe(1)
})
