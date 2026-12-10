import { onLanguageChange } from '../i18n.js'
import { setCopy, translated } from '../localize.js'

const dishInterval = 5000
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
  const status = document.getElementById('home-dish-status')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let current = 0
  let inView = false
  let timer

  function labelPlate() {
    const dish = translated(...dishNames[current])
    const next = translated('Xem món tiếp theo', 'Show the next dish')
    plate.setAttribute('aria-label', `${dish}. ${next}`)
  }

  function nextDish() {
    illustrations[current].classList.remove('is-current')
    current = (current + 1) % illustrations.length
    illustrations[current].classList.add('is-current')
    labelPlate()
  }

  function scheduleNextDish() {
    clearTimeout(timer)
    if (inView && !document.hidden && !reducedMotion.matches) {
      timer = setTimeout(() => {
        nextDish()
        scheduleNextDish()
      }, dishInterval)
    }
  }

  const plateVisibility = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .25
    scheduleNextDish()
  }, { threshold: .25 })
  plateVisibility.observe(plate)
  document.addEventListener('visibilitychange', scheduleNextDish)
  reducedMotion.addEventListener('change', scheduleNextDish)

  plate.addEventListener('click', () => {
    nextDish()
    setCopy(status, ...dishNames[current])
    scheduleNextDish()
  })
  onLanguageChange(labelPlate)
  labelPlate()
}
