export type Point = { x: number; z: number }
export type Footprint = Point & { w: number; d: number; h: number }

export const spawn = { x: 28.4, z: 47 }
export const starter = { x: 33.8, z: 41.5 }
export const pickup = { x: -13, z: 28.2 }
export const delivery = { x: 13, z: -70 }
export const reward = { x: 20, z: -68.5 }
export const timeLimit = 75

export const roads = [
  { x: 35, z: 1, w: 14, d: 136, name: 'Đại lộ Mặt Gương', main: true },
  { x: -16, z: 64, w: 116, d: 13, name: 'Đường Hạ Triều', main: true },
  { x: -16, z: -62, w: 116, d: 14, name: 'Đường Hải Đăng', main: true },
  { x: -67, z: 1, w: 13, d: 136, name: 'Đường San Hô', main: true },
  { x: -16, z: 30, w: 105, d: 10, name: 'Phố Mạch Đèn' },
  { x: -13, z: 12, w: 8, d: 39, name: 'Hẻm Lồng Đèn' },
  { x: -4.5, z: -6, w: 24, d: 8, name: 'Hẻm Lồng Đèn' },
  { x: 4, z: -34, w: 8, d: 59, name: 'Hẻm Lồng Đèn' },
  { x: 12, z: -70, w: 36, d: 10, name: 'Bến Cảng Lam' },
  { x: -37, z: -26, w: 55, d: 8, name: 'Ngõ Muối' },
]

export const coastalRoute: Point[] = [pickup, { x: 35, z: 30 }, { x: 35, z: -62 }, { x: 13, z: -62 }, delivery]
export const alleyRoute: Point[] = [pickup, { x: -13, z: -6 }, { x: 4, z: -6 }, { x: 4, z: -62 }, { x: 13, z: -62 }, delivery]

export const buildings: Footprint[] = [
  { x: 18, z: 48, w: 14, d: 14, h: 5.7 },
  { x: 2, z: 49, w: 13, d: 15, h: 9 },
  { x: -15, z: 48, w: 14, d: 16, h: 7 },
  { x: -37, z: 48, w: 19, d: 15, h: 11 },
  { x: -55, z: 46, w: 9, d: 14, h: 7 },
  { x: 19, z: 13, w: 13, d: 19, h: 10 },
  { x: 1, z: 13, w: 13, d: 18, h: 6.5 },
  { x: -24, z: 12, w: 11, d: 17, h: 6 },
  { x: -43, z: 13, w: 18, d: 19, h: 10 },
  { x: -54, z: -8, w: 9, d: 13, h: 12 },
  { x: -38, z: -8, w: 17, d: 13, h: 7 },
  { x: -23, z: -11, w: 8, d: 10, h: 8 },
  { x: -7, z: -18, w: 12, d: 12, h: 9 },
  { x: 18, z: -9, w: 15, d: 11, h: 13 },
  { x: 18, z: -24, w: 13, d: 13, h: 8 },
  { x: -54, z: -42, w: 9, d: 20, h: 7 },
  { x: -38, z: -42, w: 19, d: 19, h: 10 },
  { x: -16, z: -42, w: 17, d: 19, h: 13 },
  { x: 18, z: -45, w: 14, d: 16, h: 11 },
  { x: -30, z: -70.5, w: 17, d: 9, h: 5 },
  { x: -53, z: -71.5, w: 15, d: 8, h: 6 },
  { x: 36, z: -73, w: 10, d: 5, h: 4 },
]

export const stalls: Footprint[] = [
  { x: -18.7, z: 21.8, w: 3.6, d: 2.5, h: 2.6 },
  { x: -22.8, z: 24, w: 3.5, d: 2.5, h: 2.6 },
  { x: -28, z: 24, w: 4, d: 2.5, h: 2.6 },
  { x: 9.4, z: 38.3, w: 3.5, d: 2.5, h: 2.5 },
  { x: 3.6, z: 38.3, w: 4, d: 2.6, h: 2.6 },
  { x: -2.5, z: 38.3, w: 4, d: 2.5, h: 2.5 },
]

export const containers: Footprint[] = [
  { x: -21, z: -72, w: 3.3, d: 9, h: 2.7 },
  { x: -15, z: -74, w: 3.3, d: 8, h: 4.8 },
  { x: -10.8, z: -74, w: 3.3, d: 8, h: 2.7 },
  { x: 27, z: -73, w: 3.3, d: 8, h: 2.7 },
]

export const solid = [...buildings, ...stalls, ...containers]

function touches(rect: Footprint, x: number, z: number, radius: number) {
  const dx = Math.max(Math.abs(x - rect.x) - rect.w / 2, 0)
  const dz = Math.max(Math.abs(z - rect.z) - rect.d / 2, 0)
  return dx * dx + dz * dz < radius * radius
}

export function hitsWall(x: number, z: number, radius: number, height = 0) {
  if (x - radius < -75 || x + radius > 46 || z - radius < -78 || z + radius > 73) return true
  return solid.some((rect) => height < rect.h - 0.001 && touches(rect, x, z, radius))
}

export function supportHeight(x: number, z: number, radius: number, maxHeight: number) {
  let height = 0
  for (const rect of solid) {
    if (rect.h > height && rect.h <= maxHeight + 0.001 && touches(rect, x, z, radius)) height = rect.h
  }
  return height
}

export function streetAt({ x, z }: Point) {
  if (Math.hypot(x - pickup.x, z - pickup.z) < 12) return 'Chợ Đêm Mạch Đèn'
  if (z < -67 && x > -24) return 'Bến Cảng Lam'
  return roads.find((road) => Math.abs(x - road.x) <= road.w / 2 + 2 && Math.abs(z - road.z) <= road.d / 2 + 2)?.name ?? 'Vịnh Lam'
}
