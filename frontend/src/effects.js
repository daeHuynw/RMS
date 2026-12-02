const motion = matchMedia('(prefers-reduced-motion: reduce)')

export function splitText(el) {
  if (!el || motion.matches || el.querySelector('.char')) return
  const text = el.textContent.trim()
  el.setAttribute('aria-label', text)
  el.setAttribute('data-split', '')
  el.textContent = ''
  const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(document.documentElement.lang) : null
  let i = 0
  text.split(/\s+/).forEach((word, w, all) => {
    const wrap = document.createElement('span')
    wrap.className = 'word'
    wrap.setAttribute('aria-hidden', 'true')
    const characters = graphemes ? Array.from(graphemes.segment(word), ({ segment }) => segment) : Array.from(word)
    for (const ch of characters) {
      const s = document.createElement('span')
      s.className = 'char'
      s.style.setProperty('--i', i++)
      s.textContent = ch
      wrap.appendChild(s)
    }
    el.appendChild(wrap)
    if (w < all.length - 1) el.appendChild(document.createTextNode(' '))
  })
}

const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add('is-in')
      io.unobserve(e.target)
    }
  })
}, { threshold: 0.12 }) : null

export function reveal(root = document) {
  root.querySelectorAll('[data-split], .rise').forEach((el) => {
    if (el.classList.contains('is-in')) return
    if (motion.matches || !io) {
      el.classList.add('is-in')
      return
    }
    el.classList.add('reveal-pending')
    io.observe(el)
  })
}

export function initToTop() {
  const toTop = document.querySelector('.to-top')
  if (!toTop) return
  const sync = () => toTop.classList.toggle('active', scrollY > 400)
  addEventListener('scroll', sync, { passive: true })
  sync()
  toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: motion.matches ? 'auto' : 'smooth' }))
}

document.querySelectorAll('[data-split]').forEach(splitText)
reveal()
initToTop()