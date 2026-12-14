import { useEffect, useRef } from 'react'
import musicUrl from './assets/music-2.ogg'

export const MUSIC_SETTINGS_KEY = 'ludo-music-settings'
const DEFAULT_MUSIC_SETTINGS = { enabled: true, volume: 70 }
const MUSIC_GAIN = 0.2
const FADE_MS = 100

export function readMusicSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(MUSIC_SETTINGS_KEY))
    return {
      enabled: typeof saved?.enabled === 'boolean' ? saved.enabled : DEFAULT_MUSIC_SETTINGS.enabled,
      volume: Number.isInteger(saved?.volume) && saved.volume >= 0 && saved.volume <= 100
        ? saved.volume : DEFAULT_MUSIC_SETTINGS.volume,
    }
  } catch {
    return DEFAULT_MUSIC_SETTINGS
  }
}

export default function useBackgroundMusic({ enabled, volume }) {
  const audioRef = useRef(null)

  useEffect(() => {
    const audio = new Audio(musicUrl)
    audio.loop = true
    audio.volume = 0
    audioRef.current = audio
    return () => {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    const audio = audioRef.current
    const listeners = new AbortController()
    async function tryPlay(event) {
      if (listeners.signal.aborted || (event && !event.isTrusted)) return
      try {
        await audio.play()
        listeners.abort()
      } catch (error) {
        if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') listeners.abort()
      }
    }

    for (const event of ['pointerup', 'click', 'keydown']) {
      window.addEventListener(event, tryPlay, { capture: true, signal: listeners.signal })
    }
    void tryPlay()
    return () => listeners.abort()
  }, [enabled])

  useEffect(() => {
    const audio = audioRef.current
    const from = audio.volume
    const target = enabled ? volume / 100 * MUSIC_GAIN : 0
    const start = performance.now()
    let frame

    function fade(now) {
      const progress = Math.min(1, (now - start) / FADE_MS)
      audio.volume = from + (target - from) * Math.max(0, progress)
      if (progress < 1) frame = requestAnimationFrame(fade)
      else if (!enabled) audio.pause()
    }

    frame = requestAnimationFrame(fade)
    return () => cancelAnimationFrame(frame)
  }, [enabled, volume])
}
