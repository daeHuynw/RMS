import { getLanguage, onLanguageChange } from './i18n.js'
import { accessToken } from './api.js'
import { changeLanguage } from './language-motion.js'
import { authQuery } from './auth-return.js'
import './validation.js'
import { copy, setCopy, translated } from './localize.js'
import { SERVER_UNREACHABLE, fetchMe, hasAnyRole, logoutAndRedirect, showPageError } from './auth.js'
import { cartCount, clearCart, onCartChange } from './cart.js'
import { statusCopy } from './status.js'
import { escapeHtml } from './utils.js'
import { initDiningTransitions, restoreDiningTransition } from './dining-transition.js'
import { mountDiningFooter } from './dining-footer.js'
import { mountBackgroundMusic, prepareBackgroundMusic } from './background-music.js'

const LINKS = [
  { href: '/home.html', label: ['Trang chủ', 'Home'], roles: null },
  { href: '/menu.html', label: ['Thực đơn', 'Menu'], roles: null },
  { href: '/reservations.html', label: ['Đặt bàn', 'Reservation'], roles: ['CUSTOMER', 'ADMIN'] },
  { href: '/my-orders.html', label: ['Đơn của tôi', 'My orders'], roles: ['CUSTOMER', 'ADMIN'] },
  { href: '/profile.html', label: ['Hồ sơ', 'Profile'], roles: ['CUSTOMER', 'STAFF', 'KITCHEN', 'ADMIN'] },
  { href: '/staff/tables.html', label: ['Sơ đồ bàn', 'Floor plan'], roles: ['STAFF', 'ADMIN'] },
  { href: '/staff/orders.html', label: ['Đơn hàng', 'Orders'], roles: ['STAFF', 'ADMIN'] },
  { href: '/staff/reservations.html', label: ['Lịch đặt', 'Reservations'], roles: ['STAFF', 'ADMIN'] },
  { href: '/kitchen/', label: ['Bếp', 'Kitchen'], roles: ['KITCHEN', 'STAFF', 'ADMIN'] },
  { href: '/admin/dashboard.html', label: ['Tổng quan', 'Dashboard'], roles: ['ADMIN'] },
  { href: '/admin/users.html', label: ['Người dùng', 'Users'], roles: ['ADMIN'] },
  { href: '/admin/menu.html', label: ['Món', 'Dishes'], roles: ['ADMIN'] },
  { href: '/admin/categories.html', label: ['Danh mục', 'Categories'], roles: ['ADMIN'] },
  { href: '/admin/tables.html', label: ['Bàn', 'Tables'], roles: ['ADMIN'] },
  { href: '/admin/discounts.html', label: ['Giảm giá', 'Discounts'], roles: ['ADMIN'] },
  { href: '/admin/reviews.html', label: ['Đánh giá', 'Reviews'], roles: ['ADMIN'] },
  { href: '/admin/settings.html', label: ['Cài đặt', 'Settings'], roles: ['ADMIN'] },
  { href: '/admin/audit.html', label: ['Nhật ký', 'Audit'], roles: ['ADMIN'] },
]

function normalizePath(pathname) {
  if (pathname.endsWith('/index.html')) {
    return pathname.replace(/index\.html$/, '')
  }
  return pathname
}

function isActive(href, pathname) {
  const path = normalizePath(pathname)
  const target = normalizePath(href)
  if (target === '/home.html') {
    return path === '/home.html'
  }
  if (target === '/kitchen/') {
    return path.startsWith('/kitchen')
  }
  return path === target || path.startsWith(target.replace(/\.html$/, ''))
}

function visibleLinks(me) {
  return LINKS.filter((link) => {
    if (link.roles == null) {
      return true
    }
    return me != null && hasAnyRole(me, link.roles)
  })
}

export const CART_ROLES = ['CUSTOMER', 'ADMIN']

function render(me, failed, dining, next) {
  const path = window.location.pathname
  const navigation = visibleLinks(me)
  if (dining && !me && !failed) navigation.push(LINKS[2])
  if (dining) navigation.push({ href: '/home.html#visit-info', label: ['Trước khi đến', 'Before your visit'] })
  const links = navigation
    .map((link, i) => {
      const active = isActive(link.href, path) ? ' is-active' : ''
      return `<a class="app-nav-link${active}" style="--n:${i}" href="${link.href}" ${active ? 'aria-current="page"' : ''}>${copy(...link.label)}</a>`
    })
    .join('')

  const cartInHeader = dining && path === '/menu.html'
  const cartBit = me && hasAnyRole(me, CART_ROLES)
    ? `<a class="app-nav-cart${cartInHeader ? ' app-nav-cart-header' : ''}" id="app-nav-cart" href="/cart.html"></a>`
    : ''

  const logoutBtn = '<button type="button" class="app-nav-logout" id="app-nav-logout" data-en="Sign out">Đăng xuất</button>'
  let authBit
  if (me) {
    authBit = `<span class="app-nav-user">${escapeHtml(me.fullName)} · ${me.roles.map(statusCopy).join(', ')}</span>
       ${cartInHeader ? '' : cartBit}
       ${logoutBtn}`
  } else if (failed) {
    authBit = `<span class="app-nav-user" data-en="Connection lost">Mất kết nối</span>${logoutBtn}`
  } else {
    const login = path === '/login.html'
    const register = path === '/register.html'
    authBit = `<a class="app-nav-link${login ? ' is-active' : ''}" href="/login.html${next}" ${login ? 'aria-current="page"' : ''} data-en="Sign in">Đăng nhập</a>
       <a class="app-nav-link${register ? ' is-active' : ''}" href="/register.html${next}" ${register ? 'aria-current="page"' : ''} data-en="Register">Đăng ký</a>`
  }
  const groups = `<div class="app-nav-links">${links}</div>
    <div class="app-nav-auth">${authBit}</div>`

  return `
    <div class="app-nav-inner">
      <a class="app-nav-brand" href="/home.html">RMS</a>
      <div class="app-nav-language" role="group" aria-label="Ngôn ngữ" data-en-label="Language">
        <button type="button" lang="vi" data-language="vi">VI</button>
        <button type="button" lang="en" data-language="en">EN</button>
      </div>
      ${cartInHeader ? cartBit : ''}
      <button type="button" class="app-nav-toggle" aria-expanded="false" aria-controls="app-nav-panel" aria-label="Mở menu điều hướng">
        <span class="app-nav-toggle-box" aria-hidden="true"><span></span><span></span></span>
      </button>
      <div class="app-nav-panel" id="app-nav-panel">
        ${dining ? `<div class="app-nav-scroll"><div class="app-nav-groups">${groups}</div></div>` : groups}
      </div>
    </div>
  `
}

export async function mountAppNav() {
  restoreDiningTransition()
  let el = document.querySelector('#app-nav')
  if (!el) {
    el = document.createElement('nav')
    el.id = 'app-nav'
    el.className = 'app-nav'
    document.body.prepend(el)
  } else {
    el.classList.add('app-nav')
  }

  const diningPage = document.body.classList.contains('dining-page')
  let guestMusic
  let me = null
  let failed = false
  try {
    if (diningPage) guestMusic = prepareBackgroundMusic('guest', { startImmediately: !accessToken() })
    me = await fetchMe()
  } catch {
    failed = true
  }
  const operations = me && hasAnyRole(me, ['STAFF', 'KITCHEN', 'ADMIN']) && !hasAnyRole(me, ['CUSTOMER'])
  const dining = diningPage && !operations
  const next = authQuery()
  el.classList.toggle('app-nav-dining', dining)
  el.innerHTML = render(me, failed, dining, next)
  if (dining) mountDiningFooter(me, next)
  if (!operations) initDiningTransitions()
  if (failed) {
    showPageError(SERVER_UNREACHABLE)
  }

  const logoutBtn = el.querySelector('#app-nav-logout')
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearCart()
      void logoutAndRedirect('/login.html')
    })
  }

  const cartLink = el.querySelector('#app-nav-cart')
  if (cartLink) {
    const updateCart = (n) => {
      const count = n ? ` (${n})` : ''
      setCopy(cartLink, `Giỏ${count}`, `Cart${count}`)
    }
    updateCart(cartCount())
    onCartChange((items) => {
      const n = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
      updateCart(n)
    })
  }

  document.querySelectorAll('.admin-nav').forEach((node) => {
    node.hidden = true
  })

  const toggle = el.querySelector('.app-nav-toggle')
  const cashier = location.pathname === '/staff/orders.html' && me && hasAnyRole(me, ['STAFF', 'ADMIN'])
  if (dining) mountBackgroundMusic(toggle, 'guest', guestMusic)
  else if (cashier) mountBackgroundMusic(toggle, 'cashier')
  if (guestMusic && !dining) {
    guestMusic.audio.removeAttribute('src')
    guestMusic.audio.load()
  }
  const panel = el.querySelector('#app-nav-panel')
  const updateToggleLabel = () => {
    const label = el.classList.contains('is-open')
      ? translated('Đóng menu điều hướng', 'Close navigation')
      : translated('Mở menu điều hướng', 'Open navigation')
    toggle.setAttribute('aria-label', label)
  }
  const languageButtons = el.querySelectorAll('[data-language]')
  const updateLanguageControls = () => {
    languageButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.language === getLanguage()))
    })
    updateToggleLabel()
  }
  languageButtons.forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      if (document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')) event.preventDefault()
    })
    button.addEventListener('click', () => { void changeLanguage(button.dataset.language) })
  })
  onLanguageChange(updateLanguageControls)
  updateLanguageControls()

  const setPanelAccess = (open) => {
    panel.inert = dining && !open
  }
  setPanelAccess(false)
  const setOpen = (open) => {
    el.classList.toggle('is-open', open)
    toggle.setAttribute('aria-expanded', String(open))
    updateToggleLabel()
    document.documentElement.classList.toggle('nav-locked', open)
    setPanelAccess(open)
    document.querySelectorAll('main, .to-top, .dining-footer').forEach((node) => { node.inert = open })
    if (open && !dining) {
      const first = panel.querySelector('a, button')
      if (first) first.focus()
    }
  }
  toggle.addEventListener('click', () => setOpen(!el.classList.contains('is-open')))
  addEventListener('pageshow', (event) => {
    if (event.persisted && el.classList.contains('is-open')) {
      setOpen(false)
      toggle.focus()
    }
  })
  panel.addEventListener('click', (e) => {
    const link = e.target.closest('a')
    if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    if (!dining) {
      setOpen(false)
    } else if (link.pathname === location.pathname) {
      setOpen(false)
      if (link.hash) return
      e.preventDefault()
      if (location.hash) history.replaceState(history.state, '', link.href)
      scrollTo({ top: 0 })
      toggle.focus()
    }
  })
  addEventListener('keydown', (e) => {
    if (!el.classList.contains('is-open')) return
    if (e.key === 'Escape') {
      setOpen(false)
      toggle.focus()
    }
    if (e.key === 'Tab') {
      const controls = [...el.querySelectorAll('a[href], button')].filter((node) => (
        !node.closest('[inert]') && node.getClientRects().length && getComputedStyle(node).visibility === 'visible'
      ))
      const first = controls[0]
      const last = controls.at(-1)
      if ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first)?.focus()
      }
    }
  })
  addEventListener('resize', () => {
    if (!dining && innerWidth >= 768 && el.classList.contains('is-open')) setOpen(false)
  })
  document.addEventListener('click', (e) => {
    if (el.classList.contains('is-open') && !el.contains(e.target)) {
      setOpen(false)
      toggle.focus()
    }
  })
  const toneSections = dining ? [...document.querySelectorAll('[data-nav-tone]')] : []
  const onScroll = () => {
    el.classList.toggle('is-scrolled', scrollY > 8)
    const headerMiddle = el.offsetHeight / 2
    el.classList.toggle('light-ink', toneSections.some((section) => {
      const { top, bottom } = section.getBoundingClientRect()
      return top <= headerMiddle && bottom > headerMiddle
    }))
  }
  addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  return me
}
