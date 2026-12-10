import { expect, test } from '@playwright/test'
import { exercise } from './data.js'
import {
  board,
  exerciseEntry,
  exerciseNum,
  openSettings,
  playMove,
  readState,
  seedAndOpen,
  seedState,
  statErrors,
  statSolved,
  status,
} from './helpers.js'

const QUARANTINE_KEY = 'woodpecker-trainer/quarantine'

function stableState(state) {
  const copy = JSON.parse(JSON.stringify(state))
  for (const entry of Object.values(copy.exercises)) {
    if (entry.open) entry.open.elapsedMs = 0
  }
  return copy
}

test('AC-17: a dataset update keeps progress and resets only the stale sequence', async ({
  page,
}) => {
  // Exercise 14 was corrected: the old line was d8d3, f1g2, h4e1; the new one is
  // d8d3, f1g2, h8d8. A session saved mid-way through the old line is now stale.
  const stale = seedState({
    current: 14,
    cycle: 2,
    orientation: 'black',
    solved: [2],
    exercises: {
      14: exerciseEntry({
        errors: 2,
        timeMs: 15000,
        usedHint: true,
        open: { moves: ['d8d3', 'f1g2', 'h4e1'], elapsedMs: 4200 },
      }),
    },
    history: [
      {
        cycle: 1,
        solved: 222,
        accuracy: 84,
        totalMs: 7200000,
        completedAt: '2026-11-20T07:00:00.000Z',
      },
    ],
  })

  await seedAndOpen(page, stale)

  await expect(exerciseNum(page)).toHaveText('14')
  await expect(board(page)).toHaveAttribute('data-fen', exercise(14).fen)
  await expect(statErrors(page)).toHaveText('2')
  await expect(statSolved(page)).toHaveText('1 / 222')

  const quarantine = await page.evaluate((key) => localStorage.getItem(key), QUARANTINE_KEY)
  expect(quarantine).not.toBeNull()
  expect(JSON.parse(quarantine)).toEqual(stale)

  const state = await readState(page)
  const repairedEntry = state.exercises['14']
  expect(repairedEntry.open.moves).toEqual([])
  expect(repairedEntry.open.elapsedMs).toBeGreaterThanOrEqual(4200)
  expect({ ...repairedEntry, open: { ...repairedEntry.open, elapsedMs: 0 } }).toEqual({
    ...stale.exercises['14'],
    open: { moves: [], elapsedMs: 0 },
  })
  expect(state.exercises['2']).toEqual(stale.exercises['2'])
  expect(state.cycle).toEqual(stale.cycle)
  expect(state.history).toEqual(stale.history)
  expect(state.orientation).toBe('black')
  expect(state.current).toEqual({ num: 14 })

  // Imported backups stay strict all-or-nothing: a corrupt code changes nothing.
  const beforeImport = await readState(page)
  await openSettings(page)
  await page.locator('#restore-code').fill('!!!not base64!!!')
  await page.getByRole('button', { name: 'Restore from code' }).click()
  await expect(page.locator('#restore-message')).toHaveText(/not valid base64/i)
  expect(stableState(await readState(page))).toEqual(stableState(beforeImport))
  expect(await page.evaluate((key) => localStorage.getItem(key), QUARANTINE_KEY)).toBe(quarantine)
  await page.getByRole('button', { name: 'Close settings' }).click()

  // The repaired session is playable against the updated line.
  await playMove(page, 'd8', 'd3')
  await expect(status(page)).toContainText('Black to move')
})

test('AC-17: a valid mid-sequence session is kept as-is and nothing is quarantined', async ({
  page,
}) => {
  // Exercise 14's new line shares its first two moves with the old one.
  await seedAndOpen(
    page,
    seedState({
      current: 14,
      exercises: {
        14: exerciseEntry({ open: { moves: ['d8d3', 'f1g2'], elapsedMs: 2000 } }),
      },
    }),
  )

  await expect(exerciseNum(page)).toHaveText('14')
  const state = await readState(page)
  expect(state.exercises['14'].open.moves).toEqual(['d8d3', 'f1g2'])
  expect(await page.evaluate((key) => localStorage.getItem(key), QUARANTINE_KEY)).toBeNull()
})
