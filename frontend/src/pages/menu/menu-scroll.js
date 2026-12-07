export function bindMenuScroll({ filters, masthead, sections, stage, stageEl, images }) {
  const buttons = [...filters.children]
  const courses = sections.map((section) => section.firstElementChild)
  const nav = document.getElementById('app-nav')
  let active = -1
  let frame = 0

  function activate(index) {
    if (index === active) return
    const previous = sections[active]
    if (previous?.contains(document.activeElement)) buttons[index].focus({ preventScroll: true })
    buttons[active]?.setAttribute('aria-pressed', 'false')
    previous?.classList.remove('is-current')
    if (previous) previous.inert = true
    buttons[index].setAttribute('aria-pressed', 'true')
    sections[index].inert = false
    sections[index].classList.add('is-current')
    stage.show(images[index], index, Math.sign(index - active))
    stage.preload(images[index - 1])
    stage.preload(images[index + 1])
    active = index
  }

  function sync() {
    frame = 0
    if (filters.hidden) return
    const line = parseFloat(getComputedStyle(sections[0]).scrollMarginTop)
    let index = 0
    for (let i = 1; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top > line + 1) break
      index = i
    }
    activate(index)
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(sync)
  }

  function scrollToCourse(index) {
    sections[index]?.scrollIntoView({ block: 'start', behavior: 'instant' })
    schedule()
  }

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => scrollToCourse(index))
    button.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      const next = index + (event.key === 'ArrowRight' ? 1 : -1)
      if (!buttons[next]) return
      event.preventDefault()
      buttons[next].focus({ preventScroll: true })
      scrollToCourse(next)
    })
  })

  function measure() {
    if (filters.hidden) return
    const style = document.body.style
    style.setProperty('--menu-top', `${nav.offsetHeight}px`)
    style.setProperty('--menu-bar-height', `${filters.offsetHeight}px`)
    style.setProperty('--menu-masthead-height', `${masthead.offsetHeight}px`)
    const line = parseFloat(getComputedStyle(sections[0]).scrollMarginTop)
    // A tall course scrolls naturally until its last line fits above the viewport edge.
    for (const course of courses) {
      course.style.setProperty('--course-pin-top', `${Math.min(line, innerHeight - course.offsetHeight)}px`)
    }
    schedule()
  }

  function releaseReadingHold(element) {
    const course = element.closest('.menu-course')
    if (!course?.parentElement.classList.contains('is-current')) return
    // Keep the visible text in place when expanding a course while it is pinned.
    const hold = course.getBoundingClientRect().top - course.parentElement.getBoundingClientRect().top
    if (hold > 1) scrollBy({ top: -hold, behavior: 'instant' })
  }

  const layout = new ResizeObserver(measure)
  for (const element of [nav, masthead, filters, stageEl, ...courses]) layout.observe(element)
  addEventListener('scroll', schedule, { passive: true })
  addEventListener('resize', measure)
  addEventListener('pageshow', measure)
  measure()
  sync()
  return { step: (offset) => scrollToCourse(active + offset), releaseReadingHold }
}
