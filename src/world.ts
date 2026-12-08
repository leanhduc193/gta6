import * as T from 'three'
import { boulevardBuilding, boulevardSurface, mergeBoulevard } from './boulevard'
import { buildings, containers, delivery, pickup, roads, stalls } from './map'
import { glow, groundGlow, material, Scenery, shadow } from './models'

const sun = new T.Vector3(0.37, 0.12, -0.92).normalize()
const palette = ['#5c4264', '#555475', '#63485a', '#444663', '#64607c', '#735164']
const accents = ['#ff5ca8', '#66eadf', '#ffbf83', '#bb8dff']

export function createWorld() {
  const scene = new T.Scene()
  scene.fog = new T.FogExp2('#b08e9f', 0.0064)
  scene.environment = eveningReflections()
  scene.environmentIntensity = 0.49
  scene.add(new T.HemisphereLight('#f4ecf7', '#a48b87', 1.43))
  const sunset = new T.DirectionalLight('#ffcf9c', 2.15)
  sunset.target.position.set(30, 0, 39)
  sunset.position.set(54, 22, -10)
  sunset.castShadow = true
  sunset.shadow.mapSize.set(1024, 1024)
  Object.assign(sunset.shadow.camera, { left: -27, right: 27, top: 24, bottom: -24, near: 1, far: 101 })
  sunset.shadow.normalBias = 0.037
  sunset.shadow.bias = -0.00027
  sunset.shadow.autoUpdate = false
  sunset.shadow.needsUpdate = true
  scene.add(sunset, sunset.target)
  const bounce = new T.DirectionalLight('#d9ddef', 0.8)
  bounce.position.set(34, 12, 58)
  scene.add(bounce)

  const sky = buildSky(scene)
  const sea = buildSea(scene)
  buildHorizon(scene)
  const set = new Scenery()
  const boulevard = new T.Group()
  boulevard.name = 'Đại lộ Mặt Gương · Chợ Đêm'
  set.box('#25283c', -15, -0.28, -2.5, 122, 0.55, 151)
  set.box('#4c4057', 44, 0.01, -2.5, 4.8, 0.07, 150)
  set.box('#7f5d6c', 46.25, -0.02, -2.5, 0.5, 0.2, 151)
  set.box('#b27e7b', -15, -0.02, -77.85, 122, 0.18, 0.42)

  for (const road of roads) {
    set.box(road.main ? '#333247' : '#373447', road.x, 0.007, road.z, road.w, 0.018, road.d)
    const vertical = road.d > road.w
    const length = vertical ? road.d : road.w
    const halfWidth = (vertical ? road.w : road.d) / 2
    for (const side of [-1, 1]) {
      const edge = vertical ? road.x + side * (halfWidth - 0.22) : road.z + side * (halfWidth - 0.22)
      // Continuous sidewalks along the loop, interrupted at side streets.
      if (road.main) {
        for (let segment = -length / 2 + 1; segment < length / 2 - 1; segment += 2) {
          const x = vertical ? edge : road.x + segment
          const z = vertical ? road.z + segment : edge
          if (roads.some((other) => other !== road && inside(other, x, z, 0.28))) continue
          set.box('#746173', x, 0.018, z, vertical ? 0.16 : 1.96, 0.016, vertical ? 1.96 : 0.16)
        }
      }
    }
    if (!road.main) continue
    for (let offset = -length / 2 + 9; offset < length / 2 - 8; offset += 5.1) {
      const x = vertical ? road.x : road.x + offset
      const z = vertical ? road.z + offset : road.z
      if (roads.some((other) => other !== road && inside(other, x, z, 2))) continue
      set.box('#edbd92', x, 0.023, z, vertical ? 0.14 : 2.4, 0.014, vertical ? 2.4 : 0.14)
    }
  }

  for (const z of [23.3, 36.5, -54, 56.5]) {
    for (let i = -5; i <= 5; i++) set.box('#b5a1ac', 35 + i * 0.96, 0.029, z, 0.47, 0.015, 1.75)
  }
  for (let i = -4; i <= 4; i++) set.box('#a693a3', 26, 0.028, 30 + i * 0.73, 1.75, 0.014, 0.35)
  for (let z = -74; z < 72; z += 2) {
    set.box('#705365', 44.2, 0.058, z, 4.08, 0.014, 0.035)
    set.box('#ad7580', 46.25, 0.69, z, 0.09, 0.09, 2.05)
    set.box('#623b54', 46.25, 0.28, z, 0.1, 0.52, 0.1)
    set.box('#825365', 46.25, 0.39, z, 0.06, 0.06, 2)
  }
  for (let x = -73; x < 44; x += 2) {
    if (x > -4 && x < 23) continue
    set.box('#ad7580', x, 0.69, -77.8, 2.05, 0.09, 0.09)
    set.box('#623b54', x, 0.28, -77.8, 0.1, 0.52, 0.1)
  }
  for (let i = 0; i < 10; i++) {
    const z = 66 - i * 14.5
    streetlamp(scene, set, 43.5, z, -1, i % 3 === 0 ? '#ffa99a' : '#fbc18f')
    if (i % 2 === 0) streetlamp(scene, set, 26.7, z - 8, 1, '#d2aaff')
  }
  for (const z of [-17, -46]) palm(set, 44.5, z, 5.6, z)
  for (const z of [50, 7, -43]) palm(set, -59, z, 5, z)
  for (const z of [48, 11, -32, -57]) {
    set.box('#5c4056', 44.15, 0.55, z, 0.46, 0.1, 2.15)
    set.box('#382d43', 44.15, 0.25, z - 0.73, 0.28, 0.5, 0.22)
    set.box('#382d43', 44.15, 0.25, z + 0.73, 0.28, 0.5, 0.22)
  }

  buildings.forEach((b, i) => {
    if (i === 0 || i === 1 || i === 5) {
      boulevardBuilding(boulevard, set, b, i)
      return
    }
    const { x, z, h, w, d } = b
    const color = palette[i % palette.length]
    set.box('#63566b', x, 0.052, z, w + 1.9, 0.11, d + 1.8)
    set.box(color, x, h / 2, z, w, h, d)
    set.box('#423951', x, h - 0.16, z, w + 0.36, 0.32, d + 0.34)
    set.box(i % 2 ? '#74556b' : '#85627c', x, h + 0.05, z, w + 0.15, 0.15, d + 0.15)
    set.box('#55536d', x - w * 0.22, h + 0.63, z + d * 0.2, 1.8, 1.2, 1.8)
    set.box('#443b55', x - w * 0.22, h + 1.24, z + d * 0.2, 2.05, 0.12, 2.05)
    if (i % 3 === 1) {
      set.box('#4c3d57', x + 2, h + 1.32, z - 2, 0.09, 2.6, 0.09)
      set.box('#ff6580', x + 2, h + 2.65, z - 2, 0.17, 0.18, 0.17, true)
    }
    for (let y = 3.45; y < h - 0.54; y += 2.1) {
      for (let j = -w / 2 + 1.2; j < w / 2 - 0.65; j += 2.05) {
        const on = noise(i * 93 + j * 12 + y * 7) > 0.46
        const light = noise(y * 63 + j) > 0.72 ? '#df9ad6' : '#ffc08d'
        for (const side of [-1, 1]) {
          set.box('#332c43', x + j, y, z + side * (d / 2 + 0.035), 1.02, 1.05, 0.08)
          if (on) set.box(light, x + j, y + 0.03, z + side * (d / 2 + 0.082), 0.71, 0.73, 0.018, true)
          set.box('#74657b', x + j, y - 0.55, z + side * (d / 2 + 0.075), 1.18, 0.11, 0.20)
        }
      }
      for (let j = -d / 2 + 1.2; j < d / 2 - 0.65; j += 2.03) {
        const on = noise(i * 78 + j * 13 + y * 5) > 0.44
        for (const side of [-1, 1]) {
          set.box('#322f46', x + side * (w / 2 + 0.038), y, z + j, 0.09, 1.05, 1.02)
          if (on) set.box(j > 0 ? '#ffc598' : '#ebb0ba', x + side * (w / 2 + 0.086), y + 0.03, z + j, 0.02, 0.73, 0.72, true)
          set.box('#74657b', x + side * (w / 2 + 0.076), y - 0.55, z + j, 0.20, 0.11, 1.18)
        }
      }
    }
    for (let j = -d / 2 + 1.55; j < d / 2 - 0.75; j += 3) {
      set.box('#282b43', x + w / 2 + 0.045, 1.24, z + j, 0.09, 2.46, 2.15)
      if (i < 15) set.box(i % 2 ? '#a46698' : '#50869c', x + w / 2 + 0.096, 1.43, z + j, 0.02, 1.56, 1.67, true)
      set.box('#523950', x + w / 2 + 0.36, 2.56, z + j, 0.76, 0.13, 2.5)
    }
    if (i < 19) shadow(scene, x + 0.7, z + 0.45, w + 6.5, d + 6.5, 0.6)
  })

  // Market entrances and storefronts face the coastal road and the pickup lane.
  boulevardSurface(boulevard, set)
  mergeBoulevard(boulevard)
  scene.add(boulevard)
  sign(scene, 'CHỢ ĐÊM', 'MẠCH ĐÈN', '#ff9fc1', 25.31, 3.78, 50.62, 2.79, 0.94, Math.PI / 2)
  sign(scene, 'MẠCH ĐÈN', 'CHỢ ĐÊM VỊNH LAM', '#ffa9c9', 18, 5.35, 55.25, 6.2, 1.05)
  sign(scene, 'SÓNG FM', '98.2', '#91ecd6', 25.66, 3.75, 14, 4.15, 1.05, Math.PI / 2)
  sign(scene, 'KEM BỜ KÈ', '', '#ffc17f', 8.58, 3.0, 19.2, 4.0, 1.1, Math.PI / 2)
  sign(scene, 'CHỢ ĐÊM', 'MẠCH ĐÈN', '#ff73ae', -24, 4.08, 20.65, 7.0, 1.95)
  sign(scene, 'BẾN CẢNG LAM', 'KHO SỐ 02', '#80fae6', 13, 4.12, -74.1, 8.6, 1.7)
  sign(scene, 'ĐẠI LỘ MẶT GƯƠNG', '', '#77d6df', 43.1, 2.34, 38, 3.7, 0.56)
  sign(scene, 'HẺM LỒNG ĐÈN', '', '#ffc38f', -8.86, 2.91, 20.4, 3.15, 0.55, -Math.PI / 2)
  set.box('#594557', 43.1, 1.14, 37.96, 0.13, 2.28, 0.12)
  groundGlow(scene, '#ff79aa', 27.15, 48, 6.4, 10.4, 0.18)
  groundGlow(scene, '#8be5d4', 27.75, 13, 6.0, 11.3, 0.13)
  groundGlow(scene, '#f84e94', -23, 23, 15, 10, 0.27)

  stalls.forEach(({ x, z, w, d }, i) => {
    const color = accents[i % accents.length]
    set.box('#5c3851', x, 0.51, z, w, 1.02, d)
    set.box('#ad6477', x, 1.02, z, w + 0.16, 0.11, d + 0.14)
    for (const side of [-1, 1]) {
      set.box('#452e47', x + side * (w / 2 - 0.13), 1.86, z + d / 2 - 0.12, 0.11, 1.62, 0.11)
      set.box('#452e47', x + side * (w / 2 - 0.13), 1.86, z - d / 2 + 0.12, 0.11, 1.62, 0.11)
    }
    for (let stripe = 0; stripe < 7; stripe++) {
      set.box(stripe % 2 ? '#e9af90' : color, x + (stripe - 3) * w / 7, 2.49, z, w / 7 + 0.015, 0.12, d + 0.52, false, 0, 0, 0.11)
    }
    set.box(color, x, 2.33, z + d / 2 + 0.3, w + 0.03, 0.078, 0.04, true)
    glow(scene, color, x, 1.9, z + d / 2, 3.1, 1.65, 0.30)
    for (let j = -1; j <= 1; j++) set.box(j ? '#e29b58' : '#9c58a2', x + j * 0.66, 1.19, z + 0.45, 0.47, 0.3, 0.43)
  })
  set.box('#ffd092', -15.4, 0.32, 27, 0.73, 0.63, 0.67)
  set.box('#8d6654', -15.4, 0.645, 27, 0.17, 0.02, 0.68)

  for (const line of [{ x: -13, z: 22.4, w: 8.5 }, { x: 1, z: 36, w: 18 }, { x: -13, z: 12, w: 8.7 }]) {
    const count = Math.ceil(line.w / 1.35)
    for (let i = 0; i <= count; i++) {
      const phase = i / count
      const x = line.x + (phase - 0.5) * line.w
      const y = 4.4 - Math.sin(phase * Math.PI) * 0.67
      const color = accents[i % accents.length]
      set.box(color, x, y, line.z, 0.17, 0.23, 0.17, true)
      glow(scene, color, x, y, line.z, 0.9, 0.9, 0.53)
      if (i < count) set.box('#624153', x + line.w / count / 2, y + 0.13, line.z, line.w / count + 0.035, 0.025, 0.025, false, -0.12 * Math.cos(phase * Math.PI))
    }
    for (const side of [-1, 1]) set.box('#353248', line.x + side * line.w / 2, 2.24, line.z, 0.11, 4.49, 0.11)
  }

  containers.forEach(({ x, z, w, d, h }, i) => {
    const color = ['#845171', '#447c85', '#c27a60', '#7770a7'][i]
    set.box(color, x, h / 2, z, w, h, d)
    for (let stripe = -d / 2 + 0.2; stripe < d / 2; stripe += 0.48) {
      set.box('#52465e', x + w / 2 + 0.05, h / 2, z + stripe, 0.07, h - 0.18, 0.07)
      set.box('#52465e', x - w / 2 - 0.05, h / 2, z + stripe, 0.07, h - 0.18, 0.07)
    }
    set.box('#deb098', x, h + 0.03, z, w + 0.075, 0.11, d + 0.07)
  })
  set.box('#343148', 10, -0.35, -86, 24, 0.65, 16)
  set.box('#40384c', 58, -0.39, -58, 25, 0.82, 12.8)
  set.box('#574057', 63, -0.33, -87, 14, 0.75, 55)
  for (const z of [-41, -53, -65, -77, -89]) {
    set.box('#bb667c', 69.7, 0.25, z, 0.24, 0.5, 0.24)
    glow(scene, '#ff6c7b', 69.7, 0.58, z, 0.9, 0.9, 0.52)
  }
  for (const [x, z, h] of [[59, -63, 13], [67, -86, 19], [3, -87, 12], [-29, -82, 10], [72, -112, 20]]) crane(set, x, z, h)
  for (const [x, z] of [[85, -70], [50, -88], [86, -108]]) boat(set, x, z)
  for (const x of [8.5, 17.5]) {
    set.box('#3e4654', x, 1.95, -74.2, 0.15, 3.9, 0.16)
    set.box('#8cf6da', x, 1.96, -74.1, 0.06, 3.8, 0.04, true)
  }
  set.addTo(scene)

  const pickupMarker = marker(scene, pickup.x, pickup.z, '#ff70a9')
  const deliveryMarker = marker(scene, delivery.x, delivery.z, '#74f4dd')
  return {
    scene, pickupMarker, deliveryMarker,
    animate(time: number, camera: T.Camera) {
      sky.position.copy(camera.position)
      sea.uniforms.time.value = time
      for (const marker of [pickupMarker, deliveryMarker]) {
        marker.diamond.rotation.y = time * 1.15
        marker.diamond.position.y = 2.55 + Math.sin(time * 3.5) * 0.24
        marker.ring.scale.setScalar(1 + Math.sin(time * 3.5) * 0.08)
      }
    },
  }
}

function inside(rect: { x: number; z: number; w: number; d: number }, x: number, z: number, padding: number) {
  return Math.abs(x - rect.x) < rect.w / 2 + padding && Math.abs(z - rect.z) < rect.d / 2 + padding
}

function noise(seed: number) {
  const n = Math.sin(seed * 19.1998) * 43758.5453
  return n - Math.floor(n)
}

function eveningReflections() {
  const width = 256
  const height = 128
  const pixels = new Uint16Array(width * height * 4)
  const direction = new T.Vector3()
  for (let y = 0; y < height; y++) {
    const latitude = (0.5 - y / height) * Math.PI
    for (let x = 0; x < width; x++) {
      const phi = (x / width - 0.5) * Math.PI * 2
      direction.set(Math.cos(phi) * Math.cos(latitude), Math.sin(latitude), Math.sin(phi) * Math.cos(latitude))
      const horizon = Math.exp(-Math.abs(direction.y) * 7.0)
      const sky = Math.max(0, direction.y)
      const sunset = Math.pow(Math.max(0, direction.dot(sun)), 24)
      const color = [0.13 + sky * 0.21 + horizon * 0.45 + sunset * 1.7, 0.12 + sky * 0.36 + horizon * 0.32 + sunset * 0.94, 0.16 + sky * 0.61 + horizon * 0.24 + sunset * 0.51]
      const index = (y * width + x) * 4
      color.forEach((component, channel) => { pixels[index + channel] = T.DataUtils.toHalfFloat(component) })
      pixels[index + 3] = T.DataUtils.toHalfFloat(1)
    }
  }
  const reflection = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.HalfFloatType)
  reflection.mapping = T.EquirectangularReflectionMapping
  reflection.magFilter = T.LinearFilter
  reflection.minFilter = T.LinearFilter
  reflection.needsUpdate = true
  return reflection
}

function buildSky(scene: T.Scene) {
  const mesh = new T.Mesh(new T.SphereGeometry(510, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { sun: { value: sun } },
    vertexShader: `varying vec3 direction;
      void main() { direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 direction; uniform vec3 sun;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec3 ray = normalize(direction);
        float y = ray.y;
        float dist = length(ray - sun);
        vec3 horizon = vec3(.87,.58,.54);
        vec3 mid = vec3(.53,.42,.56);
        vec3 top = vec3(.19,.25,.43);
        vec3 color = mix(horizon, mid, smoothstep(-.04,.27,y));
        color = mix(color, top, smoothstep(.15,.65,y));
        color += vec3(.22,.13,.06) * exp(-dist*dist*8.);
        vec2 cloudCoord=vec2(ray.x*8. + ray.z*4., y*63. + ray.x*.7);
        float cloud = noise(cloudCoord)*.70 + noise(cloudCoord*1.91+vec2(5.,9.))*.30;
        float wisps = smoothstep(.58,.86,cloud) * smoothstep(.015,.08,y) * (1.-smoothstep(.29,.46,y));
        color = mix(color, vec3(.98,.74,.67), wisps * .46);
        color += vec3(.29,.158,.07) * exp(-dist*17.);
        float disc = 1.-smoothstep(.042,.044,dist);
        vec3 sunColor = mix(vec3(1.,.76,.5), vec3(1.,.94,.73), smoothstep(.075,.14,y));
        color = mix(color, sunColor, disc);
        gl_FragColor=vec4(color,1.);
      }`,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = -5
  scene.add(mesh)
  return mesh
}

function buildSea(scene: T.Scene) {
  const shader = new T.ShaderMaterial({
    uniforms: { sun: { value: sun }, time: { value: 0 } },
    vertexShader: `varying vec3 world;
      void main() { world=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); }`,
    fragmentShader: `uniform vec3 sun; uniform float time; varying vec3 world;
      void main() {
        vec3 view = normalize(world-cameraPosition);
        float distanceToCamera=length(world-cameraPosition);
        float phase = world.z*1.35 + sin(world.x*.63+time*.61)*1.07 + time*1.13;
        float crest = sin(phase) * (1.-smoothstep(.6,3.1,fwidth(phase)));
        float chop = sin(world.z*.69-world.x*.51-time*.62) * sin(world.z*2.57+world.x*.34+time*.48);
        float fade = smoothstep(6., 205., distanceToCamera);
        vec3 color=mix(vec3(.23,.32,.38),vec3(.51,.42,.50),fade);
        color += (crest*.5+chop*.4)*vec3(.043,.043,.057)*(1.-fade*.77);
        float angle=abs(normalize(view.xz).x-normalize(sun.xz).x);
        float reflected = exp(-angle*(11. + fade*4.));
        float light = reflected * (.16 + .48*smoothstep(.19,.89,crest + chop*.49));
        color += light*vec3(.50,.29,.16)*(0.48+fade*.76);
        color=mix(color,vec3(.66,.48,.52),smoothstep(150.,590.,distanceToCamera));
        gl_FragColor=vec4(color,1.);
      }`,
  })
  const water = new T.Mesh(new T.PlaneGeometry(1020, 1020), shader)
  water.rotation.x = -Math.PI / 2
  water.position.y = -0.67
  water.renderOrder = -4
  scene.add(water)
  return shader
}

function buildHorizon(scene: T.Scene) {
  const profiles = [[-234, -160, 24, '#987391'], [-172, -204, 22, '#a77994'], [-37, -238, 15, '#ad7b90'], [176, -220, 13, '#a87991'], [295, -197, 19, '#99708e']] as const
  profiles.forEach(([x, z, height, color], index) => {
    const vertices: number[] = []
    const width = 156
    for (let i = 0; i < 12; i++) {
      const a = i / 12
      const b = (i + 1) / 12
      const peak = (t: number, seed: number) => Math.sin(t * Math.PI) * height * (0.37 + noise(seed) * 0.63)
      const x1 = x + a * width
      const x2 = x + b * width
      const y1 = peak(a, i + index * 14)
      const y2 = peak(b, i + 1 + index * 14)
      vertices.push(x1, -0.58, z, x2, -0.58, z, x2, y2, z, x1, -0.58, z, x2, y2, z, x1, y1, z)
    }
    const mesh = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(vertices, 3)), new T.MeshBasicMaterial({ color, side: T.DoubleSide, fog: false }))
    scene.add(mesh)
  })
}

function sign(scene: T.Scene, title: string, subtitle: string, color: string, x: number, y: number, z: number, w: number, h: number, rotation = 0) {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = Math.round(c.width * h / w)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#281d38'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.strokeStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = 26
  ctx.lineWidth = 7
  ctx.strokeRect(11, 11, c.width - 22, c.height - 22)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.font = `900 ${Math.min(c.height * (subtitle ? .48 : .62), 131)}px system-ui, sans-serif`
  ctx.fillText(title, c.width / 2, c.height * (subtitle ? 0.43 : 0.53), c.width - 60)
  if (subtitle) {
    ctx.font = `700 ${Math.min(c.height * .23, 47)}px system-ui, sans-serif`
    ctx.fillText(subtitle, c.width / 2, c.height * .76, c.width - 70)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const board = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }))
  board.position.set(x, y, z)
  board.rotation.y = rotation
  scene.add(board)
  glow(scene, color, x + Math.sin(rotation) * 0.04, y, z + Math.cos(rotation) * 0.04, w * 1.48, h * 2.25, 0.36)
}

function streetlamp(scene: T.Scene, set: Scenery, x: number, z: number, side: number, color: string) {
  set.box('#443648', x, 2.62, z, 0.15, 5.25, 0.15)
  set.box('#493748', x + side * 0.70, 5.19, z, 1.53, 0.12, 0.12)
  set.box('#4f3b4c', x + side * 1.42, 5.16, z, 0.72, 0.15, 0.36)
  set.box(color, x + side * 1.42, 5.067, z, 0.58, 0.059, 0.28, true)
  glow(scene, color, x + side * 1.42, 5.04, z, 2.7, 1.8, 0.65)
  groundGlow(scene, color, x + side * 2.1, z, 7.3, 8.8, 0.26)
}

function palm(set: Scenery, x: number, z: number, h: number, seed: number) {
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6
    set.box(i % 2 ? '#594052' : '#77515c', x + .54 * t * t, h * t, z, .27 - t * .11, h / 6 + .04, .24 - t * .1, false, -.12 * t)
  }
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + seed * 0.14
    const length = 1.9 + noise(seed + i * 11) * 1.65
    const color = i % 2 ? '#324452' : '#385b62'
    const center = (at: number) => [x + .54 + Math.sin(angle) * at, z + Math.cos(angle) * at]
    const [x1, z1] = center(length * .25)
    const [x2, z2] = center(length * .73)
    set.box(color, x1, h - .01, z1, .50, .12, length * .56, false, 0, angle, 0)
    set.box(color, x2, h - .46, z2, .38, .10, length * .53, false, 0, angle, .49)
  }
}

function crane(set: Scenery, x: number, z: number, h: number) {
  for (const side of [-1, 1]) {
    set.box('#6f4a65', x + side * 0.44, h / 2, z, 0.23, h, 0.31)
    set.box('#986177', x + 4.1, h - 0.15, z + side * 0.38, 12.6, 0.24, 0.2)
  }
  for (let i = 1; i < h; i += 1.5) set.box('#81516c', x, i, z, 1.3, 0.14, 0.23, false, i % 2 ? .48 : -.48)
  for (let j = -1.4; j < 10; j += 1.32) set.box('#986177', x + j, h + 0.64, z, 1.56, 0.13, 0.22, false, Math.cos(j * 2.4) * 0.83)
  set.box('#e49991', x + 4.1, h + 1.25, z, 12.4, 0.13, 0.25)
  set.box('#524052', x + 8.6, h - 2.65, z, 0.07, 5, 0.08)
  set.box('#ff9fa2', x + 10.28, h + 0.13, z, .19, .19, .19, true)
}

function boat(set: Scenery, x: number, z: number) {
  set.box('#4d354f', x, -0.11, z, 5.2, 1.22, 17)
  set.box('#b27986', x, 0.59, z, 5, 0.17, 16.7)
  set.box('#a67f91', x, 1.18, z + 4.3, 4.15, 1.22, 3.6)
  set.box('#f6ab9e', x, 1.50, z + 4.3, 4.19, 0.24, 3.64, true)
  set.box('#d58f9b', x, .06, z - 8.84, 3.5, .9, 2.3, false, 0, 0, -.13)
  set.box('#61516b', x + .75, 2.8, z + 4.7, .16, 2.75, .16)
}

function marker(scene: T.Scene, x: number, z: number, color: string) {
  const root = new T.Group()
  root.position.set(x, 0, z)
  const ring = new T.Mesh(new T.RingGeometry(2.25, 2.44, 40), new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: true, opacity: 0.88 }))
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.085
  root.add(ring)
  const diamond = new T.Mesh(new T.OctahedronGeometry(0.45), material(color, true))
  diamond.position.y = 2.55
  root.add(diamond)
  const beam = new T.Mesh(new T.CylinderGeometry(2.27, 2.27, 2.55, 40, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.075, side: T.DoubleSide, depthWrite: false }))
  beam.position.y = 1.29
  root.add(beam)
  groundGlow(root, color, 0, 0, 6.9, 6.9, 0.48)
  glow(root, color, 0, 2.55, 0, 2.6, 2.6, 0.62)
  scene.add(root)
  return { root, ring, diamond }
}
