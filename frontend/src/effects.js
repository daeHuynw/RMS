import { onLanguageChange } from './i18n.js'

const motion = matchMedia('(prefers-reduced-motion: reduce)')
const revealTargets = '[data-split], .rise, [data-reveal]'

export function splitText(el) {
  if (!el) return
  const text = el.textContent
  if (motion.matches) {
    if (el.querySelector('.char')) el.textContent = text
    el.removeAttribute('aria-label')
    return
  }
  if (el.querySelector('.char') || !text.trim()) return
  el.setAttribute('aria-label', text)
  el.setAttribute('data-split', '')
  el.textContent = ''
  const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(document.documentElement.lang) : null
  let i = 0
  for (const word of text.match(/\s+|\S+/gu)) {
    if (/^\s/u.test(word)) {
      el.appendChild(document.createTextNode(word))
      continue
    }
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
  }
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
  root.querySelectorAll('[data-split]').forEach(splitText)
  root.querySelectorAll(revealTargets).forEach((el) => {
    if (el.closest('[data-home-scene]')) return
    if (el.classList.contains('is-in')) return
    if (motion.matches || !io) {
      io?.unobserve(el)
      el.classList.add('is-in', 'reveal-complete')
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

reveal()
initToTop()
motion.addEventListener('change', () => {
  if (motion.matches) {
    document.querySelectorAll('[data-split].is-in').forEach((heading) => {
      heading.classList.add('reveal-complete')
    })
  }
  reveal()
})
onLanguageChange(() => {
  document.querySelectorAll('[data-split].is-in').forEach((heading) => heading.classList.add('reveal-complete'))
  queueMicrotask(() => reveal())
})
