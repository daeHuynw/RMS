import { getLanguage, setLanguage } from '../i18n.js'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let requestedLanguage
let switchingLanguage = false

export async function changeHomeLanguage(language) {
  requestedLanguage = language
  if (switchingLanguage || requestedLanguage === getLanguage()) return
  switchingLanguage = true
  try {
    while (requestedLanguage !== getLanguage()) {
      const copy = [...document.querySelectorAll('body :is([data-en], [data-localized])')].filter((element) => {
        const { top, bottom } = element.getBoundingClientRect()
        return bottom > 0 && top < innerHeight && getComputedStyle(element).visibility === 'visible'
      })
      const animate = (from, to, duration) => reducedMotion.matches ? [] : copy.map((element) =>
        element.animate({ filter: [`opacity(${from})`, `opacity(${to})`] }, { duration, easing: 'ease-in-out', fill: 'both' }))
      const fadeOut = animate(1, .35, 140)
      await Promise.allSettled(fadeOut.map((animation) => animation.finished))
      const top = scrollY
      setLanguage(requestedLanguage)
      await Promise.resolve()
      if (scrollY !== top) scrollTo({ top, behavior: 'instant' })
      const fadeIn = animate(.35, 1, 200)
      fadeOut.forEach((animation) => animation.cancel())
      await Promise.allSettled(fadeIn.map((animation) => animation.finished))
      fadeIn.forEach((animation) => animation.cancel())
    }
  } finally {
    switchingLanguage = false
  }
}

export function initHomeMotion() {
  const intro = document.querySelector('#experience')
  const contact = document.querySelector('#contact')
  const shortcuts = document.querySelector('.home-shortcuts')
  const scenes = Array.from(document.querySelectorAll('[data-home-scene]'), (element) => ({
    element,
    heading: element.querySelector('[data-split]'),
  }))
  let frame

  function sync() {
    frame = undefined
    const height = document.documentElement.clientHeight
    const pastHero = intro.getBoundingClientRect().top <= height * 2 / 3
    document.body.classList.toggle('home-past-hero', pastHero)
    const hideShortcuts = innerWidth >= 1000 ? intro.getBoundingClientRect().top <= height / 2 : scrollY >= 50
    shortcuts.classList.toggle('is-hidden', hideShortcuts)
    shortcuts.inert = hideShortcuts
    const brand = document.querySelector('.app-nav-dining .app-nav-brand')
    if (brand) brand.inert = pastHero

    for (const { element, heading } of scenes) {
      const bounds = (element === contact ? heading : element).getBoundingClientRect()
      const visible = Math.min(bounds.bottom, height) - Math.max(bounds.top, 0)
      const sectionInView = visible > 0 && visible >= Math.min(bounds.height, height) / 3
      if (element === intro && sectionInView) intro.classList.add('curtain-open')
      if (visible <= 0) {
        if (element === contact && element.classList.contains('is-in')) continue
        if (!element.classList.contains('is-in')) continue
        element.classList.remove('is-in')
        heading.classList.remove('is-in', 'reveal-complete')
        element.querySelectorAll('.rise.reveal-complete').forEach((item) => item.classList.remove('reveal-complete'))
      } else if (sectionInView && heading.getBoundingClientRect().top <= height * .95) {
        element.classList.add('is-in')
        heading.classList.add('is-in')
      }
    }
  }

  function scheduleSync() {
    frame ??= requestAnimationFrame(sync)
  }

  for (const { element, heading } of scenes) {
    element.classList.add('home-scene-ready')
    heading.classList.add('reveal-pending')
    element.addEventListener('focusin', ({ target }) => {
      target.closest('.rise')?.classList.add('reveal-complete')
      if (element === contact && target !== element) element.classList.add('contact-ready')
      if (target === element || element.classList.contains('is-in')) return
      element.classList.add('is-in')
      heading.classList.add('is-in', 'reveal-complete')
      if (element === intro) intro.classList.add('curtain-open')
    })
  }
  const revealContactAnchor = () => {
    if (location.hash === '#contact') contact.classList.add('contact-ready')
    scheduleSync()
  }
  revealContactAnchor()
  addEventListener('hashchange', revealContactAnchor)
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
      event.shiftKey || event.altKey) return
    const link = event.target.closest('a[href]')
    if (!link || (link.target && link.target !== '_self') || link.origin !== location.origin ||
      link.pathname !== location.pathname || link.search !== location.search) return
    const section = link.hash === '#contact' ? contact : link.hash === '#experience' ? intro : null
    if (!section) return
    event.preventDefault()
    if (location.hash !== link.hash) history.pushState(null, '', link.hash)
    revealContactAnchor()
    section.focus({ preventScroll: true })
    section.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' })
  })
  addEventListener('scroll', scheduleSync, { passive: true })
  addEventListener('resize', scheduleSync)
  addEventListener('pageshow', scheduleSync)
  sync()
  return scheduleSync
}
