const pages = new Set([
  '/', '/index.html', '/home.html', '/menu.html', '/reservations.html',
  '/cart.html', '/my-orders.html', '/profile.html', '/register.html', '/login.html',
])
export const diningTransitionKey = 'rms-dining-transition'
const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
let leaving = false

export const isDiningPath = (path) => pages.has(path)

function addCurtain(direction) {
  const curtain = document.createElement('div')
  curtain.className = `dining-curtain dining-curtain-${direction}`
  curtain.setAttribute('aria-hidden', 'true')
  curtain.textContent = 'RMS'
  document.body.append(curtain)
  return curtain
}

export function restoreDiningTransition() {
  if (!pages.has(location.pathname)) return
  try {
    const incoming = sessionStorage.getItem(diningTransitionKey)
    sessionStorage.removeItem(diningTransitionKey)
    if (incoming === location.href && !prefersReducedMotion()) {
      const curtain = addCurtain('in')
      const animation = curtain.getAnimations()[0]
      if (animation) animation.finished.then(() => curtain.remove(), () => curtain.remove())
      else curtain.remove()
    }
  } catch {
    // The pages still work if session storage is restricted.
  } finally {
    document.documentElement.classList.remove('dining-arrival-pending')
  }
}

export function navigateWithDiningTransition(href) {
  const destination = new URL(href, location.href)
  if (prefersReducedMotion() || destination.origin !== location.origin ||
    destination.pathname === location.pathname || !pages.has(destination.pathname)) return false
  if (leaving) return true
  const curtain = addCurtain('out')
  const animation = curtain.getAnimations()[0]
  if (!animation) {
    curtain.remove()
    return false
  }
  leaving = true
  const navigate = () => {
    try {
      sessionStorage.setItem(diningTransitionKey, destination.href)
    } catch {
      // The exit animation still works without a saved destination.
    }
    location.assign(destination.href)
  }
  animation.finished.then(navigate, navigate)
  return true
}

export function initDiningTransitions() {
  if (!pages.has(location.pathname)) return
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
      event.shiftKey || event.altKey) return
    const link = event.target.closest?.('a[href]')
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return
    if (navigateWithDiningTransition(link.href)) event.preventDefault()
  })

  addEventListener('pageshow', ({ persisted }) => {
    if (persisted) {
      leaving = false
      document.querySelector('.dining-curtain')?.remove()
    }
  })
}
