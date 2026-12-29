// Independent clocks for the hero and the active world. The levels express
// load (0 = full detail). They never throttle requestAnimationFrame.
export function frameBudget() {
  let level = 0, last, frames, elapsed, late, stable
  let recovery = 3000, probe = 0

  function reset() {
    last = undefined
    frames = elapsed = late = stable = probe = 0
  }
  reset()

  function sample(now) {
    const dt = now-last
    last = now
    // Ignore tab suspension, modal dialogs, duplicate callbacks and pauses.
    if (!(dt>0 && dt<150)) {
      reset()
      last = now
      return level
    }

    elapsed += dt
    frames++
    if (dt>21) late++
    if (elapsed<500 || frames<6) return level

    // One slow image decode must not lower the quality of a whole scene.
    // Step down quickly under sustained load, but wait for multiple healthy
    // windows before restoring detail. Back off after unsuccessful probes.
    const average = elapsed/frames
    const overloaded = late>=3 && (average>19 || late/frames>.2)
    if (overloaded && level<2) {
      if (probe>0) recovery = Math.min(12000,recovery*2)
      level++
      probe = stable = 0
    } else {
      probe = Math.max(0,probe-elapsed)
      stable = average<17.6 && late<=1 ? stable+elapsed : 0
      if (level && stable>=recovery) {
        level--
        stable = 0
        probe = 1500
      } else if (!level && stable>5000) recovery = 3000
    }
    frames = elapsed = late = 0
    return level
  }
  return { sample, reset }
}
