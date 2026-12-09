export function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Small delay used between automatic moves, kept even with reduced motion. */
export const MOVE_DELAY = 450

/** Flash the square of a rejected move without rebuilding the whole view. */
export function clearAfter(ms, callback) {
  return setTimeout(callback, ms)
}
