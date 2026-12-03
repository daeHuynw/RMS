export function bindMenuScroll({ filters, sections, stage, reducedMotion, images }) {
  const buttons = [...filters.children]
  let active = 0
  let scrollFrame = 0
  let scrollingTo
  let scrollTimer
  let headingMotion

  function showHeading(section) {
    headingMotion?.cancel()
    if (!section || reducedMotion.matches) return
    headingMotion = section.firstElementChild.animate([
      { opacity: 0, transform: 'translateX(-1.25rem)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 500, easing: 'ease-out' })
  }

  function activate(index) {
    if (index === active) return false
    const direction = Math.sign(index - active)
    buttons[active].setAttribute('aria-pressed', 'false')
    active = index
    const button = buttons[index]
    button.setAttribute('aria-pressed', 'true')
    // Reveal the active chip without scrolling its vertical ancestors.
    const bar = filters.getBoundingClientRect()
    const chip = button.getBoundingClientRect()
    if (chip.left < bar.left || chip.right > bar.right) {
      filters.scrollLeft += chip.left < bar.left ? chip.left - bar.left - 8 : chip.right - bar.right + 8
    }
    stage.show(images[index], index, direction)
    stage.preload(images[index - 1])
    stage.preload(images[index + 1])
    return true
  }

  function sync() {
    scrollFrame = 0
    if (scrollingTo != null || !sections.length) return
    const readingLine = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) + 4
    let index = 0
    for (const section of sections) {
      if (section.getBoundingClientRect().top > readingLine) break
      index++
    }
    if (activate(index)) showHeading(sections[index - 1])
  }

  function settle() {
    clearTimeout(scrollTimer)
    const target = scrollingTo
    scrollingTo = undefined
    sync()
    if (target != null && target === active) showHeading(sections[target - 1])
  }

  function scrollToCategory(index) {
    if (!buttons[index]) return
    const behavior = reducedMotion.matches ? 'instant' : 'smooth'
    activate(index)
    scrollingTo = index
    const section = sections[index - 1]
    if (section) section.scrollIntoView({ block: 'start', behavior })
    else scrollTo({ top: 0, behavior })
    clearTimeout(scrollTimer)
    if (behavior === 'instant') settle()
    else scrollTimer = setTimeout(settle, 180)
  }

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => scrollToCategory(index))
    button.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      const next = index + (event.key === 'ArrowRight' ? 1 : -1)
      event.preventDefault()
      buttons[next]?.focus({ preventScroll: true })
      scrollToCategory(next)
    })
  })

  addEventListener('scroll', () => {
    if (scrollingTo != null) {
      clearTimeout(scrollTimer)
      scrollTimer = setTimeout(settle, 140)
    } else if (!scrollFrame) scrollFrame = requestAnimationFrame(sync)
  }, { passive: true })
  addEventListener('wheel', settle, { passive: true })
  addEventListener('resize', settle)
  addEventListener('pageshow', settle)
  reducedMotion.addEventListener('change', ({ matches }) => {
    if (!matches) return
    headingMotion?.cancel()
    if (scrollingTo != null) scrollToCategory(scrollingTo)
  })
  stage.show(images[0], 0)
  stage.preload(images[1])
  sync()
  return (offset) => scrollToCategory(active + offset)
}
