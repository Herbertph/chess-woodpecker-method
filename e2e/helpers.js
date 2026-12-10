import { expect } from '@playwright/test'

export const STORAGE_KEY = 'woodpecker-trainer/v1'

export function exerciseEntry(overrides = {}) {
  return {
    solvedInCycle: false,
    solvedClean: false,
    usedHint: false,
    usedSolution: false,
    errors: 0,
    timeMs: 0,
    open: null,
    ...overrides,
  }
}

export function seedState({
  current = 1,
  cycle = 1,
  solved = [],
  exercises = {},
  history = [],
  orientation = 'auto',
} = {}) {
  const state = {
    version: 1,
    cycle: { current: cycle, startedAt: new Date().toISOString() },
    exercises: { ...exercises },
    history,
    current: { num: current },
    orientation,
  }
  for (const num of solved) {
    state.exercises[String(num)] = exerciseEntry({ solvedInCycle: true, solvedClean: true, timeMs: 1000 })
  }
  return state
}

export async function gotoTrainer(page) {
  await page.goto('/')
  await expect(page.locator('#board [data-square]')).toHaveCount(64)
}

export async function seedAndOpen(page, state) {
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem('woodpecker-seeded')) {
        localStorage.setItem(key, value)
        sessionStorage.setItem('woodpecker-seeded', '1')
      }
    },
    [STORAGE_KEY, JSON.stringify(state)],
  )
  await page.goto('/')
  await expect(page.locator('#board [data-square]')).toHaveCount(64)
}

export async function readState(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY)
}

export function square(page, name) {
  return page.locator(`[data-square="${name}"]`)
}

export async function playMove(page, from, to) {
  await square(page, from).click()
  await square(page, to).click()
}

export const board = (page) => page.locator('#board')
export const feedback = (page) => page.locator('#feedback')
export const status = (page) => page.locator('#status')
export const statSolved = (page) => page.locator('#stat-solved')
export const statCycle = (page) => page.locator('#stat-cycle')
export const statErrors = (page) => page.locator('#stat-errors')
export const exerciseNum = (page) => page.locator('#exercise-num')

export async function openSettings(page) {
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.locator('#settings')).toBeVisible()
}

export async function jumpTo(page, num) {
  await page.getByLabel('Go to exercise').fill(String(num))
  await page.getByRole('button', { name: 'Go', exact: true }).click()
  await expect(exerciseNum(page)).toHaveText(String(num))
}

export async function playExerciseOneLine(page) {
  await playMove(page, 'h8', 'h2')
  await expect(status(page)).toContainText('Black to move')
  await playMove(page, 'a8', 'h8')
  await expect(statSolved(page)).toHaveText('1 / 222')
}
