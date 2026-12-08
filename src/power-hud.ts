import { balance, fruits } from './fruit'
import type { FruitId, SkillKey } from './fruit'

const keys: SkillKey[] = ['z', 'x']
const emblem = (id: FruitId) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${fruits[id].symbol}</svg>`

export function createPowerHud(app: HTMLElement, actions: { eat: () => void; skill: (key: SkillKey) => void; accept: () => void; cancel: () => void; pause: () => void }) {
  const hud = app.querySelector('.hud')!
  const pause = document.createElement('button')
  pause.type = 'button'
  pause.className = 'icon-button pause-button'
  pause.title = 'Tạm dừng (P)'
  pause.setAttribute('aria-label', 'Tạm dừng')
  pause.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14m6-14v14"/></svg>'
  hud.querySelector('.top-actions')!.append(pause)
  pause.addEventListener('click', actions.pause)
  hud.insertAdjacentHTML('beforeend', `
    <div class="pursuit" id="pursuit" hidden><i></i><span></span></div>
    <section class="fruit-prompt" id="fruit-prompt" hidden>
      <span class="fruit-emblem" id="near-emblem"></span>
      <div class="fruit-copy"><strong id="near-name"></strong><small id="near-detail"></small></div>
      <button type="button" id="eat-fruit"><kbd>F</kbd> Ăn trái</button>
    </section>
    <div class="power-toast" id="power-toast" role="status" hidden></div>
    <section class="power-panel" id="power-panel" aria-label="Trái Dị Năng" hidden>
      <div class="power-header"><span class="fruit-emblem" id="owned-emblem"></span><strong id="power-title"></strong><span class="power-energy" id="energy-value"></span></div>
      <div class="energy-track" id="energy-track" role="meter" aria-label="Năng lượng" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      <div class="power-skills">${keys.map((key) => `<button type="button" id="skill-${key}"><kbd>${key.toUpperCase()}</kbd><span class="skill-name"></span><span class="skill-state"></span></button>`).join('')}</div>
    </section>`)
  app.insertAdjacentHTML('beforeend', `
    <div class="modal-scrim" id="power-modal" hidden>
      <section class="result power-dialog" role="dialog" aria-modal="true" aria-labelledby="power-modal-title">
        <div class="result-icon" id="power-dialog-icon"></div>
        <h2 id="power-modal-title"></h2>
        <p id="power-modal-copy"></p>
        <div class="result-actions"><button type="button" class="primary-button" id="power-accept"></button><button type="button" class="secondary-button" id="power-cancel">Huỷ</button></div>
      </section>
    </div>`)
  const get = <E extends HTMLElement = HTMLElement>(id: string) => app.querySelector<E>(`#${id}`)!
  const panel = get('power-panel')
  const prompt = get('fruit-prompt')
  const toast = get('power-toast')
  const pursuit = get('pursuit')
  const modal = get('power-modal')
  const accept = get<HTMLButtonElement>('power-accept')
  const cancel = get<HTMLButtonElement>('power-cancel')
  const meter = get('energy-track')
  const fill = meter.querySelector('i')!
  const skillButtons = { z: get<HTMLButtonElement>('skill-z'), x: get<HTMLButtonElement>('skill-x') }
  let previousOwned: FruitId | undefined
  let previousNear: FruitId | undefined

  get('eat-fruit').addEventListener('click', actions.eat)
  accept.addEventListener('click', actions.accept)
  cancel.addEventListener('click', actions.cancel)
  for (const key of keys) skillButtons[key].addEventListener('click', () => actions.skill(key))
  modal.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return
    event.preventDefault()
    const buttons = cancel.hidden ? [accept] : [accept, cancel]
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[(index + (event.shiftKey ? buttons.length - 1 : 1)) % buttons.length].focus()
  })

  return {
    dialog(mode: 'pause' | 'swap' | undefined, old?: FruitId, next?: FruitId) {
      modal.hidden = !mode
      if (!mode) return
      const swapping = mode === 'swap' && old && next
      get('power-modal-title').textContent = swapping ? `Đổi ${fruits[old].power} lấy ${fruits[next].power}?` : 'Tạm dừng'
      get('power-modal-copy').textContent = swapping ? fruits[next].detail : 'Đồng hồ giao hàng và hồi chiêu đang dừng.'
      get('power-dialog-icon').innerHTML = swapping ? emblem(next) : pause.innerHTML
      accept.textContent = swapping ? 'Đổi năng lực' : 'Tiếp tục'
      cancel.hidden = !swapping
      if (swapping) cancel.focus()
      else accept.focus()
    },
    update(state: { playing: boolean; owned?: FruitId; near?: FruitId; energy: number; z: number; x: number; driving: boolean; paused: boolean; message: string; chase: boolean; stunned: boolean }) {
      pause.hidden = !state.playing
      panel.hidden = !state.playing || !state.owned
      prompt.hidden = !state.playing || !state.near || state.paused
      toast.hidden = !state.playing || !state.message || state.paused
      pursuit.hidden = !state.playing || !state.chase
      pursuit.classList.toggle('stunned', state.stunned)
      pursuit.querySelector('span')!.textContent = state.stunned ? 'Tuần tra bị khựng' : 'Cảnh sát truy đuổi'
      if (!toast.hidden && toast.textContent !== state.message) toast.textContent = state.message
      if (state.near && state.near !== previousNear) {
        const fruit = fruits[state.near]
        prompt.style.setProperty('--fruit-color', fruit.color)
        get('near-emblem').innerHTML = emblem(state.near)
        get('near-name').textContent = fruit.fruit
        get('near-detail').textContent = fruit.detail
      }
      previousNear = state.near
      if (!state.owned) return
      if (state.owned !== previousOwned) {
        const fruit = fruits[state.owned]
        panel.style.setProperty('--fruit-color', fruit.color)
        get('owned-emblem').innerHTML = emblem(state.owned)
        get('power-title').textContent = `Năng lực ${fruit.power}`
        for (const key of keys) skillButtons[key].querySelector('.skill-name')!.textContent = fruit[key]
      }
      previousOwned = state.owned
      const energy = Math.floor(state.energy + 0.00001)
      get('energy-value').textContent = `${energy} / ${balance.energy}`
      meter.setAttribute('aria-valuenow', `${energy}`)
      fill.style.transform = `scaleX(${state.energy / balance.energy})`
      for (const key of keys) {
        const button = skillButtons[key]
        button.disabled = state.driving || state.paused
        button.classList.toggle('on-cooldown', state[key] > 0 || state.energy < balance[key].cost)
        button.querySelector('.skill-state')!.textContent = state[key] > 0 ? `${Math.ceil(state[key])}s` : `${balance[key].cost} NL`
      }
    },
  }
}
