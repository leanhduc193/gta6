import * as T from 'three'
import { fruitIds, fruits } from './fruit'
import type { FruitId } from './fruit'
import type { Point } from './map'
import { glow } from './models'

type Position = Point & { y: number }

function tube(points: T.Vector3[], color: string, thickness: number, closed = false) {
  return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points, closed), Math.max(12, points.length * 3), thickness, 5, closed), new T.MeshBasicMaterial({ color }))
}

function orbit(radius: number, height: number, rise: number, phase: number, turns = 1) {
  return Array.from({ length: 28 }, (_, index) => {
    const p = index / 27
    const angle = phase + p * Math.PI * 2 * turns
    return new T.Vector3(Math.sin(angle) * radius, height + (p - 0.5) * rise, Math.cos(angle) * radius)
  })
}

function shape(id: FruitId) {
  const root = new T.Group()
  const core = new T.Group()
  root.add(core)
  const { color, accent } = fruits[id]
  const rind = new T.MeshStandardMaterial({ color: id === 'loi' ? '#6546ad' : id === 'phong' ? '#308d77' : '#aa604e', emissive: accent, emissiveIntensity: 0.26, roughness: 0.34, metalness: 0.24 })
  const flesh = new T.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.5, clearcoat: 0.75, roughness: 0.30 })
  if (id === 'loi') {
    const body = new T.Mesh(new T.IcosahedronGeometry(0.39, 1), rind)
    body.scale.set(0.86, 1.22, 0.86)
    core.add(body)
    for (let i = 0; i < 5; i++) {
      const seam = [0.02, 0.19, 0.18, 0.35, 0.41, 0.31, 0.08].map((r, j) => {
        const angle = i * Math.PI * 0.4 + (j % 2) * 0.21
        return new T.Vector3(Math.sin(angle) * (r * 0.82 + 0.024), 0.45 - j * 0.133, Math.cos(angle) * (r * 0.82 + 0.024))
      })
      core.add(tube(seam, color, 0.016))
    }
    core.add(tube(orbit(0.52, 0.04, 0.32, 0, 0.8).map((p, i) => p.multiplyScalar(i % 4 === 0 ? 1.12 : 1)), color, 0.012))
    core.add(tube([new T.Vector3(0, 0.37, 0), new T.Vector3(0.015, 0.51, 0), new T.Vector3(0.17, 0.56, 0.04), new T.Vector3(0.18, 0.48, 0.04)], accent, 0.038))
  } else if (id === 'phong') {
    const body = new T.Mesh(new T.SphereGeometry(0.38, 22, 16), rind)
    body.scale.set(0.89, 1.12, 0.89)
    core.add(body)
    for (let i = 0; i < 3; i++) {
      core.add(tube(orbit(0.38 + i * 0.075, i * 0.13 - 0.13, 0.26, i * 2.09, 0.9), i === 1 ? '#e2ffdc' : color, 0.024 - i * 0.005))
    }
    const leaf = new T.Mesh(new T.SphereGeometry(0.19, 12, 8), flesh)
    leaf.scale.set(1.25, 0.19, 0.51)
    leaf.rotation.z = 0.52
    leaf.position.set(0.15, 0.42, 0)
    core.add(leaf)
  } else {
    const shell = new T.Mesh(new T.SphereGeometry(0.36, 20, 12), rind)
    shell.scale.set(1.30, 0.85, 0.91)
    core.add(shell)
    for (const side of [-1, 1]) {
      const pole = new T.Mesh(new T.SphereGeometry(0.24, 18, 12), side > 0 ? flesh : new T.MeshPhysicalMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.6, roughness: 0.32 }))
      pole.position.x = side * 0.31
      pole.scale.set(0.78, 0.98, 0.94)
      core.add(pole)
      const magneticLine = tube(orbit(0.48, 0, 0, side, 0.5).map((p) => new T.Vector3(p.x * 1.34, p.z * 0.83, p.y)), side > 0 ? '#ff745d' : accent, 0.019)
      magneticLine.rotation.x = side * 0.74
      core.add(magneticLine)
    }
    core.add(tube(orbit(0.31, 0, 0, 0, 0.99).map((p) => new T.Vector3(0, p.x, p.z)), '#ffbc8a', 0.028, true))
  }
  const halo = glow(root, color, 0, 0, 0, 2.4, 2.4, 0.75)
  const base = new T.Mesh(new T.RingGeometry(0.62, 0.67, 30), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.73, side: T.DoubleSide, depthWrite: false }))
  base.rotation.x = -Math.PI / 2
  base.position.y = 0.11
  return { root, core, halo, base }
}

export function createFruitVisuals(scene: T.Scene) {
  const pickups = fruitIds.map((id, index) => {
    const model = shape(id)
    const { x, z } = fruits[id].position
    model.base.position.set(x, 0.115, z)
    model.root.position.set(x, 1.25, z)
    scene.add(model.root, model.base)
    return { id, index, ...model }
  })
  type Effect = { mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; at: number; duration: number; radius: number; lift: number }
  const effects: Effect[] = []

  function add(mesh: Effect['mesh'], at: number, duration: number, radius = 0, lift = 0) {
    effects.push({ mesh, at, duration, radius, lift })
    scene.add(mesh)
  }
  function stroke(color: string, from: Position, to: Position, time: number, seconds: number, jagged: boolean) {
    const a = new T.Vector3(from.x, from.y, from.z)
    const b = new T.Vector3(to.x, to.y, to.z)
    if (a.distanceToSquared(b) < 0.001) return
    const line = Array.from({ length: 6 }, (_, i) => {
      const p = i / 5
      const point = a.clone().lerp(b, p)
      const wave = Math.sin(p * Math.PI) * (jagged ? 0.20 : 0.14)
      point.x += Math.cos(i * 4.4) * wave
      point.y += Math.sin(i * 3.2 + 1) * wave
      return point
    })
    const mesh = tube(line, color, jagged ? 0.035 : 0.026)
    mesh.material.transparent = true
    mesh.material.depthWrite = false
    add(mesh, time, seconds)
  }

  return {
    update(time: number, animation: number, respawn: Record<FruitId, number>) {
      for (const pickup of pickups) {
        pickup.root.visible = pickup.base.visible = time >= respawn[pickup.id]
        const wave = animation * 2.9 + pickup.index
        pickup.root.position.y = 1.19 + Math.sin(wave) * 0.155
        pickup.core.rotation.y = animation * (pickup.id === 'loi' ? 1.24 : 0.85) + pickup.index
        pickup.core.rotation.z = Math.cos(wave) * 0.075
        pickup.halo.material.opacity = 0.61 + Math.sin(wave * 1.5) * 0.12
        pickup.base.scale.setScalar(1 + 0.11 * Math.cos(wave))
      }
      for (let i = effects.length - 1; i >= 0; i--) {
        const { mesh, at, duration, radius, lift } = effects[i]
        const t = (time - at) / duration
        if (t >= 1) {
          mesh.removeFromParent()
          mesh.geometry.dispose()
          mesh.material.dispose()
          effects.splice(i, 1)
        } else {
          mesh.material.opacity = Math.max(0, 1 - t) * 0.92
          if (radius) mesh.scale.setScalar(Math.max(0.35, radius * (0.14 + t * 0.86)))
          mesh.position.y += lift * 0.012 * (1 - t)
        }
      }
    },
    pulse(id: FruitId, point: Position, radius: number, time: number, lift = 0) {
      for (const [i, color] of [fruits[id].color, fruits[id].accent].entries()) {
        const mesh = new T.Mesh(new T.RingGeometry(i ? 0.89 : 0.97, i ? 0.93 : 1, 42), new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: true, depthWrite: false }))
        mesh.rotation.x = -Math.PI / 2
        mesh.position.set(point.x, point.y + 0.10 + i * 0.16, point.z)
        mesh.scale.setScalar(radius * 0.14)
        add(mesh, time, 0.52 + i * 0.17, radius, lift)
      }
    },
    trail(id: FruitId, from: Position, to: Position, time: number) {
      stroke(fruits[id].color, from, to, time, id === 'loi' ? 0.30 : 0.58, id === 'loi')
    },
    tether(from: Position, to: Position, time: number) {
      stroke(fruits.tu.color, from, to, time, 0.23, false)
      stroke(fruits.tu.accent, { ...from, y: from.y + 0.17 }, { ...to, y: to.y + 0.25 }, time, 0.23, false)
    },
  }
}
