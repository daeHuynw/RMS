import { getLanguage, setLanguage } from './i18n.js'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let requestedLanguage
let switchingLanguage = false
let animations = []

function visibleCopy() {
  return [...document.querySelectorAll('body :is([data-en], [data-localized])')].filter((element) => {
    if (element.closest('[inert], [role="alert"], [role="status"], [aria-live]')) return false
    const { top, right, bottom, left } = element.getBoundingClientRect()
    return right > left && bottom > top && right > 0 && left < innerWidth && bottom > 0 &&
      top < innerHeight && getComputedStyle(element).visibility === 'visible'
  })
}

function fade(elements, from, to, duration) {
  if (reducedMotion.matches || document.hidden) return []
  return elements.map((element) => element.animate(
    { filter: [`opacity(${from})`, `opacity(${to})`] },
    { duration, easing: 'ease-in-out', fill: 'both' },
  ))
}

const finish = (effects) => Promise.allSettled(effects.map((effect) => effect.finished))
const cancel = (effects) => effects.forEach((effect) => effect.cancel())

reducedMotion.addEventListener('change', ({ matches }) => {
  if (matches) cancel(animations)
})

export async function changeLanguage(language) {
  if (language !== 'vi' && language !== 'en') return
  requestedLanguage = language
  if (switchingLanguage || requestedLanguage === getLanguage()) return
  switchingLanguage = true
  try {
    while (requestedLanguage !== getLanguage()) {
      animations = fade(visibleCopy(), 1, .35, 140)
      if (animations.length) await finish(animations)
      const fadeOut = animations
      const top = scrollY
      setLanguage(requestedLanguage)
      if (fadeOut.length) await Promise.resolve()
      if (scrollY !== top) scrollTo({ top, behavior: 'instant' })
      animations = fadeOut.length ? fade(visibleCopy(), .35, 1, 200) : []
      cancel(fadeOut)
      if (animations.length) await finish(animations)
      cancel(animations)
    }
  } finally {
    cancel(animations)
    animations = []
    switchingLanguage = false
  }
}
