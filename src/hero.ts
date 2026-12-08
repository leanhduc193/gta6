import * as T from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { personModel, shadow } from './models'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const modelURL = (name: string) => `${import.meta.env.BASE_URL}models/${name}.glb`
let personAsset: ReturnType<GLTFLoader['loadAsync']> | undefined

type Resident = { top: string; trousers: string; skin: string; stature: number }

function surfaceStitch(rig: T.Object3D, boneName: string, meshName: string, points: [number, number][], color: string, thickness: number) {
  const bone = rig.getObjectByName(boneName)
  const mesh = rig.getObjectByName(meshName)
  if (!bone || !mesh) return
  const ray = new T.Raycaster()
  const line: T.Vector3[] = []
  for (const [x, y] of points) {
    ray.set(new T.Vector3(x, y, 0.5), new T.Vector3(0, 0, -1))
    const hit = ray.intersectObject(mesh, true)[0]
    if (!hit) return
    hit.point.z += thickness * 0.45
    line.push(bone.worldToLocal(hit.point))
  }
  const seam = new T.TubeGeometry(new T.CatmullRomCurve3(line), 12, thickness, 5, false)
  bone.add(new T.Mesh(seam, new T.MeshStandardMaterial({ color, roughness: 0.86 })))
}

function addClothingAndFaceDetails(scene: T.Object3D) {
  scene.updateMatrixWorld(true)
  surfaceStitch(scene, 'Head', 'Casual_Head', [[-0.020, 1.613], [-0.01, 1.611], [0, 1.609], [0.012, 1.611], [0.021, 1.613]], '#98635b', 0.00165)
  surfaceStitch(scene, 'Head', 'Casual_Head', [[-0.012, 1.606], [0, 1.603], [0.013, 1.606]], '#c18b76', 0.0019)
  surfaceStitch(scene, 'Chest', 'Casual_Body', [[-0.031, 1.484], [-0.041, 1.434], [-0.039, 1.398]], '#c6beab', 0.0029)
  surfaceStitch(scene, 'Chest', 'Casual_Body', [[0.035, 1.484], [0.045, 1.432], [0.047, 1.381]], '#c6beab', 0.0029)
}

export function createHero(resident?: Resident) {
  const root = new T.Group()
  root.name = resident ? 'Người đi bộ trên đại lộ' : 'Nhân vật chính'
  const placeholder = personModel(resident?.top ?? '#78d5d1', resident?.trousers ?? '#4b3d65', resident?.skin ?? '#bc795f', !resident)
  placeholder.contact.visible = !!resident
  root.add(placeholder.root)
  let mixer: T.AnimationMixer | undefined
  let idle: T.AnimationAction | undefined
  let walk: T.AnimationAction | undefined
  let run: T.AnimationAction | undefined
  let stride = 0
  let phase = 0

  personAsset ??= loader.loadAsync(modelURL('nhan-vat'))
  const ready = personAsset.then(({ scene: template, animations }) => {
    const scene = clone(template)
    const b = new T.Box3().setFromObject(scene)
    const colors: Record<string, string | undefined> = { Purple: resident?.top, LightBlue: resident?.trousers, Skin: resident?.skin }
    const variants = new Map<T.Material, T.Material>()
    function tint(material: T.Material) {
      const color = colors[material.name]
      if (!color || !(material instanceof T.MeshStandardMaterial)) return material
      const saved = variants.get(material)
      if (saved) return saved
      const variant = material.clone()
      variant.color.set(color)
      variants.set(material, variant)
      return variant
    }
    scene.traverse((object) => {
      if (object instanceof T.SkinnedMesh) {
        object.frustumCulled = false
        if (resident) object.material = Array.isArray(object.material) ? object.material.map(tint) : tint(object.material)
      }
    })
    if (!resident) addClothingAndFaceDetails(scene)
    const stature = resident?.stature ?? 1
    root.scale.setScalar(stature)
    scene.position.y = -b.min.y
    mixer = new T.AnimationMixer(scene)
    const actions = ['Idle_Neutral', 'Walk', 'Run'].map((name) => {
      const clip = T.AnimationClip.findByName(animations, name)
      if (!clip) throw new Error(`Thiếu hoạt ảnh ${name}`)
      return mixer!.clipAction(clip).play()
    })
    idle = actions[0]
    walk = actions[1]
    run = actions[2]
    walk.setEffectiveWeight(0)
    run.setEffectiveWeight(0)
    mixer.update(0)
    root.remove(placeholder.root)
    if (resident) shadow(root, -0.11, 0.12, 1.23, 1.48, 0.71)
    root.add(scene)
  })

  return {
    root, ready,
    animate(dt: number, speed: number) {
      stride = T.MathUtils.damp(stride, Math.min(speed, 6.5), speed > stride ? 7 : 12, dt)
      if (!mixer || !idle || !walk || !run) {
        phase += dt * stride * 2
        placeholder.animate(phase, 0.82 * stride / 6.5)
        return
      }
      const move = T.MathUtils.smoothstep(stride, 0.15, 1.75)
      const jog = T.MathUtils.smoothstep(stride, 2.4, 5.6)
      idle.setEffectiveWeight(1 - move)
      walk.setEffectiveWeight(move * (1 - jog))
      run.setEffectiveWeight(move * jog)
      walk.setEffectiveTimeScale(T.MathUtils.clamp(stride / 1.7, 0.5, 1.65))
      run.setEffectiveTimeScale(T.MathUtils.clamp(stride / 5.3, 0.7, 1.23))
      mixer.update(dt)
    },
  }
}

function addPlate(body: T.Group, model: T.Group) {
  body.updateMatrixWorld(true)
  const ray = new T.Raycaster(body.localToWorld(new T.Vector3(0, 0.58, -3.0)), new T.Vector3(0, 0, 1).transformDirection(body.matrixWorld))
  const rear = ray.intersectObject(model, true)[0]
  if (!rear) return
  const plate = document.createElement('canvas')
  plate.width = 256
  plate.height = 80
  const ctx = plate.getContext('2d')!
  ctx.fillStyle = '#f5e2c7'
  ctx.fillRect(0, 0, 256, 80)
  ctx.strokeStyle = '#3f3438'
  ctx.lineWidth = 4
  ctx.strokeRect(6, 6, 244, 68)
  ctx.fillStyle = '#3f3438'
  ctx.font = 'bold 43px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('VL · 041', 128, 57)
  const map = new T.CanvasTexture(plate)
  map.colorSpace = T.SRGBColorSpace
  const panel = new T.Mesh(new T.PlaneGeometry(0.37, 0.115), new T.MeshStandardMaterial({ map, roughness: 0.63 }))
  panel.rotation.y = Math.PI
  panel.position.copy(body.worldToLocal(rear.point)).z -= 0.018
  body.add(panel)
}

export function upgradeStarterCar(body: T.Group) {
  const wheels: T.Object3D[] = []
  const ready = loader.loadAsync(modelURL('gio-nom')).then(({ scene }) => {
    const bounds = new T.Box3().setFromObject(scene)
    const center = bounds.getCenter(new T.Vector3())
    scene.scale.set(0.82, 1.16, 1)
    scene.position.set(-center.x * scene.scale.x, -bounds.min.y * scene.scale.y, -center.z)
    const materials = new Map<T.Material, T.Material>()
    const painted = (material: T.Material) => {
      if (!(material instanceof T.MeshStandardMaterial) || !/Paint|Glass/.test(material.name)) return material
      const previous = materials.get(material)
      if (previous) return previous
      const isGlass = material.name === 'Glass'
      const surface = new T.MeshPhysicalMaterial({
        color: material.color, roughness: isGlass ? 0.27 : material.roughness + 0.035, metalness: material.metalness,
        clearcoat: isGlass ? 0.35 : 0.63, clearcoatRoughness: isGlass ? 0.23 : 0.31,
        envMapIntensity: isGlass ? 0.79 : 0.75,
      })
      materials.set(material, surface)
      return surface
    }
    scene.traverse((object) => {
      if (/^Wheel(?:Front|Rear)[LR](?:Rim)?$/.test(object.name)) wheels.push(object)
      if (object instanceof T.Mesh) {
        object.material = Array.isArray(object.material) ? object.material.map(painted) : painted(object.material)
      }
    })
    body.clear()
    body.add(scene)
    addPlate(body, scene)
  })
  return {
    ready,
    roll(meters: number) {
      for (const wheel of wheels) wheel.rotateX(meters / 0.384)
    },
  }
}
