import { describe, expect, it } from 'vitest'
import { createClock } from '../src/engine/clock.js'

function fakeTime() {
  let time = 0
  let visible = true
  return {
    now: () => time,
    isVisible: () => visible,
    advance: (ms) => {
      time += ms
    },
    setVisible: (value) => {
      visible = value
    },
  }
}

describe('clock', () => {
  it('accumulates time while running', () => {
    const time = fakeTime()
    const clock = createClock(time)
    clock.resume()
    time.advance(1500)
    expect(clock.elapsedMs()).toBe(1500)
    time.advance(500)
    expect(clock.elapsedMs()).toBe(2000)
  })

  it('freezes on pause and resumes from the accumulated value (AC-10)', () => {
    const time = fakeTime()
    const clock = createClock(time)
    clock.resume()
    time.advance(1000)
    clock.pause()
    time.advance(5000)
    expect(clock.elapsedMs()).toBe(1000)
    clock.resume()
    time.advance(500)
    expect(clock.elapsedMs()).toBe(1500)
  })

  it('never runs while the tab is hidden', () => {
    const time = fakeTime()
    time.setVisible(false)
    const clock = createClock(time)
    clock.resume()
    expect(clock.isRunning()).toBe(false)
    time.advance(3000)
    expect(clock.elapsedMs()).toBe(0)

    time.setVisible(true)
    clock.resume()
    time.advance(250)
    expect(clock.elapsedMs()).toBe(250)
  })

  it('restores from a saved elapsed value', () => {
    const time = fakeTime()
    const clock = createClock({ ...time, initialMs: 7000 })
    clock.resume()
    time.advance(3000)
    expect(clock.elapsedMs()).toBe(10000)
    clock.reset()
    expect(clock.elapsedMs()).toBe(0)
  })
})
