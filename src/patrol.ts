import * as T from 'three'
import { hitsWall } from './map'
import type { Point } from './map'
import { box, carModel, glow } from './models'

const home = { x: 39.4, z: 48 }
const patrolRoute = [{ x: 39.4, z: -62 }, { x: -67, z: -62 }, { x: -67, z: 64 }, { x: 39.4, z: 64 }]
const junctions = [...patrolRoute, { x: 35, z: 30 }, { x: -67, z: 30 }, { x: -13, z: 30 }, { x: -13, z: -6 }, { x: 4, z: -6 }, { x: 4, z: -62 }, { x: 13, z: -62 }, { x: 13, z: -70 }, { x: 35, z: -62 }, { x: -34, z: -26 }]

export type Hull = Point & { heading: number }

function clearSegment(from: Point, to: Point) {
  const steps = Math.max(1, Math.ceil(Math.hypot(from.x - to.x, from.z - to.z) / 0.9))
  for (let i = 1; i <= steps; i++) {
    if (hitsWall(T.MathUtils.lerp(from.x, to.x, i / steps), T.MathUtils.lerp(from.z, to.z, i / steps), 1.18)) return false
  }
  return true
}

function nextJunction(from: Point, target: Point) {
  if (clearSegment(from, target)) return target
  const nodes = [from, target, ...junctions]
  const distances = nodes.map(() => Infinity)
  const parent = nodes.map(() => -1)
  const open = new Set(nodes.keys())
  distances[0] = 0
  while (open.size) {
    let current = -1
    for (const index of open) if (current === -1 || distances[index] < distances[current]) current = index
    if (current === -1 || !Number.isFinite(distances[current]) || current === 1) break
    open.delete(current)
    for (const index of open) {
      const cost = distances[current] + Math.hypot(nodes[current].x - nodes[index].x, nodes[current].z - nodes[index].z)
      if (cost >= distances[index] || !clearSegment(nodes[current], nodes[index])) continue
      distances[index] = cost
      parent[index] = current
    }
  }
  if (parent[1] === -1) return target
  let first = 1
  while (parent[first] > 0) first = parent[first]
  return nodes[first]
}

export function createPatrol(scene: T.Scene) {
  const appearance = carModel('#3d5580', '#e1dae4')
  scene.add(appearance.root)
  box(appearance.body, '#25364d', 0, 1.67, -0.03, 1.28, 0.16, 0.32)
  box(appearance.body, '#ff665c', -0.35, 1.77, -0.03, 0.51, 0.14, 0.29, true)
  box(appearance.body, '#63c7ff', 0.35, 1.77, -0.03, 0.51, 0.14, 0.29, true)
  const red = glow(appearance.body, '#ff626e', -0.35, 1.77, -0.03, 2.6, 1.7)
  const blue = glow(appearance.body, '#56baff', 0.35, 1.77, -0.03, 2.6, 1.7)
  const disabled = glow(appearance.body, '#e4c0ff', 0, 1.51, 0, 4, 3.2, 0.7)
  let waypoint = 0
  let navAt = 0
  let destination: Point = patrolRoute[0]
  let velocity = 0

  const patrol = {
    ...home, heading: Math.PI, chaseUntil: 0, stunnedUntil: 0,
    reset() {
      Object.assign(patrol, home, { heading: Math.PI, chaseUntil: 0, stunnedUntil: 0 })
      velocity = 0
      waypoint = 0
      navAt = 0
      destination = patrolRoute[0]
    },
    stun(time: number, seconds: number) {
      patrol.stunnedUntil = time + seconds
      if (patrol.chaseUntil > time) patrol.chaseUntil = Math.max(patrol.chaseUntil, time + seconds + 5)
      velocity = 0
    },
    update(dt: number, time: number, target: Point, driverSpeed: number, pushed: boolean, blocked: (x: number, z: number, heading: number) => boolean) {
      const range = Math.hypot(patrol.x - target.x, patrol.z - target.z)
      if (driverSpeed > 14.2 && range < 40 && patrol.chaseUntil <= time && patrol.stunnedUntil <= time) {
        patrol.chaseUntil = time + 30
        navAt = 0
      }
      if (pushed || patrol.stunnedUntil > time) return
      const chasing = patrol.chaseUntil > time
      if (!chasing && Math.hypot(patrol.x - patrolRoute[waypoint].x, patrol.z - patrolRoute[waypoint].z) < 4.6) {
        waypoint = (waypoint + 1) % patrolRoute.length
        navAt = 0
      }
      if (time >= navAt) {
        destination = nextJunction(patrol, chasing ? target : patrolRoute[waypoint])
        navAt = time + 0.35
      }
      const dx = destination.x - patrol.x
      const dz = destination.z - patrol.z
      if (Math.hypot(dx, dz) < 0.4) {
        navAt = 0
        return
      }
      const goal = Math.atan2(dx, dz)
      const delta = Math.atan2(Math.sin(goal - patrol.heading), Math.cos(goal - patrol.heading))
      const heading = patrol.heading + T.MathUtils.clamp(delta, -3.05 * dt, 3.05 * dt)
      const speed = chasing ? T.MathUtils.clamp((range - 3.6) * 2.25, 0, 17.8) : 5.1
      velocity = T.MathUtils.damp(velocity, speed * (1 - Math.min(0.82, Math.abs(delta) * 0.36)), 5, dt)
      const move = Math.min(velocity * dt, Math.hypot(dx, dz))
      if (!blocked(patrol.x, patrol.z, heading)) patrol.heading = heading
      for (const part of [1, 0.5]) {
        const x = patrol.x + Math.sin(patrol.heading) * move * part
        const z = patrol.z + Math.cos(patrol.heading) * move * part
        if (blocked(x, z, patrol.heading)) continue
        patrol.x = x
        patrol.z = z
        return
      }
      velocity *= 0.8
      navAt = 0
    },
    draw(time: number) {
      const stalled = patrol.stunnedUntil > time
      const active = patrol.chaseUntil > time
      red.visible = blue.visible = active && !stalled
      red.material.opacity = Math.sin(time * 16) > 0 ? 0.86 : 0.15
      blue.material.opacity = 1 - red.material.opacity
      disabled.visible = stalled
      disabled.material.opacity = 0.45 + Math.sin(time * 16) * 0.28
      appearance.root.position.set(patrol.x, 0.029, patrol.z)
      appearance.root.rotation.y = patrol.heading
    },
  }
  return patrol
}
