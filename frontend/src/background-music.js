import { onLanguageChange } from './i18n.js'
import { translated } from './localize.js'

const source = import.meta.env.VITE_RMS_MUSIC_URL?.trim()
const labels = {
  unavailable: ['Chưa có nhạc nền', 'Background music is unavailable'],
  off: ['Bật nhạc nền', 'Play background music'],
  starting: ['Dừng tải nhạc nền', 'Stop loading background music'],
  playing: ['Tắt nhạc nền', 'Pause background music'],
  resume: ['Phát tiếp nhạc nền', 'Resume background music'],
  failed: ['Không phát được nhạc nền. Bấm để thử lại.', 'Music could not play. Select to retry.'],
}

export function mountBackgroundMusic(toggle, scope) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'app-nav-sound'
  button.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="M3 9h4l5-4v14l-5-4H3z"/>
      <path class="sound-waves" d="M15 9a4.25 4.25 0 0 1 0 6m3-9a8.5 8.5 0 0 1 0 12"/>
      <path class="sound-cross" d="m16 10 5 5m0-5-5 5"/>
      <path class="sound-resume" d="m16 9 5 3-5 3z"/>
    </svg>`
  toggle.after(button)

  let state
  function show(next) {
    state = next
    const label = translated(...labels[state])
    button.dataset.sound = state
    button.setAttribute('aria-pressed', String(state === 'playing'))
    button.setAttribute('aria-label', label)
    button.title = label
  }
  onLanguageChange(() => show(state))
  show(source ? 'off' : 'unavailable')
  if (!source) {
    button.setAttribute('aria-disabled', 'true')
    return
  }

  const audio = document.createElement('audio')
  audio.hidden = true
  audio.loop = true
  audio.preload = 'none'
  audio.volume = .24
  button.after(audio)

  const preferenceKey = `rms-music-${scope}`
  const positionKey = `${preferenceKey}-position:${source}`
  let enabled = false
  let position = 0
  let request = 0

  function loadSession() {
    try {
      enabled = localStorage.getItem(preferenceKey) === 'on'
      const time = Number(sessionStorage.getItem(positionKey))
      if (Number.isFinite(time) && time >= 0) position = time
    } catch {
      // Playback controls are available when browser storage is disabled.
    }
  }

  function savePosition() {
    if (audio.readyState === 0 || !Number.isFinite(audio.currentTime)) return
    position = audio.currentTime
    try {
      sessionStorage.setItem(positionKey, String(position))
    } catch {
      // Keep the position in memory for this page.
    }
  }

  function seek() {
    if (Number.isFinite(audio.duration) && audio.duration > 0) audio.currentTime = position % audio.duration
  }
  audio.addEventListener('loadedmetadata', seek)

  async function play() {
    const attempt = ++request
    show('starting')
    if (!audio.hasAttribute('src') || audio.error) audio.src = source
    if (audio.readyState > 0) seek()
    try {
      await audio.play()
      if (attempt === request) show('playing')
    } catch (error) {
      if (attempt === request) show(error.name === 'NotAllowedError' ? 'resume' : 'failed')
    }
  }

  function pause() {
    request++
    savePosition()
    audio.pause()
    show('off')
  }

  button.addEventListener('click', () => {
    enabled = state !== 'starting' && state !== 'playing'
    try {
      localStorage.setItem(preferenceKey, enabled ? 'on' : 'off')
    } catch {
      // Use the in-memory choice.
    }
    if (enabled) void play()
    else pause()
  })

  audio.addEventListener('error', () => { if (enabled) show('failed') })
  audio.addEventListener('pause', () => {
    if (state === 'playing' && audio.paused) {
      savePosition()
      show('resume')
    }
  })
  addEventListener('pagehide', pause)
  addEventListener('pageshow', ({ persisted }) => {
    if (!persisted) return
    loadSession()
    if (enabled) void play()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) savePosition()
  })

  loadSession()
  if (enabled) void play()
}
