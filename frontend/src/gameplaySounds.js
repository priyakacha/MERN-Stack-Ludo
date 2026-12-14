import { useEffect } from 'react'

let context
let master
let level = 0
let diceBuffer
let diceSource
let moveCue

export function useGameplaySoundSettings(volume) {
  useEffect(() => {
    level = volume / 100
    if (master) {
      const now = context.currentTime
      const gain = master.gain
      const from = gain.value
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(from, now)
      gain.linearRampToValueAtTime(level, now + 0.06)
    }
  }, [volume])
}

export function unlockGameplaySounds() {
  if (!window.AudioContext) return

  try {
    if (!context) {
      context = new AudioContext()
      master = context.createGain()
      master.gain.value = level
      master.connect(context.destination)
    }
    if (context.state === 'suspended') return context.resume().catch(() => {})
  } catch {
    // Gameplay remains available when audio is unavailable.
  }
}

export function playTokenLanding() {
  if (context?.state !== 'running' || !level || document.hidden) return

  const now = context.currentTime
  const tone = context.createOscillator()
  const envelope = context.createGain()

  tone.type = 'sine'
  tone.frequency.setValueAtTime(420, now)
  tone.frequency.exponentialRampToValueAtTime(270, now + 0.075)
  envelope.gain.setValueAtTime(0, now)
  envelope.gain.linearRampToValueAtTime(0.11, now + 0.012)
  envelope.gain.exponentialRampToValueAtTime(0.00009, now + 0.095)
  tone.connect(envelope).connect(master)
  tone.onended = () => {
    tone.disconnect()
    envelope.disconnect()
  }
  tone.start(now)
  tone.stop(now + 0.1)
}

function createDiceBuffer() {
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.round(rate * 0.42), rate)
  const samples = buffer.getChannelData(0)
  const taps = [
    [0, 270, 0.48], [0.058, 335, 0.75], [0.125, 285, 0.6],
    [0.205, 310, 0.5], [0.286, 255, 0.4], [0.355, 290, 0.3],
  ]
  taps.forEach(([at, frequency, strength]) => {
    const start = Math.round(at * rate)
    let grain = 0
    const smoothing = 1 - Math.exp(-2 * Math.PI * 620 / rate)
    for (let i = 0; i < rate * 0.065 && start + i < samples.length; i++) {
      const time = i / rate
      grain += (Math.random() * 2 - 1 - grain) * smoothing
      const wood = Math.sin(2 * Math.PI * frequency * time) + 0.24 * Math.sin(2 * Math.PI * frequency * 1.67 * time)
      const envelope = Math.min(1, time / 0.004) * Math.exp(-time * 88) * Math.max(0, 1 - time / 0.065)
      samples[start + i] += (0.15 * wood + 0.07 * grain) * strength * envelope
    }
  })
  return buffer
}

export function playDiceRattle() {
  const resume = unlockGameplaySounds()
  let pending = true

  function play() {
    if (!pending || context?.state !== 'running' || !level || document.hidden) return
    diceSource?.stop()
    const source = context.createBufferSource()
    diceBuffer ??= createDiceBuffer()
    source.buffer = diceBuffer
    source.connect(master)
    source.onended = () => {
      source.disconnect()
      if (diceSource === source) diceSource = undefined
    }
    diceSource = source
    source.start()
  }

  if (resume) void resume.then(play)
  else play()
  return () => { pending = false }
}

export function playCaptureCue(animated) {
  if (context?.state !== 'running' || !level || document.hidden) return

  stopMoveCue()
  // A round, downward slide followed by a quiet rebound.
  const start = context.currentTime + (animated ? 0.065 : 0)
  const tone = context.createOscillator()
  const envelope = context.createGain()
  tone.type = 'sine'
  tone.frequency.setValueAtTime(535, start)
  tone.frequency.exponentialRampToValueAtTime(230, start + 0.105)
  tone.frequency.exponentialRampToValueAtTime(340, start + 0.17)
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(0.14, start + 0.014)
  envelope.gain.exponentialRampToValueAtTime(0.031, start + 0.105)
  envelope.gain.linearRampToValueAtTime(0.052, start + 0.139)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.23)
  tone.connect(envelope).connect(master)
  tone.onended = () => {
    tone.disconnect()
    envelope.disconnect()
    if (moveCue === tone) moveCue = undefined
  }
  moveCue = tone
  tone.start(start)
  tone.stop(start + 0.23)
}

const PLAYER_FINISH = [523, 659, 784]
const RESULTS = [659, 784, 880, 1047]

export function stopMoveCue() {
  moveCue?.stop()
  moveCue = undefined
}

export function playMoveCue({ playerFinished, gameFinished, animated }) {
  if (context?.state !== 'running' || !level || document.hidden) return
  const notes = [
    ...(playerFinished ? PLAYER_FINISH : []),
    ...(gameFinished ? RESULTS : []),
  ]
  if (!notes.length) return

  stopMoveCue()
  const tone = context.createOscillator()
  const envelope = context.createGain()
  // Leave space for the final landing pop to decay before the cue starts.
  const start = context.currentTime + (animated ? 0.07 : 0)
  tone.type = 'triangle'
  envelope.gain.value = 0
  notes.forEach((frequency, index) => {
    const at = start + index * 0.115
    tone.frequency.setValueAtTime(frequency, at)
    envelope.gain.setValueAtTime(0, at)
    envelope.gain.linearRampToValueAtTime(0.075, at + 0.012)
    envelope.gain.exponentialRampToValueAtTime(0.000075, at + 0.11)
  })
  tone.connect(envelope).connect(master)
  moveCue = tone
  tone.onended = () => {
    tone.disconnect()
    envelope.disconnect()
    if (moveCue === tone) moveCue = undefined
  }
  tone.start(start)
  tone.stop(start + notes.length * 0.115)
}
