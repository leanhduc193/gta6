import * as T from 'three'

const cube = new T.BoxGeometry(1, 1, 1)
const materials = new Map<string, T.Material>()

export function material(color: string, glow = false) {
  const key = `${color}/${glow}`
  let mat = materials.get(key)
  if (!mat) {
    mat = glow ? new T.MeshBasicMaterial({ color }) : new T.MeshStandardMaterial({ color, roughness: 0.84 })
    materials.set(key, mat)
  }
  return mat
}

export function box(parent: T.Object3D, color: string, x: number, y: number, z: number, w: number, h: number, d: number, glow = false) {
  const mesh = new T.Mesh(cube, material(color, glow))
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  parent.add(mesh)
  return mesh
}

export class Scenery {
  private batches = new Map<T.Material, T.Matrix4[]>()
  private dummy = new T.Object3D()

  box(color: string, x: number, y: number, z: number, w: number, h: number, d: number, glow = false, rz = 0, ry = 0, rx = 0) {
    const mat = material(color, glow)
    const batch = this.batches.get(mat) ?? []
    this.dummy.position.set(x, y, z)
    this.dummy.scale.set(w, h, d)
    this.dummy.rotation.set(rx, ry, rz)
    this.dummy.updateMatrix()
    batch.push(this.dummy.matrix.clone())
    this.batches.set(mat, batch)
  }

  addTo(scene: T.Scene) {
    for (const [mat, matrices] of this.batches) {
      const mesh = new T.InstancedMesh(cube, mat, matrices.length)
      matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix))
      mesh.computeBoundingSphere()
      scene.add(mesh)
    }
  }
}

const shadowTexture = radialTexture([[0, '#000b'], [0.45, '#0008'], [1, '#0000']])
const glowTexture = radialTexture([[0, '#fff'], [0.16, '#fff9'], [0.44, '#fff3'], [1, '#fff0']])

function radialTexture(stops: [number, string][]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [position, color] of stops) gradient.addColorStop(position, color)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(canvas)
}

export function shadow(parent: T.Object3D, x: number, z: number, w: number, d: number, opacity = 0.8) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x, 0.054, z)
  parent.add(mesh)
  return mesh
}

export function glow(parent: T.Object3D, color: string, x: number, y: number, z: number, w: number, h = w, opacity = 0.65) {
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: glowTexture, color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false }))
  sprite.position.set(x, y, z)
  sprite.scale.set(w, h, 1)
  parent.add(sprite)
  return sprite
}

export function groundGlow(parent: T.Object3D, color: string, x: number, z: number, w: number, d: number, opacity: number) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: glowTexture, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x, 0.091, z)
  parent.add(mesh)
}

function panel(parent: T.Object3D, corners: number[][], color: string) {
  const geo = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(corners.flat(), 3))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ color, roughness: 0.53, side: T.DoubleSide })
  parent.add(new T.Mesh(geo, mat))
}

const wheel = new T.CylinderGeometry(0.355, 0.355, 0.29, 10)
const hub = new T.CylinderGeometry(0.219, 0.219, 0.3, 8)

export function carModel(color: string, stripe: string, hero = false) {
  const root = new T.Group()
  const body = new T.Group()
  root.add(body)
  shadow(root, 0, 0, 4.1, 6.6)
  box(body, '#17202e', 0, 0.38, 0, 1.95, 0.36, 4.42)
  box(body, color, 0, 0.69, 0, 2.04, 0.46, 4.36)
  box(body, color, 0, 0.94, 1.36, 1.98, 0.14, 1.52)
  box(body, color, 0, 0.93, -1.62, 2.02, 0.18, 1.07)
  box(body, stripe, 0, 0.94, -2.126, 1.99, 0.08, 0.055)
  box(body, '#191b2a', 0, 0.66, -2.194, 1.85, 0.28, 0.095)
  box(body, '#30364a', 0, 0.5, -2.228, 2, 0.11, 0.09)
  box(body, '#ffd2a1', 0, 0.66, -2.248, 0.37, 0.15, 0.02, true)
  box(body, '#7e3d63', 0, 0.669, -2.264, 0.24, 0.023, 0.01)
  box(body, '#101a29', 0, 0.67, 2.188, 1.86, 0.24, 0.075)
  box(body, color, 0, 1.56, -0.15, 1.51, 0.125, 1.45)
  panel(body, [[-0.94, 0.98, 1.1], [0.94, 0.98, 1.1], [0.75, 1.52, 0.55], [-0.75, 1.52, 0.55]], '#273e5a')
  panel(body, [[0.94, 1.01, -1.53], [-0.94, 1.01, -1.53], [-0.75, 1.52, -0.88], [0.75, 1.52, -0.88]], '#3a4161')
  for (const side of [-1, 1]) {
    panel(body, [[side * 0.93, 0.98, 1.1], [side * 0.93, 0.98, -1.53], [side * 0.75, 1.52, -0.88], [side * 0.75, 1.52, 0.55]], '#304158')
    box(body, color, side * 0.83, 1.24, -0.16, 0.10, 0.57, 0.13).rotation.z = side * 0.30
    box(body, '#202639', side * 1.02, 1.04, 0.54, 0.24, 0.14, 0.26)
    box(body, stripe, side * 1.022, 0.66, 0, 0.02, 0.062, 3.96)
    box(body, '#ffffff', side * 0.71, 0.78, 2.231, 0.43, 0.16, 0.045, true)
    box(body, '#ff416d', side * 0.635, 0.72, -2.25, 0.54, 0.13, 0.024, true)
    box(body, '#ffad78', side * 0.87, 0.72, -2.257, 0.14, 0.11, 0.022, true)
    if (hero) glow(body, '#ff3358', side * 0.66, 0.72, -2.29, 1.54, 0.7, 0.55)
    for (const z of [-1.36, 1.37]) {
      const tyre = new T.Mesh(wheel, material('#101521'))
      tyre.rotation.z = Math.PI / 2
      tyre.position.set(side * 1.0, 0.36, z)
      body.add(tyre)
      const rim = new T.Mesh(hub, material('#9293ab'))
      rim.rotation.z = Math.PI / 2
      rim.position.set(side * 1.015, 0.36, z)
      body.add(rim)
    }
  }
  if (hero) {
    groundGlow(root, stripe, 0, 0.1, 5.4, 6.0, 0.32)
    box(body, color, 0, 1.09, -1.99, 2.11, 0.15, 0.4)
    box(body, stripe, 0, 1.162, -2.09, 2.08, 0.035, 0.09)
  }
  return { root, body }
}

export function personModel(jacket: string, trousers: string, skin: string, player = false) {
  const root = new T.Group()
  const torso = new T.Group()
  root.add(torso)
  const contact = shadow(root, 0, 0, 1.65, 1.25)
  box(torso, jacket, 0, 1.18, 0, 0.57, 0.62, 0.37)
  box(torso, trousers, 0, 0.84, 0, 0.46, 0.19, 0.32)
  box(torso, skin, 0, 1.72, 0, 0.37, 0.39, 0.36)
  box(torso, '#232238', 0, 1.94, -0.015, 0.4, 0.16, 0.4)
  box(torso, '#232238', 0, 1.79, -0.172, 0.37, 0.27, 0.065)
  box(torso, '#322437', 0, 1.73, 0.187, 0.20, 0.044, 0.013)
  if (player) {
    box(torso, '#121a30', 0, 1.20, -0.221, 0.36, 0.41, 0.17)
    box(torso, '#fc5e9b', 0, 1.21, -0.312, 0.28, 0.07, 0.02, true)
    box(torso, '#5be7df', 0, 1.93, 0.125, 0.42, 0.07, 0.3)
  }
  const arms: T.Group[] = []
  const legs: T.Group[] = []
  for (const side of [-1, 1]) {
    const arm = new T.Group()
    arm.position.set(side * 0.36, 1.45, 0)
    box(arm, jacket, 0, -0.22, 0, 0.17, 0.48, 0.21)
    box(arm, skin, 0, -0.48, 0, 0.15, 0.15, 0.16)
    torso.add(arm)
    arms.push(arm)
    const leg = new T.Group()
    leg.position.set(side * 0.133, 0.79, 0)
    box(leg, trousers, 0, -0.33, 0, 0.205, 0.66, 0.23)
    box(leg, '#202336', 0, -0.71, 0.063, 0.24, 0.15, 0.36)
    if (player) box(leg, '#e3a1a7', 0, -0.76, 0.065, 0.246, 0.072, 0.368)
    root.add(leg)
    legs.push(leg)
  }
  return {
    root, contact,
    animate(phase: number, effort: number) {
      const swing = Math.sin(phase) * effort
      legs[0].rotation.x = swing
      legs[1].rotation.x = -swing
      arms[0].rotation.x = -swing * 0.71
      arms[1].rotation.x = swing * 0.71
      torso.position.y = Math.abs(swing) * 0.075
    },
  }
}
