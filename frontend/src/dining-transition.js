const pages = new Set(['/home.html', '/menu.html', '/reservations.html'])
const storageKey = 'rms-dining-transition'
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

function addCurtain(direction) {
  const curtain = document.createElement('div')
  curtain.className = `dining-curtain dining-curtain-${direction}`
  curtain.setAttribute('aria-hidden', 'true')
  curtain.textContent = 'RMS'
  document.body.append(curtain)
  return curtain
}

export function initDiningTransitions() {
  if (reducedMotion.matches) return
  try {
    const incoming = sessionStorage.getItem(storageKey)
    sessionStorage.removeItem(storageKey)
    if (incoming === location.href) {
      const curtain = addCurtain('in')
      const animation = curtain.getAnimations()[0]
      if (animation) animation.finished.then(() => curtain.remove(), () => curtain.remove())
      else curtain.remove()
    }
  } catch {
    // The pages still work if session storage is restricted.
  }

  let leaving = false
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
      event.shiftKey || event.altKey || reducedMotion.matches) return
    const link = event.target.closest?.('a[href]')
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return
    const destination = new URL(link.href)
    if (destination.origin !== location.origin || destination.pathname === location.pathname ||
      !pages.has(destination.pathname)) return
    if (leaving) {
      event.preventDefault()
      return
    }
    try {
      sessionStorage.setItem(storageKey, destination.href)
    } catch {
      return
    }
    const curtain = addCurtain('out')
    const animation = curtain.getAnimations()[0]
    if (!animation) {
      curtain.remove()
      return
    }
    event.preventDefault()
    leaving = true
    const navigate = () => location.assign(destination.href)
    animation.finished.then(navigate, navigate)
  })

  addEventListener('pageshow', ({ persisted }) => {
    if (persisted) {
      leaving = false
      document.querySelector('.dining-curtain')?.remove()
    }
  })
}
