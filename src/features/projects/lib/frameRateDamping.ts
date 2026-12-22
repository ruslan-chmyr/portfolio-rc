/** Reference rate the book's damping factors were tuned at. */
export const DAMPING_REFERENCE_HZ = 60

/** Longest frame step applied at once (first frame after an idle `demand` gap). */
export const MAX_DAMPING_STEP_S = 1 / 30

/**
 * Per-frame damping factor that decays at the same rate per second as
 * `factorAt60Hz` does per 60 Hz frame. OrbitControls applies its
 * `dampingFactor` once per update() (every frame, no delta), so a fixed value
 * settles ~2× faster at 120 Hz and ~2.4× at 144 Hz; feeding this instead keeps
 * the glide identical across refresh rates (and unchanged at 60 Hz). Total
 * travel is unaffected — it is a geometric sum independent of the factor.
 */
export function frameRateIndependentDamping(factorAt60Hz: number, deltaSeconds: number): number {
  if (!(deltaSeconds > 0)) return factorAt60Hz
  const step = Math.min(deltaSeconds, MAX_DAMPING_STEP_S) * DAMPING_REFERENCE_HZ
  return 1 - Math.pow(1 - factorAt60Hz, step)
}
