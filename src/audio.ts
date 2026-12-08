export function createAudio() {
  let context: AudioContext | undefined
  let oscillator: OscillatorNode | undefined
  let low: OscillatorNode | undefined
  let motorGain: GainNode | undefined
  let muted = false

  function enable() {
    if (!context) {
      context = new AudioContext()
      motorGain = context.createGain()
      motorGain.gain.value = 0
      const filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 250
      oscillator = context.createOscillator()
      oscillator.type = 'triangle'
      oscillator.frequency.value = 43
      low = context.createOscillator()
      low.type = 'sine'
      low.frequency.value = 26
      oscillator.connect(filter)
      low.connect(filter)
      filter.connect(motorGain)
      motorGain.connect(context.destination)
      oscillator.start()
      low.start()
    }
    if (context.state === 'suspended') void context.resume().catch(() => {})
  }

  return {
    enable,
    toggle() {
      muted = !muted
      if (!muted) enable()
      return muted
    },
    update(speed: number, throttle: boolean, driving: boolean) {
      if (!context || !oscillator || !low || !motorGain) return
      const t = context.currentTime
      const rev = 37 + speed * 2.5 + (throttle ? 16 : 0)
      oscillator.frequency.setTargetAtTime(rev, t, 0.09)
      low.frequency.setTargetAtTime(rev / 2, t, 0.11)
      motorGain.gain.setTargetAtTime(driving && !muted ? (throttle ? 0.073 : 0.039) : 0, t, 0.12)
    },
    cue(success: boolean) {
      if (!context || muted) return
      const start = context.currentTime
      const notes = success ? [440, 554.37, 659.25] : [294, 196]
      for (const [index, pitch] of notes.entries()) {
        const tone = context.createOscillator()
        const envelope = context.createGain()
        const at = start + index * 0.12
        tone.type = 'sine'
        tone.frequency.value = pitch
        envelope.gain.setValueAtTime(0, at)
        envelope.gain.linearRampToValueAtTime(0.13, at + 0.025)
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.29)
        tone.connect(envelope).connect(context.destination)
        tone.start(at)
        tone.stop(at + 0.3)
      }
    },
  }
}
