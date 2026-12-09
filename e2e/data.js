import { readFileSync } from 'node:fs'

export const exercises = JSON.parse(
  readFileSync(new URL('../src/data/woodpecker-easy-222.json', import.meta.url), 'utf8'),
)

export function exercise(num) {
  return exercises[num - 1]
}
