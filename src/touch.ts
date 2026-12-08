type TouchActions = { interact: () => void }

export function createTouchControls(hud: HTMLElement, actions: TouchActions) {
  const coarse = matchMedia('(any-pointer: coarse)')
  const controls = document.createElement('div')
  controls.className = 'touch-controls'
  controls.hidden = true
  controls.innerHTML = `
    <div class="touch-dpad" aria-label="Di chuyển và lái xe">
      <button type="button" class="touch-up" data-hold="KeyW" aria-label="Tiến">▲</button>
      <button type="button" class="touch-left" data-hold="KeyA" aria-label="Trái">◀</button>
      <button type="button" class="touch-down" data-hold="KeyS" aria-label="Lùi">▼</button>
      <button type="button" class="touch-right" data-hold="KeyD" aria-label="Phải">▶</button>
    </div>
    <div class="touch-vehicle">
      <button type="button" id="touch-interact">Lên xe</button>
      <button type="button" data-hold="Space">Phanh</button>
    </div>`
  hud.append(controls)
  const pointers = new Map<number, string>()
  const interact = controls.querySelector<HTMLButtonElement>('#touch-interact')!
  const brake = controls.querySelector<HTMLButtonElement>('[data-hold="Space"]')!
  let usedTouch = false

  for (const button of controls.querySelectorAll<HTMLButtonElement>('[data-hold]')) {
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return
      event.preventDefault()
      button.setPointerCapture(event.pointerId)
      pointers.set(event.pointerId, button.dataset.hold!)
      button.classList.add('pressed')
    })
    const release = (event: PointerEvent) => {
      pointers.delete(event.pointerId)
      if (![...pointers.values()].includes(button.dataset.hold!)) button.classList.remove('pressed')
    }
    button.addEventListener('pointerup', release)
    button.addEventListener('pointercancel', release)
    button.addEventListener('lostpointercapture', release)
  }
  interact.addEventListener('click', actions.interact)
  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') usedTouch = true
  }, { capture: true })

  return {
    enabled: () => coarse.matches || usedTouch,
    held: (code: string) => [...pointers.values()].includes(code),
    clear() {
      pointers.clear()
      controls.querySelectorAll('.pressed').forEach((button) => button.classList.remove('pressed'))
    },
    update(playing: boolean, driving: boolean, canInteract: boolean) {
      controls.hidden = !playing || !(coarse.matches || usedTouch)
      interact.disabled = !canInteract
      interact.textContent = driving ? 'Xuống xe' : 'Lên xe'
      brake.disabled = !driving
    },
  }
}
