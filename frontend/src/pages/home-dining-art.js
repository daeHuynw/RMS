import { onLanguageChange } from '../i18n.js'
import { setCopy, translated } from '../localize.js'

const dishInterval = 5000
const easeOut = 'cubic-bezier(.215, .61, .355, 1)'
const dishNames = [
  ['Gỏi cuốn', 'Fresh Spring Rolls'],
  ['Vịt áp chảo, sốt me', 'Pan-Seared Duck with Tamarind'],
  ['Bánh khọt tôm', 'Crisp Rice-Flour Cakes with Prawns'],
]

export function initHomeDiningArt() {
  const windowGlass = document.querySelector('.home-arch-glass')
  const snowfall = new IntersectionObserver(([entry]) => {
    windowGlass.classList.toggle('is-visible', entry.isIntersecting)
  })
  snowfall.observe(windowGlass)

  const plate = document.querySelector('.home-plate')
  const illustrations = plate.querySelectorAll('.home-plated-dish')
  const splash = plate.querySelector('.home-plate-splash')
  const status = document.getElementById('home-dish-status')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let current = 0
  let inView = false
  let timer
  let dishAnimations = []

  function labelPlate() {
    const dish = translated(...dishNames[current])
    const next = translated('Xem món tiếp theo', 'Show the next dish')
    plate.setAttribute('aria-label', `${dish}. ${next}`)
  }

  function stopDishAnimation() {
    dishAnimations.forEach((animation) => animation.cancel())
    dishAnimations = []
  }

  function visibleDish() {
    let visible
    for (const image of illustrations) {
      const { opacity, scale } = getComputedStyle(image)
      if (!visible || Number(opacity) > visible.opacity) {
        visible = { image, opacity: Number(opacity), scale }
      }
    }
    return visible
  }

  function animateDishChange({ image, opacity, scale }, incoming) {
    // A quick series of taps can return to the image already on screen.
    if (image === incoming) {
      dishAnimations = [incoming.animate([
        { scale, opacity },
        { scale: 1, opacity: 1 },
      ], { duration: 180, easing: easeOut })]
      return
    }

    dishAnimations = [
      image.animate([
        { scale, opacity },
        { scale: .1, opacity: 0 },
      ], { duration: 220, easing: 'ease-in-out' }),
      splash.animate([
        { scale: .18, opacity: 0 },
        { scale: .53, opacity: .86, offset: .22 },
        { scale: 1.16, opacity: 0 },
      ], { delay: 145, duration: 280, easing: easeOut, fill: 'backwards' }),
      incoming.animate([
        { scale: .68, opacity: 0 },
        { scale: 1.02, opacity: 1, offset: .8 },
        { scale: 1, opacity: 1 },
      ], { delay: 240, duration: 300, easing: easeOut, fill: 'backwards' }),
    ]
  }

  function nextDish() {
    const outgoing = reducedMotion.matches ? null : visibleDish()
    stopDishAnimation()
    illustrations[current].classList.remove('is-current')
    current = (current + 1) % illustrations.length
    illustrations[current].classList.add('is-current')
    if (outgoing) animateDishChange(outgoing, illustrations[current])
    labelPlate()
  }

  function canRotateDishes() {
    return inView && !document.hidden && !reducedMotion.matches
  }

  function scheduleNextDish() {
    clearTimeout(timer)
    if (!canRotateDishes()) return
    timer = setTimeout(() => {
      if (!canRotateDishes()) return
      nextDish()
      scheduleNextDish()
    }, dishInterval)
  }

  const plateVisibility = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .25
    scheduleNextDish()
  }, { threshold: .25 })
  plateVisibility.observe(plate)
  document.addEventListener('visibilitychange', scheduleNextDish)
  reducedMotion.addEventListener('change', () => {
    stopDishAnimation()
    scheduleNextDish()
  })

  plate.addEventListener('click', () => {
    nextDish()
    setCopy(status, ...dishNames[current])
    scheduleNextDish()
  })
  onLanguageChange(labelPlate)
  labelPlate()
}
