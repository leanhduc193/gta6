import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Footprint } from './map'
import { glow, Scenery, shadow } from './models'

const faceTrim = '#d4a993'
const bronze = '#594748'
const cream = '#e5c3a0'
const rounded = new Map<string, T.BufferGeometry>()
const surfaces = new Map<string, T.MeshStandardMaterial>()

function finish(color: string) {
  let surface = surfaces.get(color)
  if (!surface) {
    surface = new T.MeshStandardMaterial({ color, roughness: 0.7 })
    surfaces.set(color, surface)
  }
  return surface
}

function edge(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.04) {
  const key = `${w}/${h}/${d}/${r}`
  let geometry = rounded.get(key)
  if (!geometry) {
    geometry = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.24, h * 0.24, d * 0.24))
    rounded.set(key, geometry)
  }
  const mesh = new T.Mesh(geometry, mat)
  mesh.position.set(x, y, z)
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function fineGrain(color: string, grain: number, scaleX: number, scaleY: number, paving = false) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 256, 256)
  const image = ctx.getImageData(0, 0, 256, 256)
  let seed = 21481
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const shade = (seed / 4294967296 - 0.5) * grain
    for (let channel = 0; channel < 3; channel++) image.data[i + channel] += shade
  }
  ctx.putImageData(image, 0, 0)
  if (paving) {
    ctx.strokeStyle = '#58444d55'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(0.5, 0); ctx.lineTo(0.5, 256)
    ctx.moveTo(128, 0); ctx.lineTo(128, 128)
    ctx.moveTo(0, 128); ctx.lineTo(256, 128)
    ctx.moveTo(64, 128); ctx.lineTo(64, 256)
    ctx.moveTo(192, 128); ctx.lineTo(192, 256)
    ctx.moveTo(0, 255.5); ctx.lineTo(256, 255.5)
    ctx.stroke()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(scaleX, scaleY)
  texture.anisotropy = 6
  return texture
}

function floor(scene: T.Group, mat: T.Material, x: number, z: number, w: number, d: number, y: number) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x, y, z)
  mesh.receiveShadow = true
  scene.add(mesh)
}

function cafeGlass() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const glass = ctx.createLinearGradient(0, 0, 0, 128)
  glass.addColorStop(0, '#b2b8b9')
  glass.addColorStop(0.29, '#637f86')
  glass.addColorStop(0.62, '#627078')
  glass.addColorStop(0.66, '#ac8682')
  glass.addColorStop(1, '#4e626a')
  ctx.fillStyle = glass
  ctx.fillRect(0, 0, 256, 128)
  ctx.fillStyle = '#f0d1a22d'
  ctx.beginPath()
  ctx.moveTo(121, 0); ctx.lineTo(147, 0); ctx.lineTo(85, 128); ctx.lineTo(62, 128)
  ctx.closePath(); ctx.fill()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshPhysicalMaterial({ map, color: '#c6d5d4', metalness: 0.25, roughness: 0.31, clearcoat: 0.45, clearcoatRoughness: 0.26, envMapIntensity: 0.8 })
}

export function boulevardSurface(scene: T.Group, set: Scenery) {
  const asphalt = new T.MeshStandardMaterial({ map: fineGrain('#4b4549', 13, 4.6, 13), roughness: 0.89 })
  floor(scene, asphalt, 35, 36, 14.02, 46.0, 0.018)
  floor(scene, new T.MeshStandardMaterial({ map: fineGrain('#55494e', 13, 8, 2.8), roughness: 0.9 }), 15.1, 30, 23.8, 10.0, 0.018)
  const paving = new T.MeshStandardMaterial({ map: fineGrain('#9e8178', 7, 2, 22, true), roughness: 0.86 })
  floor(scene, paving, 44.2, 36, 3.95, 46, 0.083)
  const sidewalk = new T.MeshStandardMaterial({ map: fineGrain('#9e827e', 8, 2, 9, true), roughness: 0.86 })
  for (const [z, length] of [[47.3, 23.3], [18.6, 12.7]]) {
    edge(scene, finish('#987b73'), 26.75, 0.031, z, 2.37, 0.092, length, 0.055)
    floor(scene, sidewalk, 26.75, z, 2.32, length - 0.04, 0.081)
    set.box('#ba9b86', 27.92, 0.081, z, 0.14, 0.035, length)
  }
  for (const [x, z, angle] of [[45.1, 51.1, 0], [45.15, 17, -0.4], [26.15, 39.9, 0.3], [26.3, 21.6, 0.5]]) {
    if (x > 40) boulevardPalm(scene, x, z, angle)
    else planter(scene, x, z, angle)
  }
  for (const x of [29.2, 40.8]) {
    for (const z of [42, 21]) {
      set.box('#585159', x, 0.035, z, 0.44, 0.034, 0.62)
      for (let i = -2; i <= 2; i++) set.box('#292732', x, 0.055, z + i * 0.1, 0.36, 0.009, 0.028)
    }
  }
}

export function boulevardBuilding(scene: T.Group, set: Scenery, b: Footprint, index: number) {
  const { x, z, w, h, d } = b
  const paint = index === 0 ? '#c49a85' : index === 5 ? '#a78e9b' : '#b79b93'
  const glass = cafeGlass()
  const structure = edge(scene, finish(paint), x, h / 2, z, w, h, d, 0.23)
  structure.castShadow = true
  edge(scene, finish('#877679'), x, 0.25, z, w + 0.16, 0.5, d + 0.16, 0.12)
  edge(scene, finish(faceTrim), x, 3.18, z, w + 0.24, 0.20, d + 0.25, 0.035)
  edge(scene, finish(cream), x, h - 0.23, z, w + 0.48, 0.31, d + 0.48, 0.075).castShadow = true
  edge(scene, finish(paint), x, h + 0.06, z, w - 0.145, 0.27, d - 0.15, 0.1)
  edge(scene, finish('#747078'), x - w * 0.27, h + 0.51, z + d * 0.21, 2.5, 0.74, 2.1, 0.14)
  shadow(scene, x, z, w + 7.2, d + 7.2, 0.55)

  for (const [fx, fz, length, angle] of [[x + w / 2, z, d, Math.PI / 2], [x, z + d / 2, w, 0]]) {
    const facade = new T.Group()
    facade.position.set(fx, 0, fz)
    facade.rotation.y = angle
    scene.add(facade)
    const bays = Math.floor((length - 1) / 2.65)
    for (let i = 0; i < bays; i++) {
      const at = (i - (bays - 1) / 2) * 2.65
      const door = i === Math.floor(bays / 2)
      const width = door ? 1.34 : 2.11
      shopWindow(facade, glass, at, 1.52, width, door ? 2.45 : 2.04, door)
      if (i !== bays - 1) {
        edge(facade, finish(faceTrim), at + 1.32, 1.62, 0.044, 0.15, 3.0, 0.16, 0.034)
      }
      if (index === 0 && angle && i % 2 === 0) {
        const color = '#ffe2b8'
        edge(facade, finish(bronze), at - 1.18, 2.29, 0.17, 0.18, 0.42, 0.24)
        edge(facade, new T.MeshBasicMaterial({ color }), at - 1.18, 2.29, 0.301, 0.112, 0.28, 0.025)
        glow(facade, color, at - 1.18, 2.29, 0.33, 0.64, 0.78, 0.4)
      }
      for (let y = 4.35; y < h - 0.65; y += 2.23) {
        shopWindow(facade, glass, at, y, 1.42, 1.54, false)
        if ((angle && i % 2 === 0) || (!angle && i === 1)) balcony(facade, at, y - 0.81, index)
        else edge(facade, finish(cream), at, y - 0.83, 0.107, 1.61, 0.125, 0.28)
      }
    }
    if (angle || index === 0) awning(facade, length - 1.65, index === 0 ? '#597c77' : '#856376')
  }
  // Cornices catch the grazing sunlight along the visible rounded corner.
  set.box('#8f6f68', x, h - 0.43, z, w + 0.19, 0.10, d + 0.18)
}

function shopWindow(parent: T.Object3D, glass: T.Material, x: number, y: number, w: number, h: number, door: boolean) {
  edge(parent, finish(cream), x, y, 0.022, w + 0.17, h + 0.19, 0.13, 0.05)
  const outer = new T.Mesh(new T.PlaneGeometry(w, h), finish(bronze))
  outer.position.set(x, y, 0.097)
  parent.add(outer)
  const pane = new T.Mesh(new T.PlaneGeometry(w - 0.12, h - 0.13), glass)
  pane.position.set(x, y, 0.103)
  parent.add(pane)
  edge(parent, finish(bronze), x, y + h * 0.21, 0.12, w, 0.043, 0.075)
  if (door) edge(parent, finish('#bd9a76'), x - w * 0.32, y - 0.03, 0.155, 0.035, 0.27, 0.07, 0.022)
  else edge(parent, finish(bronze), x, y, 0.126, 0.046, h - 0.07, 0.09)
}

function awning(parent: T.Object3D, width: number, color: string) {
  const awning = new T.Group()
  awning.position.set(0, 2.93, 0.61)
  awning.rotation.x = 0.17
  parent.add(awning)
  edge(awning, finish(color), 0, 0, 0, width, 0.105, 1.26, 0.05).castShadow = true
  edge(awning, finish(color), 0, -0.105, 0.59, width - 0.04, 0.25, 0.12, 0.035)
  edge(awning, finish('#b2aaa0'), 0, -0.085, 0.659, width - 0.14, 0.025, 0.02)
  for (let x = -width / 2 + 0.42; x < width / 2; x += 1.05) {
    edge(awning, finish('#ffffff'), x, 0.057, 0, 0.015, 0.015, 1.12, 0.004)
  }
}

function balcony(parent: T.Group, x: number, y: number, index: number) {
  const width = 1.95
  edge(parent, finish('#b8907e'), x, y, 0.42, width, 0.19, 0.87, 0.075).castShadow = true
  edge(parent, finish(bronze), x, y + 0.67, 0.81, width - 0.08, 0.052, 0.065, 0.02)
  for (let i = -4; i <= 4; i++) edge(parent, finish(bronze), x + i * 0.20, y + 0.4, 0.81, 0.039, 0.55, 0.041, 0.01)
  for (const side of [-1, 1]) edge(parent, finish(bronze), x + side * 0.92, y + 0.67, 0.44, 0.052, 0.06, 0.8, 0.015)
  if (index === 0) {
    edge(parent, finish('#a26a58'), x + 0.57, y + 0.205, 0.47, 0.49, 0.29, 0.25, 0.065)
    foliage(parent, x + 0.58, y + 0.44, 0.47, 0.28)
  }
}

const shrub = new T.SphereGeometry(1, 12, 9)

function foliage(parent: T.Object3D, x: number, y: number, z: number, size: number) {
  const tints = ['#42665b', '#577763', '#657b60']
  for (let i = 0; i < 6; i++) {
    const crown = new T.Mesh(shrub, finish(tints[i % tints.length]))
    crown.position.set(x + Math.sin(i * 2.4) * size * 0.64, y + Math.cos(i * 2) * size * 0.49, z + Math.cos(i * 2.4) * size * 0.47)
    crown.scale.set(size * 0.62, size * 0.57, size * 0.54)
    crown.castShadow = true
    parent.add(crown)
  }
}

function planter(scene: T.Group, x: number, z: number, angle: number) {
  const plant = new T.Group()
  plant.position.set(x, 0.075, z)
  plant.rotation.y = angle
  scene.add(plant)
  const pot = new T.Mesh(new T.CylinderGeometry(0.33, 0.24, 0.48, 20), finish('#a27264'))
  pot.position.y = 0.25
  pot.castShadow = true
  plant.add(pot)
  foliage(plant, 0, 0.86, 0, 0.46)
}

function boulevardPalm(scene: T.Group, x: number, z: number, angle: number) {
  const height = z > 40 ? 6.9 : 5.65
  const lean = (t: number) => 0.67 * t * t
  const trunkPoints = Array.from({ length: 8 }, (_, i) => new T.Vector3(x + lean(i / 7), i / 7 * height, z + i * 0.048))
  for (let i = 1; i < trunkPoints.length; i++) {
    const a = trunkPoints[i - 1]
    const b = trunkPoints[i]
    const baseR = 0.16 - (i - 1) * 0.011
    const trunk = new T.Mesh(new T.CylinderGeometry(baseR - 0.011, baseR, a.distanceTo(b) + 0.025, 14), finish(i % 3 ? '#876e61' : '#8d7465'))
    trunk.position.copy(a).lerp(b, 0.5)
    trunk.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    trunk.castShadow = true
    scene.add(trunk)
  }
  const crown = trunkPoints[trunkPoints.length - 1]
  const positions: number[] = []
  const indices: number[] = []
  const colors: number[] = []
  const green = new T.Color()
  for (let i = 0; i < 13; i++) {
    const azimuth = angle + i * 2.39996
    const dx = Math.sin(azimuth)
    const dz = Math.cos(azimuth)
    const length = 2.0 + (i % 5) * 0.22
    const pitch = i % 3 * 0.21 - 0.18
    const start = positions.length / 3
    for (let j = 0; j <= 10; j++) {
      const t = j / 10
      const along = length * t
      const height = 1.28 * Math.sin(t * Math.PI * 0.92) + pitch * t - 1.38 * t * t
      const spread = 0.41 * Math.sin(Math.PI * t) * (1 - 0.35 * t) + 0.005
      for (const side of [-1, 0, 1]) {
        positions.push(crown.x + dx * along - dz * spread * side, crown.y + height - Math.abs(side) * spread * 0.33, crown.z + dz * along + dx * spread * side)
        green.set(side === 0 ? '#537b62' : i % 2 ? '#416b58' : '#648362')
        colors.push(green.r, green.g, green.b)
      }
      if (j < 10) {
        for (let k = 0; k < 2; k++) {
          const a = start + j * 3 + k
          indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const leaves = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.8 }))
  leaves.castShadow = true
  scene.add(leaves)
}

export function mergeBoulevard(root: T.Group) {
  const batches = new Map<string, T.Mesh<T.BufferGeometry, T.Material>[]>()
  root.updateMatrixWorld(true)
  root.traverse((object) => {
    if (!(object instanceof T.Mesh) || Array.isArray(object.material)) return
    const key = `${object.material.id}/${object.castShadow}/${object.receiveShadow}`
    const batch = batches.get(key) ?? []
    batch.push(object)
    batches.set(key, batch)
  })
  for (const batch of batches.values()) {
    if (batch.length < 2) continue
    const geometries = batch.map(({ geometry, matrixWorld }) => (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(matrixWorld))
    const merged = mergeGeometries(geometries)
    geometries.forEach((geometry) => geometry.dispose())
    if (!merged) continue
    const mesh = new T.Mesh(merged, batch[0].material)
    mesh.castShadow = batch[0].castShadow
    mesh.receiveShadow = batch[0].receiveShadow
    root.add(mesh)
    batch.forEach((item) => item.removeFromParent())
  }
}
