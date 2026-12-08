import type { Point } from './map'

export function sweep(origin: Point, dx: number, dz: number, blocked: (x: number, z: number) => boolean) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.16))
  let previous = 0
  for (let i = 1; i <= steps; i++) {
    const fraction = i / steps
    if (!blocked(origin.x + dx * fraction, origin.z + dz * fraction)) {
      previous = fraction
      continue
    }
    let limit = fraction
    for (let j = 0; j < 5; j++) {
      const middle = (previous + limit) / 2
      if (blocked(origin.x + dx * middle, origin.z + dz * middle)) limit = middle
      else previous = middle
    }
    break
  }
  origin.x += dx * previous
  origin.z += dz * previous
  return previous
}
