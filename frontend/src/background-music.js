import { onLanguageChange } from './i18n.js'
import { translated } from './localize.js'

const customSource = import.meta.env.VITE_RMS_MUSIC_URL?.trim()
const mp3Source = `${import.meta.env.BASE_URL}from-the-start-ambient.mp3`
const opusSource = `${import.meta.env.BASE_URL}from-the-start-ambient.ogg`
const labels = {
  off: ['Bật nhạc nền', 'Play background music'],
  starting: ['Dừng tải nhạc nền', 'Stop loading background music'],
  playing: ['Tắt nhạc nền', 'Turn off background music'],
  blocked: ['Phát nhạc nền', 'Play background music'],
  resume: ['Tiếp tục nhạc nền', 'Resume background music'],
  failed: ['Không phát được nhạc nền. Bấm để thử lại.', 'Music could not play. Select to retry.'],
}

function musicPreferences(scope) {
  return scope === 'guest' ? sessionStorage : localStorage
}

function musicEnabled(scope) {
  try {
    const saved = musicPreferences(scope).getItem(`rms-music-${scope}`)
    if (saved !== null) return saved === 'on'
  } catch {
    // The default still applies when browser storage is disabled.
  }
  return scope === 'guest'
}

export function prepareBackgroundMusic(scope, { startImmediately = false } = {}) {
  const audio = document.createElement('audio')
  audio.hidden = true
  audio.loop = true
  audio.preload = 'auto'
  if (customSource) audio.volume = .24
  let startup
  if (musicEnabled(scope)) {
    audio.src = musicSource(audio)
    if (startImmediately) {
      startup = audio.play()
      // The navigation control reports the result once it is mounted.
      void startup.catch(() => {})
    }
  }
  return { audio, startup }
}

function musicSource(audio) {
  if (customSource) return customSource
  return audio.canPlayType('audio/ogg; codecs="opus"') ? opusSource : mp3Source
}

export function mountBackgroundMusic(toggle, scope, { audio, startup } = prepareBackgroundMusic(scope)) {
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

  button.after(audio)

  const preferenceKey = `rms-music-${scope}`
  const positionKey = `${preferenceKey}-position:${customSource || mp3Source}`
  let enabled = musicEnabled(scope)
  let position = 0
  let request = 0

  function loadSession() {
    enabled = musicEnabled(scope)
    try {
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

  async function play(started) {
    const attempt = ++request
    show('starting')
    if (!audio.hasAttribute('src') || audio.error) audio.src = musicSource(audio)
    if (audio.readyState > 0) seek()
    try {
      await (started ?? audio.play())
      if (attempt === request) show('playing')
    } catch (error) {
      if (attempt === request) show(error.name === 'NotAllowedError' ? 'blocked' : 'failed')
    }
  }

  function pause({ reset = false } = {}) {
    request++
    if (reset) {
      position = 0
      seek()
    }
    savePosition()
    audio.pause()
    show('off')
  }

  function resumeOnInteraction(event) {
    if (!enabled || !event.isTrusted || button.contains(event.target)) return
    if (state === 'blocked' || state === 'resume') void play()
  }
  document.addEventListener('click', resumeOnInteraction, { capture: true })
  document.addEventListener('keydown', resumeOnInteraction, { capture: true })

  button.addEventListener('click', () => {
    enabled = state !== 'starting' && state !== 'playing'
    try {
      musicPreferences(scope).setItem(preferenceKey, enabled ? 'on' : 'off')
    } catch {
      // Use the in-memory choice.
    }
    if (enabled) void play()
    else pause({ reset: true })
  })

  audio.addEventListener('error', () => { if (enabled) show('failed') })
  audio.addEventListener('pause', () => {
    if (state === 'playing' && audio.paused) {
      savePosition()
      show('resume')
    }
  })
  addEventListener('pagehide', () => pause())
  addEventListener('pageshow', ({ persisted }) => {
    if (!persisted) return
    loadSession()
    if (enabled) void play()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) savePosition()
  })

  loadSession()
  if (enabled) void play(startup)
  else pause()
}
