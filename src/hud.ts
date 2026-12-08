import { alleyRoute, buildings, coastalRoute, containers, delivery, pickup, roads, stalls } from './map'
import type { Point } from './map'
import { fruits } from './fruit'
import type { FruitId } from './fruit'

export type Stage = 'intro' | 'pickup' | 'delivery' | 'success' | 'timeout' | 'free'
export type Route = 'coast' | 'alley'

const symbols = {
  waves: '<path d="M2 8c2.2 0 2.8-2 5-2s2.8 2 5 2 2.8-2 5-2 2.8 2 5 2M2 13c2.2 0 2.8-2 5-2s2.8 2 5 2 2.8-2 5-2 2.8 2 5 2M2 18c2.2 0 2.8-2 5-2s2.8 2 5 2 2.8-2 5-2 2.8 2 5 2"/>',
  sun: '<path d="M3 18h18M5 14h14M8 14a4 4 0 0 1 8 0M12 2v3M4 7l2 2m14-2-2 2"/>',
  volume: '<path d="m11 5-6 4H2v6h3l6 4zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="m11 5-6 4H2v6h3l6 4zm5 4 6 6m0-6-6 6"/>',
  play: '<path fill="currentColor" d="m8 5 12 7-12 7z"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/>',
  north: '<path d="m12 3 6 17-6-4-6 4z" fill="currentColor" stroke-width="1"/>',
  box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zm0 9 8-4.5M4 7.5l8 4.5v9M8 5l8 4.5"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M9 2h6m-3 6v5l2 2m5-10 2 2"/>',
  diamond: '<path d="m12 3 9 9-9 9-9-9z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  retry: '<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/>',
}

function icon(name: keyof typeof symbols, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[name]}</svg>`
}

export function createHud(app: HTMLElement) {
  app.dataset.stage = 'intro'
  app.innerHTML = `
    <div id="scene"></div>
    <div class="screen-shade"></div>
    <div class="hud">
      <header class="top-bar">
        <div class="wordmark">
          <span class="brand-mark">${icon('waves')}</span>
          <span><strong class="brand-name">BẾN NEON</strong><small class="brand-location">VỊNH LAM</small></span>
        </div>
        <div class="top-actions">
          <div class="time-of-day">${icon('sun')}<strong>18:42</strong><span>Hoàng hôn</span></div>
          <button id="sound" type="button" class="icon-button" aria-label="Tắt âm thanh" aria-pressed="false">${icon('volume')}</button>
        </div>
      </header>

      <main class="briefing" id="briefing" aria-labelledby="game-title">
        <div class="eyebrow">Chuyến hàng lúc hoàng hôn</div>
        <h1 id="game-title"><span>BẾN</span><em>NEON</em></h1>
        <p>Nhận kiện hàng tại <strong>Chợ Đêm Mạch Đèn</strong> và giao đến <strong>Bến Cảng Lam</strong> trước khi hết giờ.</p>
        <button type="button" id="start" class="primary-button">${icon('play')} Bắt đầu chơi ${icon('arrow', 'arrow')}</button>
      </main>

      <section class="objective" id="objective" aria-label="Nhiệm vụ hiện tại" hidden>
        <div class="objective-body">
          <div class="objective-label">${icon('box')} <span id="objective-label">Chuyến hàng lúc hoàng hôn</span></div>
          <div class="objective-progress">
            <h2 id="objective-title"></h2>
            <div class="timer" id="timer-wrap" hidden>${icon('clock')}<span id="timer" aria-label="Thời gian còn lại"></span></div>
          </div>
          <p id="objective-detail"></p>
        </div>
        <div class="route-picker" id="routes" aria-label="Tuyến đường trên bản đồ" hidden>
          <button type="button" id="coast" aria-pressed="true">Đường ven biển</button>
          <button type="button" id="alley" aria-pressed="false">Hẻm tắt</button>
          <kbd title="Đổi tuyến chỉ đường">Q</kbd>
        </div>
      </section>

      <div class="target" id="target" hidden>${icon('diamond')} <span></span></div>
      <div class="interaction" id="interaction" hidden><kbd>E</kbd> <span></span></div>
      <div id="input-note" class="input-note" hidden>Nhấp vào cảnh để xoay camera bằng chuột</div>
      <div id="speed" class="speed" aria-label="Tốc độ xe" hidden><strong>0</strong><span>KM/H</span></div>

      <aside class="map-card" aria-label="Bản đồ Vịnh Lam">
        <div class="map-title">${icon('map')} Bản đồ Vịnh Lam <span class="compass">${icon('north')} B</span></div>
        <canvas width="460" height="280" id="minimap" aria-label="Vị trí người chơi và tuyến đường"></canvas>
        <div class="map-caption"><i></i><span id="street">Đại lộ Mặt Gương</span></div>
      </aside>

      <div class="controls" aria-label="Điều khiển">
        <div class="control"><span class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span> Di chuyển / lái xe</div>
        <div class="control">${icon('mouse')} Xoay camera</div>
        <div class="control"><kbd>E</kbd> Lên / xuống xe</div>
        <div class="control"><kbd>Space</kbd> Phanh tay</div>
      </div>
    </div>
    <div class="modal-scrim" id="modal" hidden>
      <section class="result" role="dialog" aria-modal="true" aria-labelledby="result-title">
        <div class="result-icon"></div>
        <h2 id="result-title"></h2>
        <p id="result-text"></p>
        <div class="end-record" id="end-record" hidden></div>
        <div class="result-actions"><button type="button" class="primary-button" id="result-action"></button></div>
      </section>
    </div>`

  const get = <T extends HTMLElement = HTMLElement>(id: string) => app.querySelector<T>(`#${id}`)!
  const scene = get('scene')
  const sound = get<HTMLButtonElement>('sound')
  const target = get('target')
  const targetLabel = target.querySelector('span')!
  const interaction = get('interaction')
  const interactionLabel = interaction.querySelector('span')!
  const speed = get('speed')
  const speedLabel = speed.querySelector('strong')!
  const timer = get('timer')
  const timerWrap = get('timer-wrap')
  const inputNote = get('input-note')
  const result = get('modal')
  const resultCard = result.querySelector<HTMLElement>('.result')!
  const resultAction = get<HTMLButtonElement>('result-action')
  const coast = get<HTMLButtonElement>('coast')
  const alley = get<HTMLButtonElement>('alley')
  const street = get('street')
  const minimap = makeMinimap(get<HTMLCanvasElement>('minimap'))

  function setText(el: HTMLElement, value: string) {
    if (el.textContent !== value) el.textContent = value
  }

  return {
    scene, sound, resultAction, coast, alley, start: get<HTMLButtonElement>('start'),
    minimap,
    changeStage(stage: Stage, remaining = 0) {
      app.dataset.stage = stage
      const isResult = stage === 'timeout' || stage === 'success'
      get('briefing').hidden = stage !== 'intro'
      get('objective').hidden = stage === 'intro' || isResult
      timerWrap.hidden = stage !== 'delivery'
      get('routes').hidden = stage !== 'delivery'
      result.hidden = !isResult
      target.hidden = true
      if (stage === 'pickup') {
        get('objective-label').textContent = 'Chuyến hàng lúc hoàng hôn'
        get('objective-title').textContent = 'Nhận kiện hàng'
        get('objective-detail').textContent = 'Đi đến vòng sáng ở Chợ Đêm Mạch Đèn.'
      } else if (stage === 'delivery') {
        get('objective-title').textContent = 'Giao đến Bến Cảng Lam'
        get('objective-detail').textContent = 'Theo tuyến gợi ý hoặc tự chọn đường đến cảng.'
      } else if (stage === 'free') {
        get('objective-label').textContent = 'Lái tự do'
        get('objective-title').textContent = 'Khám phá Vịnh Lam'
        get('objective-detail').textContent = 'Xe mới Lam Sét đang đỗ cạnh kho ở cảng.'
      } else if (isResult) {
        const won = stage === 'success'
        resultCard.classList.toggle('fail', !won)
        result.querySelector('.result-icon')!.innerHTML = icon(won ? 'check' : 'clock')
        get('result-title').textContent = won ? 'Giao hàng thành công!' : 'Đã hết giờ'
        get('result-text').textContent = won ? 'Bạn đã mở khóa Lam Sét. Chiếc xe đang đỗ ngay cạnh kho số 02 tại Bến Cảng Lam.' : 'Kiện hàng chưa đến Bến Cảng Lam kịp giờ. Thử lại với một lộ trình khác.'
        get('end-record').hidden = !won
        get('end-record').textContent = `Còn ${Math.ceil(remaining)} giây khi giao hàng`
        resultAction.innerHTML = won ? `Khám phá tự do ${icon('arrow')}` : `${icon('retry')} Chơi lại`
        resultAction.focus()
      }
    },
    setRoute(route: Route) {
      coast.setAttribute('aria-pressed', `${route === 'coast'}`)
      alley.setAttribute('aria-pressed', `${route === 'alley'}`)
    },
    setMuted(muted: boolean) {
      sound.innerHTML = icon(muted ? 'mute' : 'volume')
      sound.setAttribute('aria-label', muted ? 'Bật âm thanh' : 'Tắt âm thanh')
      sound.setAttribute('aria-pressed', `${muted}`)
    },
    update({ stage, remaining, velocity, driving, prompt, unlocked, location }: {
      stage: Stage; remaining: number; velocity: number; driving: boolean; prompt: string; unlocked: boolean; location: string;
    }) {
      const playing = stage === 'pickup' || stage === 'delivery' || stage === 'free'
      speed.hidden = !playing || !driving
      interaction.hidden = !playing || !prompt
      inputNote.hidden = !playing || !unlocked
      setText(interactionLabel, prompt)
      setText(speedLabel, `${Math.round(velocity * 3.6)}`)
      setText(street, location)
      if (stage === 'delivery') {
        const seconds = Math.ceil(remaining)
        setText(timer, `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`)
        timerWrap.classList.toggle('urgent', seconds <= 12)
      }
    },
    showTarget(visible: boolean, x: number, y: number, text: string, delivering: boolean) {
      target.hidden = !visible
      if (!visible) return
      target.style.left = `${x}px`
      target.style.top = `${y}px`
      target.classList.toggle('delivering', delivering)
      setText(targetLabel, text)
    },
  }
}

function makeMinimap(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const base = document.createElement('canvas')
  base.width = canvas.width
  base.height = canvas.height
  const bg = base.getContext('2d')!
  const scale = 1.54
  const px = (x: number) => 213 + x * scale
  const py = (z: number) => 141 + z * scale

  bg.fillStyle = '#24233c'
  bg.fillRect(0, 0, base.width, base.height)
  bg.strokeStyle = '#a292b332'
  for (let y = 5; y < base.height; y += 23) {
    for (let x = (y % 7) * 4; x < base.width; x += 25) {
      bg.beginPath()
      bg.moveTo(x, y)
      bg.lineTo(x + 8, y)
      bg.stroke()
    }
  }
  bg.fillStyle = '#2f293e'
  bg.strokeStyle = '#b591a490'
  bg.lineWidth = 2
  bg.fillRect(px(-75), py(-78), 121 * scale, 151 * scale)
  bg.strokeRect(px(-75), py(-78), 121 * scale, 151 * scale)
  bg.fillStyle = '#53405a'
  bg.fillRect(px(-2), py(-94), 24 * scale, 16 * scale)
  bg.fillRect(px(46), py(-64), 23 * scale, 12 * scale)
  bg.fillRect(px(56), py(-92), 13 * scale, 32 * scale)
  for (const road of roads) {
    bg.fillStyle = road.main ? '#63516a' : '#554761'
    bg.fillRect(px(road.x - road.w / 2), py(road.z - road.d / 2), road.w * scale, road.d * scale)
  }
  for (const b of [...buildings, ...stalls, ...containers]) {
    bg.fillStyle = '#8a647c'
    bg.fillRect(px(b.x - b.w / 2), py(b.z - b.d / 2), b.w * scale, b.d * scale)
  }
  bg.font = '700 12px "Be Vietnam Pro", sans-serif'
  bg.fillStyle = '#d4a9be'
  bg.fillText('VỊNH LAM', px(57), py(27))
  bg.font = '600 10px "Be Vietnam Pro", sans-serif'
  bg.fillStyle = '#d3b3c8'
  bg.fillText('CẢNG LAM', px(-60), py(-69))
  bg.fillText('CHỢ ĐÊM', px(-58), py(38))

  return (position: Point, heading: number, stage: Stage, route: Route, cars: Point[], available: FruitId[], patrol?: Point) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(base, 0, 0)
    if (stage === 'delivery') {
      const points = route === 'coast' ? coastalRoute : alleyRoute
      ctx.beginPath()
      points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(px(point.x), py(point.z))
        else ctx.lineTo(px(point.x), py(point.z))
      })
      ctx.lineWidth = 3.2
      ctx.lineJoin = 'round'
      ctx.setLineDash([7, 4])
      ctx.strokeStyle = '#89f3e2'
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (stage === 'pickup' || stage === 'intro' || stage === 'delivery') {
      const point = stage === 'delivery' ? delivery : pickup
      ctx.save()
      ctx.translate(px(point.x), py(point.z))
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = stage === 'delivery' ? '#81f5dc' : '#ff83b7'
      ctx.shadowBlur = 10
      ctx.shadowColor = ctx.fillStyle
      ctx.fillRect(-4.6, -4.6, 9.2, 9.2)
      ctx.restore()
    }
    ctx.fillStyle = '#ded3de'
    for (const car of cars) {
      ctx.beginPath()
      ctx.arc(px(car.x), py(car.z), 2.55, 0, 2 * Math.PI)
      ctx.fill()
    }
    for (const id of available) {
      const { color, position: fruit } = fruits[id]
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(px(fruit.x), py(fruit.z), 3.5, 0, 2 * Math.PI)
      ctx.fill()
    }
    if (patrol) {
      ctx.fillStyle = '#ff718d'
      ctx.fillRect(px(patrol.x) - 3.3, py(patrol.z) - 3.3, 6.6, 6.6)
    }
    ctx.save()
    ctx.translate(px(position.x), py(position.z))
    ctx.rotate(-heading + Math.PI)
    ctx.beginPath()
    ctx.moveTo(0, -9)
    ctx.lineTo(6, 6)
    ctx.lineTo(0, 3.5)
    ctx.lineTo(-6, 6)
    ctx.closePath()
    ctx.fillStyle = '#fff1f7'
    ctx.shadowColor = '#ff81b2'
    ctx.shadowBlur = 10
    ctx.fill()
    ctx.restore()
  }
}
