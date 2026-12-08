import type { Point } from './map'

export type FruitId = 'loi' | 'phong' | 'tu'
export type SkillKey = 'z' | 'x'

export const balance = {
  energy: 100,
  recharge: 10,
  respawn: 60,
  reach: 2.55,
  dashSpeed: 27,
  dashTime: 0.28,
  pulseRadius: 13,
  stunTime: 2,
  jumpSpeed: 15.8,
  gravity: 16,
  glideTime: 3,
  pullRadius: 18,
  pushRadius: 11,
  z: { cost: 20, cooldown: 4 },
  x: { cost: 35, cooldown: 8 },
}

export const fruits = {
  loi: {
    fruit: 'Trái Lôi', power: 'Lôi', color: '#ffd875', accent: '#ae74ff', place: 'Đại lộ Mặt Gương',
    detail: 'Lướt như tia sét và làm xe tuần tra khựng lại.', position: { x: 28.5, z: 42.1 },
    z: 'Lướt điện', x: 'Xung điện', symbol: '<path d="m13 2-8 12h6l-1 8 9-13h-6z"/>',
  },
  phong: {
    fruit: 'Trái Phong', power: 'Phong', color: '#85f5d5', accent: '#58bfb1', place: 'Chợ Đêm Mạch Đèn',
    detail: 'Bật lên mái thấp rồi lượn theo hướng di chuyển.', position: { x: 10.2, z: 34.5 },
    z: 'Bật gió', x: 'Lượn gió', symbol: '<path d="M3 8h12a2.5 2.5 0 1 0-2.4-3M2 12h17a2.5 2.5 0 1 1-2.4 3M5 16h7a2.5 2.5 0 1 1-2.4 3"/>',
  },
  tu: {
    fruit: 'Trái Từ', power: 'Từ', color: '#ffa489', accent: '#6fc6ff', place: 'Bến Cảng Lam',
    detail: 'Gọi xe đang đỗ hoặc đẩy các xe xung quanh.', position: { x: 24.5, z: -66.7 },
    z: 'Gọi xe', x: 'Đẩy từ', symbol: '<path d="M4 4v10a8 8 0 0 0 16 0V4h-5v10a3 3 0 0 1-6 0V4zM4 9h5m6 0h5"/>',
  },
} satisfies Record<FruitId, { fruit: string; power: string; color: string; accent: string; place: string; detail: string; position: Point; z: string; x: string; symbol: string }>

export const fruitIds: FruitId[] = ['loi', 'phong', 'tu']
export const powerSaveKey = 'ben-neon.trai-di-nang'

export function createPowerState() {
  let owned: FruitId | undefined
  try {
    const saved = localStorage.getItem(powerSaveKey)
    owned = fruitIds.find((id) => id === saved)
  } catch {
    // Storage can be unavailable in private or embedded browser sessions.
  }
  const readyAt = { z: 0, x: 0 }
  const respawnAt = { loi: 0, phong: 0, tu: 0 }

  return {
    owned,
    energy: balance.energy,
    readyAt,
    respawnAt,
    refill(dt: number) { this.energy = Math.min(balance.energy, this.energy + dt * balance.recharge) },
    spend(key: SkillKey, time: number) {
      this.energy -= balance[key].cost
      readyAt[key] = time + balance[key].cooldown
    },
    eat(id: FruitId, time: number) {
      this.owned = id
      respawnAt[id] = time + balance.respawn
      try { localStorage.setItem(powerSaveKey, id) } catch { /* Keep the active power in memory. */ }
    },
  }
}
