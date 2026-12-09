import data from '../data/woodpecker-easy-222.json'

export const EXERCISES = data
export const TOTAL = data.length

const byNum = new Map(data.map((exercise) => [exercise.num, exercise]))

export function getExercise(num) {
  return byNum.get(Number(num)) ?? null
}

export function isValidNum(value) {
  const num = Number(value)
  return Number.isInteger(num) && num >= 1 && num <= TOTAL
}

export function exerciseNums() {
  return data.map((exercise) => exercise.num)
}

export function isNoSolutionExercise(exercise) {
  return exercise.uci.length === 0
}
