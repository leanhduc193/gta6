import * as T from 'three'
import '@fontsource/barlow-condensed/vietnamese-800.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-700.css'
import '@fontsource/be-vietnam-pro/latin-700.css'
import '@fontsource/be-vietnam-pro/vietnamese-800.css'
import '@fontsource/be-vietnam-pro/latin-800.css'
import './style.css'
import { createAudio } from './audio'
import { createHero, upgradeStarterCar } from './hero'
import { createHud } from './hud'
import type { Route, Stage } from './hud'
import { balance, createPowerState, fruitIds, fruits } from './fruit'
import type { FruitId, SkillKey } from './fruit'
import { createFruitVisuals } from './fruit-visuals'
import { createPowerHud } from './power-hud'
import { createTouchControls } from './touch'
import { createPatrol } from './patrol'
import type { Hull } from './patrol'
import { sweep } from './motion'
import { delivery, hitsWall, pickup, reward, spawn, starter, streetAt, supportHeight, timeLimit } from './map'
import type { Point } from './map'
import { carModel, personModel, shadow } from './models'
import { createWorld } from './world'

type Car = ReturnType<typeof carModel> & {
  name: string
  x: number
  z: number
  heading: number
  vx: number
  vz: number
  steer: number
  unlocked: boolean
  pace: number
}

type VehicleForce = { kind: 'pull' | 'push'; until: number; vx: number; vz: number; trailAt: number }
const playerRadius = 0.42

function startGame() {
  const app = document.querySelector<HTMLElement>('#app')!
  const hud = createHud(app)
  let renderer: T.WebGLRenderer
  try {
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  } catch {
    const title = app.querySelector('.briefing p')!
    title.textContent = 'Trình duyệt cần WebGL 2 để dựng thành phố. Hãy bật tăng tốc đồ họa rồi tải lại trang.'
    hud.start.disabled = true
    return
  }
  const maxPixelRatio = Math.min(window.devicePixelRatio, 1.55)
  renderer.setPixelRatio(maxPixelRatio)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.13
  hud.scene.appendChild(renderer.domElement)
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', 'Thành phố Vịnh Lam 3D')
  canvas.tabIndex = 0

  const world = createWorld()
  const camera = new T.PerspectiveCamera(58, 1, 0.09, 610)
  const audio = createAudio()
  const player = { ...createHero(), ...spawn, heading: Math.PI, y: 0, vy: 0 }
  world.scene.add(player.root)
  const playerShadow = shadow(world.scene, player.x, player.z, 1.64, 1.51, 0.75)
  const power = createPowerState()
  const fruitVisuals = createFruitVisuals(world.scene)

  function makeCar(name: string, color: string, accent: string, position: Point, heading: number, unlocked: boolean, pace: number): Car {
    const appearance = carModel(color, accent, name !== 'Gió Nồm')
    world.scene.add(appearance.root)
    appearance.root.visible = unlocked
    return { ...appearance, ...position, name, heading, vx: 0, vz: 0, steer: 0, unlocked, pace }
  }

  const dune = makeCar('Gió Nồm', '#d34d93', '#ff97c0', starter, Math.PI, true, 1)
  const bolt = makeCar('Lam Sét', '#35bcbf', '#a7fff0', reward, -Math.PI / 2, false, 1.15)
  const dockParking = { x: 24.8, z: -56.85 }
  const dockCar = makeCar('Cá Bạc', '#8888a0', '#c8e1e2', dockParking, Math.PI / 2, true, 0.96)
  const starterDetail = upgradeStarterCar(dune.body)
  void Promise.allSettled([player.ready, starterDetail.ready]).then((results) => {
    app.dataset.graphics = results.every(({ status }) => status === 'fulfilled') ? 'enhanced' : 'fallback'
    for (const result of results) if (result.status === 'rejected') console.warn('Không tải được model chi tiết.', result.reason)
  })
  const cars = [dune, bolt, dockCar]
  const traffic = makeTraffic(world.scene)
  const patrol = createPatrol(world.scene)
  const walkers = makeWalkers(world.scene)
  const forces = new Map<Hull, VehicleForce>()
  let pulled: Car | undefined
  let stage: Stage = 'intro'
  let route: Route = 'coast'
  let driving: Car | undefined
  let yaw = Math.PI
  let pitch = 0.25
  let lastLook = 0
  let pointerDragging = false
  let cameraTouch: { id: number; x: number; y: number } | undefined
  let deadline = 0
  let playTime = 0
  let dialog: 'pause' | 'swap' | undefined
  let pendingFruit: FruitId | undefined
  let message = ''
  let messageUntil = 0
  let dashLeft = 0
  let glideUntil = 0
  let skillTrailAt = 0
  let elapsed = 0
  let last = performance.now()
  let uiClock = 0
  let renderBudgetAt = last
  let renderFrames = 0
  const keys = new Set<string>()
  const cameraLook = new T.Vector3()
  const cameraGoal = new T.Vector3()
  const targetVector = new T.Vector3()
  const hudRoot = app.querySelector<HTMLElement>('.hud')!
  const touch = createTouchControls(hudRoot, { interact: () => { if (active()) interact() } })
  const powerHud = createPowerHud(app, { eat: requestFruit, skill: cast, accept: acceptDialog, cancel: closeDialog, pause: togglePause })

  function resize() {
    camera.aspect = innerWidth / Math.max(1, innerHeight)
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight)
  }
  resize()
  window.addEventListener('resize', resize)

  function playing() {
    return stage === 'pickup' || stage === 'delivery' || stage === 'free'
  }

  function active() { return playing() && !dialog }

  function held(code: string) { return keys.has(code) || touch.held(code) }

  function clearInput() {
    keys.clear()
    touch.clear()
    cameraTouch = undefined
    pointerDragging = false
  }

  function grabMouse() {
    if (touch.enabled()) return
    canvas.focus({ preventScroll: true })
    try {
      const request = canvas.requestPointerLock?.()
      if (request) void request.catch(() => {})
    } catch {
      // Dragging gives the same camera control on browsers without pointer lock.
    }
  }

  function changeStage(next: Stage, remaining = 0) {
    stage = next
    hud.changeStage(next, remaining)
    world.pickupMarker.root.visible = next === 'pickup'
    world.deliveryMarker.root.visible = next === 'delivery'
    if (next === 'success' || next === 'timeout') {
      clearInput()
      document.exitPointerLock?.()
      if (driving) driving.vx = driving.vz = 0
      audio.cue(next === 'success')
    }
  }

  function begin() {
    audio.enable()
    Object.assign(player, spawn, { heading: Math.PI, y: 0, vy: 0 })
    Object.assign(dune, starter, { heading: Math.PI, vx: 0, vz: 0, steer: 0 })
    Object.assign(bolt, reward, { heading: -Math.PI / 2, vx: 0, vz: 0, steer: 0 })
    Object.assign(dockCar, dockParking, { heading: Math.PI / 2, vx: 0, vz: 0, steer: 0 })
    patrol.reset()
    forces.clear()
    pulled = undefined
    bolt.unlocked = false
    bolt.root.visible = false
    player.root.visible = true
    driving = undefined
    deadline = 0
    dashLeft = glideUntil = 0
    messageUntil = playTime
    yaw = Math.PI
    pitch = 0.25
    clearInput()
    changeStage('pickup')
    chooseRoute('coast')
    updateCamera(1, true)
    grabMouse()
  }

  function chooseRoute(selection: Route) {
    route = selection
    hud.setRoute(selection)
  }

  hud.start.addEventListener('click', begin)
  hud.sound.addEventListener('click', () => hud.setMuted(audio.toggle()))
  hud.coast.addEventListener('click', () => chooseRoute('coast'))
  hud.alley.addEventListener('click', () => chooseRoute('alley'))
  hud.resultAction.addEventListener('click', () => {
    if (stage === 'timeout') begin()
    else if (stage === 'success') {
      changeStage('free')
      grabMouse()
    }
  })

  const controls = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyF', 'KeyZ', 'KeyX', 'Space'])
  window.addEventListener('keydown', (event) => {
    if (playing() && (event.code === 'KeyP' || (event.code === 'Escape' && dialog))) {
      event.preventDefault()
      if (!event.repeat) {
        if (dialog) closeDialog()
        else togglePause()
      }
      return
    }
    if (!active() || !controls.has(event.code)) return
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    keys.add(event.code)
    if (event.repeat) return
    if (event.code === 'KeyE') interact()
    if (event.code === 'KeyF') requestFruit()
    if (event.code === 'KeyZ') cast('z')
    if (event.code === 'KeyX') cast('x')
    if (event.code === 'KeyQ' && stage === 'delivery') chooseRoute(route === 'coast' ? 'alley' : 'coast')
  })
  window.addEventListener('keyup', (event) => keys.delete(event.code))
  window.addEventListener('blur', clearInput)
  document.addEventListener('visibilitychange', () => { if (document.hidden && active()) togglePause() })
  canvas.addEventListener('pointerdown', (event) => {
    if (!active()) return
    if (event.pointerType === 'touch') {
      if (cameraTouch) return
      cameraTouch = { id: event.pointerId, x: event.clientX, y: event.clientY }
      canvas.setPointerCapture(event.pointerId)
      return
    }
    pointerDragging = true
    grabMouse()
  })
  function releasePointer(event: PointerEvent) {
    if (event.pointerType !== 'touch') pointerDragging = false
    if (cameraTouch?.id === event.pointerId) cameraTouch = undefined
  }
  window.addEventListener('pointerup', releasePointer)
  window.addEventListener('pointercancel', releasePointer)
  canvas.addEventListener('lostpointercapture', releasePointer)
  function look(dx: number, dy: number) {
    yaw -= dx * 0.0036
    pitch = T.MathUtils.clamp(pitch + dy * 0.0028, -0.02, 0.76)
    lastLook = performance.now()
  }
  canvas.addEventListener('pointermove', (event) => {
    if (!active() || !cameraTouch || cameraTouch.id !== event.pointerId) return
    look(event.clientX - cameraTouch.x, event.clientY - cameraTouch.y)
    cameraTouch.x = event.clientX
    cameraTouch.y = event.clientY
  })
  window.addEventListener('mousemove', (event) => {
    if (!active() || (document.pointerLockElement !== canvas && !pointerDragging)) return
    look(event.movementX, event.movementY)
  })

  function closestParked(radius: number) {
    let closest: Car | undefined
    let minimum = radius
    for (const car of cars) {
      const distance = Math.hypot(player.x - car.x, player.z - car.z)
      if (!car.unlocked || car === driving || distance >= minimum) continue
      closest = car
      minimum = distance
    }
    return closest
  }

  function grounded() {
    return player.vy <= 0 && player.y <= supportHeight(player.x, player.z, playerRadius, player.y) + 0.004
  }

  function nearestCar() {
    if (player.y > 0.12 || !grounded() || dashLeft > 0) return
    if (pulled?.unlocked && Math.hypot(player.x - pulled.x, player.z - pulled.z) < 3.55) return pulled
    return closestParked(3.55)
  }

  function nearFruit() {
    if (driving || !grounded() || player.y > 0.35 || dashLeft > 0) return
    return fruitIds.find((id) => {
      const fruit = fruits[id].position
      return playTime >= power.respawnAt[id] && Math.hypot(player.x - fruit.x, player.z - fruit.z) < balance.reach
    })
  }

  function notify(text: string) {
    message = text
    messageUntil = playTime + 2.45
  }

  function showDialog(mode: 'pause' | 'swap') {
    dialog = mode
    last = performance.now()
    clearInput()
    document.exitPointerLock?.()
    powerHud.dialog(mode, power.owned, pendingFruit)
  }

  function togglePause() {
    if (active()) showDialog('pause')
  }

  function closeDialog() {
    dialog = undefined
    pendingFruit = undefined
    last = performance.now()
    powerHud.dialog(undefined)
    grabMouse()
  }

  function eat(id: FruitId) {
    power.eat(id, playTime)
    fruitVisuals.pulse(id, player, 2.5, playTime, 0.6)
    audio.cue(true)
    notify(`Đã mở khóa năng lực ${fruits[id].power}`)
  }

  function requestFruit() {
    if (!active()) return
    const id = nearFruit()
    if (!id) return
    if (power.owned === id) {
      notify(`Đang sở hữu năng lực ${fruits[id].power}`)
    } else if (power.owned) {
      pendingFruit = id
      showDialog('swap')
    } else {
      eat(id)
    }
  }

  function acceptDialog() {
    if (dialog === 'swap' && pendingFruit && nearFruit() === pendingFruit) eat(pendingFruit)
    closeDialog()
  }

  function vehicleHulls() {
    return [...cars.filter((car) => car.unlocked), ...traffic, patrol]
  }

  function blockedPlayer(x: number, z: number) {
    return hitsWall(x, z, playerRadius, player.y) || (player.y < 1.66 && vehicleHulls().some((car) => carHasPoint(car, x, z, 0.32)))
  }

  function cast(key: SkillKey) {
    const id = power.owned
    if (!active() || !id || driving || dashLeft > 0) return
    const onGround = grounded()
    if (id === 'phong' && key === 'x' && onGround) return notify('Dùng Bật gió trước')
    if ((id !== 'phong' || key === 'z') && !onGround) return notify('Cần đứng trên mặt đất')
    if (playTime < power.readyAt[key]) return notify('Kỹ năng đang hồi')
    if (power.energy < balance[key].cost) return notify('Chưa đủ năng lượng')

    if (id === 'loi') {
      if (key === 'z') {
        const test = { x: player.x, z: player.z }
        if (sweep(test, Math.sin(player.heading) * 0.14, Math.cos(player.heading) * 0.14, blockedPlayer) < 0.04) return notify('Lối lướt bị chặn')
        dashLeft = balance.dashTime
        skillTrailAt = playTime
        fruitVisuals.pulse(id, player, 1.9, playTime)
      } else {
        fruitVisuals.pulse(id, player, balance.pulseRadius, playTime)
        if (Math.hypot(player.x - patrol.x, player.z - patrol.z) <= balance.pulseRadius) {
          patrol.stun(playTime, balance.stunTime)
          fruitVisuals.trail('loi', { ...player, y: player.y + 0.9 }, { x: patrol.x, y: 1.75, z: patrol.z }, playTime)
          notify('Xe tuần tra bị khựng 2 giây')
        }
      }
    } else if (id === 'phong') {
      skillTrailAt = playTime
      if (key === 'z') {
        player.vy = balance.jumpSpeed
        fruitVisuals.pulse(id, player, 3.1, playTime, 2.2)
      } else {
        glideUntil = playTime + balance.glideTime
        fruitVisuals.pulse(id, player, 2.1, playTime, 0.85)
      }
    } else if (key === 'z') {
      const car = closestParked(balance.pullRadius)
      if (!car) return notify('Không có xe ở gần')
      const distance = Math.hypot(player.x - car.x, player.z - car.z)
      if (distance <= 3.38) return notify('Xe đã ở cạnh bạn')
      const preview = { x: car.x, z: car.z }
      if (sweep(preview, (player.x - car.x) * 0.2 / distance, (player.z - car.z) * 0.2 / distance, (x, z) => blockedCar(car, x, z, car.heading)) < 0.05) return notify('Xe bị vật cản chặn')
      pulled = car
      forces.set(car, { kind: 'pull', until: playTime + 2.6, vx: 0, vz: 0, trailAt: playTime })
      fruitVisuals.pulse(id, player, 2, playTime)
      notify(`Đang gọi xe ${car.name}`)
    } else {
      const nearby = vehicleHulls().filter((car) => {
        const distance = Math.hypot(player.x - car.x, player.z - car.z)
        return distance > 0.25 && distance <= balance.pushRadius
      })
      if (!nearby.length) return notify('Không có xe ở gần')
      for (const car of nearby) {
        const dx = car.x - player.x
        const dz = car.z - player.z
        const strength = (13.5 - 4 * Math.hypot(dx, dz) / balance.pushRadius) / Math.hypot(dx, dz)
        forces.set(car, { kind: 'push', until: playTime + 0.73, vx: dx * strength, vz: dz * strength, trailAt: playTime })
      }
      fruitVisuals.pulse(id, player, balance.pushRadius, playTime)
    }
    power.spend(key, playTime)
  }

  function interact() {
    if (driving) {
      if (Math.hypot(driving.vx, driving.vz) > 2.7) return
      const car = driving
      const { x, z, heading } = car
      const exits = [
        { x: x + Math.cos(heading) * 2.1, z: z - Math.sin(heading) * 2.1 },
        { x: x - Math.cos(heading) * 2.1, z: z + Math.sin(heading) * 2.1 },
        { x: x - Math.sin(heading) * 2.75, z: z - Math.cos(heading) * 2.75 },
        { x: x + Math.sin(heading) * 2.75, z: z + Math.cos(heading) * 2.75 },
      ]
      const spot = exits.find(({ x, z }) => !hitsWall(x, z, 0.5) && !vehicleHulls().some((other) => other !== car && carHasPoint(other, x, z, 0.48)))
      if (!spot) return
      car.vx = car.vz = 0
      Object.assign(player, spot, { heading, y: 0, vy: 0 })
      player.root.visible = true
      driving = undefined
      yaw = heading
      return
    }
    const car = nearestCar()
    if (!car) return
    driving = car
    forces.delete(car)
    pulled = undefined
    player.root.visible = false
    yaw = car.heading
    lastLook = 0
  }

  function movePlayer(dt: number) {
    const fore = Number(held('KeyW')) - Number(held('KeyS'))
    const side = Number(held('KeyD')) - Number(held('KeyA'))
    const gliding = glideUntil > playTime
    if (dashLeft > 0) {
      const start = { x: player.x, y: player.y + 0.63, z: player.z }
      const step = Math.min(dashLeft, dt) * balance.dashSpeed
      const fraction = sweep(player, Math.sin(player.heading) * step, Math.cos(player.heading) * step, blockedPlayer)
      dashLeft = fraction < 1 ? 0 : dashLeft - Math.min(dashLeft, dt)
      if (fraction && (playTime >= skillTrailAt || dashLeft <= 0)) {
        fruitVisuals.trail('loi', start, { ...player, y: player.y + 0.70 }, playTime)
        skillTrailAt = playTime + 0.024
      }
    } else if (fore || side) {
      const stride = ((gliding ? 8.5 : 6.5) * dt) / Math.hypot(fore, side)
      const dx = (Math.sin(yaw) * fore - Math.cos(yaw) * side) * stride
      const dz = (Math.cos(yaw) * fore + Math.sin(yaw) * side) * stride
      if (!blockedPlayer(player.x + dx, player.z)) player.x += dx
      if (!blockedPlayer(player.x, player.z + dz)) player.z += dz
      player.heading = approachAngle(player.heading, Math.atan2(dx, dz), 1 - Math.exp(-dt * 15))
    }
    const floor = supportHeight(player.x, player.z, playerRadius, player.y)
    player.vy = gliding ? T.MathUtils.damp(player.vy, -1.75, 4.8, dt) : player.vy - balance.gravity * dt
    const height = player.y + player.vy * dt
    if (height <= floor) {
      player.y = floor
      player.vy = 0
      glideUntil = 0
    } else {
      player.y = height
      if (power.owned === 'phong' && playTime >= skillTrailAt && (gliding || player.vy > 2)) {
        const y = player.y + (gliding ? 1.15 : 0.14)
        fruitVisuals.trail('phong', { x: player.x - 0.48, y, z: player.z }, { x: player.x + 0.48, y: y + 0.13, z: player.z + 0.18 }, playTime)
        skillTrailAt = playTime + 0.085
      }
    }
  }

  function drive(car: Car, dt: number) {
    const throttle = Number(held('KeyW')) - Number(held('KeyS'))
    const steering = Number(held('KeyA')) - Number(held('KeyD'))
    const handbrake = held('Space')
    const fx = Math.sin(car.heading)
    const fz = Math.cos(car.heading)
    const longitudinal = car.vx * fx + car.vz * fz
    const power = throttle * (Math.sign(longitudinal) === -throttle ? 27 : throttle > 0 ? 15 * car.pace : 9)
    car.steer = T.MathUtils.damp(car.steer, steering, handbrake ? 11 : 8, dt)
    const steeringRate = Math.min(2.5, Math.abs(longitudinal) * 0.35) / (1 + Math.abs(longitudinal) * 0.032)
    let heading = car.heading + car.steer * Math.sign(longitudinal) * steeringRate * dt * (handbrake ? 1.39 : 1)
    const nx = Math.sin(heading)
    const nz = Math.cos(heading)
    const along = T.MathUtils.clamp((car.vx * nx + car.vz * nz + (handbrake ? 0 : power * dt)) * Math.exp(-dt * (handbrake ? 5.9 : throttle ? 0.51 : 1.42)), -9, 23.5 * car.pace)
    const lateral = (car.vx * nz - car.vz * nx) * Math.exp(-dt * (handbrake ? 2.5 : 8))
    car.vx = nx * along + nz * lateral
    car.vz = nz * along - nx * lateral
    const x = car.x + car.vx * dt
    const z = car.z + car.vz * dt
    if (blockedCar(car, car.x, car.z, heading)) heading = car.heading
    if (blockedCar(car, x, z, heading)) {
      const canX = !blockedCar(car, x, car.z, heading)
      const canZ = !blockedCar(car, car.x, z, heading)
      if (canX && (!canZ || Math.abs(car.vx) > Math.abs(car.vz))) {
        car.x = x
        car.vx *= 0.75
        car.vz *= -0.14
      } else if (canZ) {
        car.z = z
        car.vz *= 0.75
        car.vx *= -0.14
      } else {
        car.vx *= -0.14
        car.vz *= -0.14
      }
    } else {
      car.x = x
      car.z = z
    }
    car.heading = heading
    car.body.rotation.z = T.MathUtils.damp(car.body.rotation.z, -car.steer * Math.min(0.09, Math.abs(along) * 0.006), 8, dt)
  }

  function blockedCar(car: Hull, x: number, z: number, heading: number) {
    const forwardX = Math.sin(heading)
    const forwardZ = Math.cos(heading)
    for (const offset of [-1.48, 0, 1.48]) {
      const cx = x + offset * forwardX
      const cz = z + offset * forwardZ
      if (hitsWall(cx, cz, 1.04)) return true
      if (vehicleHulls().some((other) => other !== car && carHasPoint(other, cx, cz, 0.92))) return true
      if (car !== driving && player.y < 1.5 && !driving && Math.hypot(player.x - cx, player.z - cz) < 1.35) return true
    }
    return false
  }

  function applyVehicleForces(dt: number) {
    for (const [car, force] of forces) {
      const dx = player.x - car.x
      const dz = player.z - car.z
      const range = Math.hypot(dx, dz)
      const pulling = force.kind === 'pull'
      if (playTime >= force.until || (pulling && (range <= 3.17 || driving))) {
        forces.delete(car)
        continue
      }
      const distance = pulling ? Math.min(range - 3.15, dt * 13) : 0
      const moveX = pulling ? dx * distance / range : force.vx * dt
      const moveZ = pulling ? dz * distance / range : force.vz * dt
      const fraction = sweep(car, moveX, moveZ, (x, z) => blockedCar(car, x, z, car.heading))
      if (fraction < 1) {
        forces.delete(car)
        if (pulling) notify('Xe dừng trước vật cản')
      }
      if (playTime >= force.trailAt) {
        fruitVisuals.tether({ ...player, y: player.y + 1.03 }, { x: car.x, y: 0.90, z: car.z }, playTime)
        force.trailAt = playTime + 0.07
      }
      force.vx *= Math.exp(-dt * 2.65)
      force.vz *= Math.exp(-dt * 2.65)
    }
  }

  function updateCamera(dt: number, snap = false) {
    if (stage === 'intro') {
      const sway = Math.sin(elapsed * 0.26) * 0.36
      camera.position.set(34.3 + sway, 4.4, 57.2)
      camera.lookAt(20.1, 1.65, -56)
      return
    }
    const focus = driving ?? player
    if (driving && performance.now() - lastLook > 1550) {
      yaw = approachAngle(yaw, driving.heading, 1 - Math.exp(-3.0 * dt))
      pitch = T.MathUtils.damp(pitch, 0.31, 2, dt)
    }
    let distance = driving ? 7.7 : 4.7
    const viewX = Math.sin(yaw)
    const viewZ = Math.cos(yaw)
    const shoulder = driving ? 0 : 0.7
    const height = driving ? 1.5 : player.y + 1.43
    const offset = (driving ? 0.82 : 0.43) + pitch * distance
    // Shorten the camera boom next to a building so the player stays visible in alleys.
    for (let step = 1; step <= 8; step++) {
      const factor = step / 8
      const x = focus.x + (-viewX * distance - viewZ * shoulder) * factor
      const z = focus.z + (-viewZ * distance + viewX * shoulder) * factor
      if (hitsWall(x, z, 0.14, height + offset * factor)) {
        distance *= Math.max(0.13, (step - 1) / 8)
        break
      }
    }
    cameraGoal.set(focus.x - viewX * distance - viewZ * shoulder, height + offset, focus.z - viewZ * distance + viewX * shoulder)
    cameraLook.set(focus.x + viewX * 2.3 - viewZ * shoulder * 0.35, height - pitch * 1.05, focus.z + viewZ * 2.3 + viewX * shoulder * 0.35)
    camera.position.lerp(cameraGoal, snap ? 1 : 1 - Math.exp(-dt * (driving ? 12 : 15)))
    if (hitsWall(camera.position.x, camera.position.z, 0.1, camera.position.y)) camera.position.copy(cameraGoal)
    camera.lookAt(cameraLook)
  }

  function updateMission() {
    const focus = driving ?? player
    const atStreetLevel = driving || player.y < 0.75
    if (stage === 'pickup' && atStreetLevel && Math.hypot(focus.x - pickup.x, focus.z - pickup.z) < 3.05) {
      deadline = playTime + timeLimit
      changeStage('delivery')
      audio.cue(true)
    } else if (stage === 'delivery') {
      if (playTime >= deadline) changeStage('timeout')
      else if (atStreetLevel && Math.hypot(focus.x - delivery.x, focus.z - delivery.z) < 3.4) {
        bolt.unlocked = true
        bolt.root.visible = true
        changeStage('success', deadline - playTime)
      }
    }
  }

  function drawTarget() {
    if (stage !== 'pickup' && stage !== 'delivery') return
    const destination = stage === 'delivery' ? delivery : pickup
    const origin = driving ?? player
    const distance = Math.hypot(destination.x - origin.x, destination.z - origin.z)
    targetVector.set(destination.x, 3.45, destination.z).applyMatrix4(camera.matrixWorldInverse)
    const behind = targetVector.z >= -0.1
    let xOffset = targetVector.x / (Math.max(1, Math.abs(targetVector.z)) * Math.tan(camera.fov * Math.PI / 360) * camera.aspect)
    let yOffset = targetVector.y / (Math.max(1, Math.abs(targetVector.z)) * Math.tan(camera.fov * Math.PI / 360))
    if (behind) {
      xOffset = xOffset < 0 ? -0.99 : 0.99
      yOffset = 0
    }
    const limit = Math.max(1, Math.abs(xOffset) / 0.83, Math.abs(yOffset) / 0.54)
    hud.showTarget(true, innerWidth * (0.5 + xOffset / limit / 2), innerHeight * (0.5 - yOffset / limit / 2), `${stage === 'delivery' ? 'Cảng' : 'Chợ đêm'} · ${Math.round(distance)} m`, stage === 'delivery')
  }

  function frame(now: number) {
    const realDelta = Math.max(0, (now - last) / 1000)
    const dt = Math.min(0.23, realDelta)
    if (active() || stage === 'intro') elapsed += dt
    last = now
    renderFrames++
    if (now - renderBudgetAt > 1600) {
      const frameTime = (now - renderBudgetAt) / renderFrames
      const pixelRatio = renderer.getPixelRatio()
      if (frameTime > 40 && pixelRatio > 0.55) renderer.setPixelRatio(Math.max(0.55, pixelRatio * 0.8))
      else if (frameTime < 20 && pixelRatio < maxPixelRatio) renderer.setPixelRatio(Math.min(maxPixelRatio, pixelRatio + 0.08))
      renderBudgetAt = now
      renderFrames = 0
    }
    if (active() || stage === 'intro') {
      const trafficBlockers: Point[] = [...cars.filter((car) => car.unlocked), patrol]
      if (player.root.visible && player.y < 1.7) trafficBlockers.push(player)
      for (const car of traffic) {
        if (!forces.has(car)) car.move(dt, trafficBlockers, (x, z, heading) => blockedCar(car, x, z, heading))
      }
      for (const walker of walkers) walker.move(elapsed, dt)
    }
    const oldX = player.x
    const oldZ = player.z
    if (active()) {
      const stepCount = Math.max(1, Math.ceil(dt / (1 / 90)))
      const stepTime = dt / stepCount
      for (let step = 0; step < stepCount; step++) {
        playTime += realDelta / stepCount
        power.refill(realDelta / stepCount)
        if (driving) drive(driving, stepTime)
        else movePlayer(stepTime)
        const pushed = forces.has(patrol)
        applyVehicleForces(stepTime)
        patrol.update(stepTime, playTime, driving ?? player, driving ? Math.hypot(driving.vx, driving.vz) : 0, pushed, (x, z, heading) => blockedCar(patrol, x, z, heading))
        updateMission()
        if (!playing()) break
      }
    }
    if (player.root.visible && !dialog) player.animate(dt, dt > 0 ? Math.hypot(player.x - oldX, player.z - oldZ) / dt : 0)
    if (driving === dune && active()) starterDetail.roll((dune.vx * Math.sin(dune.heading) + dune.vz * Math.cos(dune.heading)) * dt)
    player.root.position.set(player.x, player.y + 0.027, player.z)
    player.root.rotation.y = player.heading
    if (!dialog) player.root.rotation.x = T.MathUtils.damp(player.root.rotation.x, glideUntil > playTime ? 0.20 : 0, 8, dt)
    playerShadow.visible = !driving
    const surface = supportHeight(player.x, player.z, playerRadius, player.y)
    playerShadow.position.set(player.x, surface + 0.105, player.z)
    playerShadow.scale.setScalar(1 + (player.y - surface) * 0.12)
    playerShadow.material.opacity = 0.76 / (1 + (player.y - surface) * 0.29)
    for (const car of cars) {
      car.root.position.set(car.x, 0.029, car.z)
      car.root.rotation.y = car.heading
    }
    for (const car of traffic) car.draw()
    patrol.draw(playTime)
    fruitVisuals.update(playTime, elapsed, power.respawnAt)
    if (!dialog) updateCamera(dt)
    camera.updateMatrixWorld()
    world.animate(elapsed, camera)
    renderer.render(world.scene, camera)
    drawTarget()
    if (now - uiClock > 65) {
      uiClock = now
      const focus = driving ?? player
      const velocity = driving ? Math.hypot(driving.vx, driving.vz) : 0
      const near = driving ? undefined : nearestCar()
      const mobile = touch.enabled()
      app.dataset.touch = mobile ? 'true' : 'false'
      touch.update(active(), !!driving, driving ? velocity <= 2.7 : !!near)
      powerHud.update({
        playing: playing(), owned: power.owned, near: playing() ? nearFruit() : undefined, energy: power.energy,
        z: Math.max(0, power.readyAt.z - playTime), x: Math.max(0, power.readyAt.x - playTime),
        driving: !!driving, paused: !!dialog, message: messageUntil > playTime ? message : '',
        chase: patrol.chaseUntil > playTime || patrol.stunnedUntil > playTime, stunned: patrol.stunnedUntil > playTime,
      })
      hud.update({
        stage, remaining: Math.max(0, deadline - playTime), velocity,
        driving: !!driving, prompt: driving ? velocity <= 2.7 ? 'Xuống xe' : '' : near ? `Lên xe · ${near.name}` : '',
        unlocked: !mobile && document.pointerLockElement !== canvas, location: stage === 'intro' ? 'Đại lộ Mặt Gương' : streetAt(focus),
      })
      const available = fruitIds.filter((id) => playTime >= power.respawnAt[id])
      hud.minimap(focus, focus.heading, stage, route, cars.filter((car) => car.unlocked && car !== driving), available, patrol.chaseUntil > playTime ? patrol : undefined)
      audio.update(velocity, held('KeyW') || held('KeyS'), active() && !!driving)
    }
    requestAnimationFrame(frame)
  }

  changeStage('intro')
  requestAnimationFrame(frame)
}

function approachAngle(from: number, to: number, weight: number) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * weight
}

function carHasPoint(car: Point & { heading: number }, x: number, z: number, radius: number) {
  const dx = x - car.x
  const dz = z - car.z
  const side = Math.max(0, Math.abs(dx * Math.cos(car.heading) - dz * Math.sin(car.heading)) - 1.03)
  const along = Math.max(0, Math.abs(dx * Math.sin(car.heading) + dz * Math.cos(car.heading)) - 2.15)
  return side * side + along * along < radius * radius
}

function trafficTrack(points: Point[], radius: number) {
  const path = new T.CurvePath<T.Vector3>()
  const vertices = points.map(({ x, z }) => new T.Vector3(x, 0, z))
  const corners = vertices.map((corner, i) => ({
    corner,
    before: corner.clone().add(vertices[(i + vertices.length - 1) % vertices.length].clone().sub(corner).normalize().multiplyScalar(radius)),
    after: corner.clone().add(vertices[(i + 1) % vertices.length].clone().sub(corner).normalize().multiplyScalar(radius)),
  }))
  corners.forEach(({ corner, before, after }, index) => {
    path.add(new T.QuadraticBezierCurve3(before, corner, after))
    path.add(new T.LineCurve3(after, corners[(index + 1) % corners.length].before))
  })
  return path
}

function makeTraffic(scene: T.Scene) {
  const right = trafficTrack([{ x: 39, z: 66 }, { x: 39, z: -64.3 }, { x: -69, z: -64.3 }, { x: -69, z: 66 }], 6)
  const left = trafficTrack([{ x: 30.5, z: -59.5 }, { x: 30.5, z: 61.2 }, { x: -64.7, z: 61.2 }, { x: -64.7, z: -59.5 }], 5)
  return [
    { color: '#d48464', offset: 0.1, path: right, rate: 6.1 },
    { color: '#6865ae', offset: 0.51, path: right, rate: 6.4 },
    { color: '#6ba1a6', offset: 0.93, path: left, rate: 5.7 },
    { color: '#d39e82', offset: 0.59, path: left, rate: 4.8 },
  ].map(({ color, offset, path, rate }) => {
    const { root } = carModel(color, '#d9bac9')
    scene.add(root)
    const length = path.getLength()
    const position = new T.Vector3()
    const previous = new T.Vector3()
    const ahead = new T.Vector3()
    let progress = offset
    path.getPoint(progress, position)
    const actor = {
      x: position.x, z: position.z, heading: 0,
      move(dt: number, blockers: Point[], blocked: (x: number, z: number, heading: number) => boolean) {
        path.getPoint(progress, previous)
        const dx = previous.x - actor.x
        const dz = previous.z - actor.z
        const deviation = Math.hypot(dx, dz)
        if (deviation > 0.028) {
          const distance = Math.min(deviation, rate * dt)
          sweep(actor, dx * distance / deviation, dz * distance / deviation, (x, z) => blocked(x, z, actor.heading))
          return
        }
        const next = (progress + dt * rate / length) % 1
        path.getPoint(next, position)
        path.getPoint((next + 4.9 / length) % 1, ahead)
        if (blockers.some((p) => Math.hypot(p.x - ahead.x, p.z - ahead.z) < 2.6)) path.getPoint(progress, position)
        else progress = next
        path.getPoint((progress + 0.005) % 1, ahead)
        actor.x = position.x
        actor.z = position.z
        actor.heading = Math.atan2(ahead.x - position.x, ahead.z - position.z)
      },
      draw() {
        root.position.set(actor.x, 0.022, actor.z)
        root.rotation.y = actor.heading
      },
    }
    actor.move(0, [], () => false)
    return actor
  })
}

function makeWalkers(scene: T.Scene) {
  const paths = [
    { x: 26.15, z: 46, dx: 0, dz: 7.1 }, { x: 44.95, z: 36, dx: 0, dz: 9.5 },
    { x: 26.5, z: 13, dx: 0, dz: 7.5 }, { x: -24, z: 26.3, dx: 5, dz: 0 },
    { x: -1, z: 36.2, dx: 6, dz: 0 }, { x: 3.5, z: -71.7, dx: 5.2, dz: 0 },
    { x: 44.85, z: -25, dx: 0, dz: 11 }, { x: -54, z: -30.4, dx: 7.6, dz: 0 },
  ]
  return paths.map(({ x, z, dx, dz }, i) => {
    const colors = { top: ['#cf9b64', '#ba718f', '#64988e', '#b795db'][i % 4], trousers: '#504861', skin: ['#c39778', '#a6745e', '#bb876a'][i % 3] }
    const boulevard = i < 3 ? createHero({ ...colors, stature: [0.93, 1.035, 0.97][i] }) : undefined
    void boulevard?.ready.catch(() => {})
    const model = boulevard ?? personModel(colors.top, colors.trousers, colors.skin)
    scene.add(model.root)
    return {
      move(time: number, dt: number) {
        const rate = 0.16 + i * 0.006
        const cycle = time * rate + i * 1.81
        const pace = Math.cos(cycle)
        const point = Math.sin(cycle)
        model.root.position.set(x + dx * point, 0.032, z + dz * point)
        const heading = Math.atan2(dx * pace, dz * pace)
        if (boulevard) {
          model.root.rotation.y = approachAngle(model.root.rotation.y, heading, 1 - Math.exp(-dt * 7))
          model.animate(dt, rate * Math.hypot(dx, dz) * Math.abs(pace))
        } else {
          model.root.rotation.y = heading
          model.animate(time * 7 + i, 0.51 * Math.abs(pace))
        }
      },
    }
  })
}

startGame()
