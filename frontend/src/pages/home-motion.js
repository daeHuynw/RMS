const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

export function initHomeMotion() {
  const intro = document.querySelector('#experience')
  const contact = document.querySelector('#contact')
  const shortcuts = document.querySelector('.home-shortcuts')
  const scenes = Array.from(document.querySelectorAll('[data-home-scene]'), (element) => ({
    element,
    heading: element.querySelector('[data-split]'),
  }))
  let frame

  function settleText(element, heading) {
    heading.classList.add('reveal-complete')
    element.querySelectorAll('.rise').forEach((item) => item.classList.add('reveal-complete'))
    if (element === contact) contact.classList.add('contact-ready')
  }

  function sync() {
    frame = undefined
    const height = document.documentElement.clientHeight
    const pastHero = intro.getBoundingClientRect().top <= height * 2 / 3
    document.body.classList.toggle('home-past-hero', pastHero)
    const hideShortcuts = innerWidth >= 1000 ? intro.getBoundingClientRect().top <= height / 2 : scrollY >= 50
    shortcuts.classList.toggle('is-hidden', hideShortcuts)
    shortcuts.inert = hideShortcuts

    for (const { element, heading } of scenes) {
      if (element.classList.contains('is-in')) continue
      const bounds = (element === contact ? heading : element).getBoundingClientRect()
      const visible = Math.min(bounds.bottom, height) - Math.max(bounds.top, 0)
      const sectionInView = visible > 0 && visible >= Math.min(bounds.height, height) / 3
      if (element === intro && sectionInView) intro.classList.add('curtain-open')
      if (sectionInView && heading.getBoundingClientRect().top <= height * .95) {
        element.classList.add('is-in')
        heading.classList.add('is-in')
        if (reducedMotion.matches) settleText(element, heading)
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
      if (reducedMotion.matches) settleText(element, heading)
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
    if (!['#contact', '#experience', '#visit-info'].includes(link.hash)) return
    const section = document.getElementById(link.hash.slice(1))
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
  reducedMotion.addEventListener('change', ({ matches }) => {
    if (!matches) return
    for (const { element, heading } of scenes) {
      if (element.classList.contains('is-in')) settleText(element, heading)
    }
  })
  sync()
  return scheduleSync
}
