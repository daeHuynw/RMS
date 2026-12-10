import { mountAppNav } from '../nav.js'
import { hasAnyRole } from '../auth.js'
import { onLanguageChange } from '../i18n.js'
import { translated } from '../localize.js'
import { statusText } from '../status.js'
import { escapeHtml } from '../utils.js'
import { reveal } from '../effects.js'
import { initHomeMotion } from './home-motion.js'
import { initHomeContact } from './home-contact.js'
import { initHomeDiningArt } from './home-dining-art.js'

const titleEl = document.querySelector('#home-title')
const subEl = document.querySelector('#home-sub')
const gridEl = document.querySelector('#home-grid')
const ctaEl = document.querySelector('#home-cta')

const CARDS = [
  ['/menu.html', 'Thực đơn', 'Menu', null],
  ['/reservations.html', 'Đặt bàn', 'Reservation', ['CUSTOMER', 'ADMIN']],
  ['/my-orders.html', 'Đơn của tôi', 'My orders', ['CUSTOMER', 'ADMIN']],
  ['/staff/tables.html', 'Sơ đồ bàn', 'Floor plan', ['STAFF', 'ADMIN']],
  ['/staff/orders.html', 'Đơn và thanh toán', 'Orders and payments', ['STAFF', 'ADMIN']],
  ['/staff/reservations.html', 'Lịch đặt bàn', 'Reservations', ['STAFF', 'ADMIN']],
  ['/kitchen/', 'Màn hình bếp', 'Kitchen display', ['KITCHEN', 'STAFF', 'ADMIN']],
  ['/admin/dashboard.html', 'Quản trị', 'Administration', ['ADMIN']],
  ['/profile.html', 'Hồ sơ', 'Profile', ['CUSTOMER', 'STAFF', 'KITCHEN', 'ADMIN']],
  ['/login.html', 'Đăng nhập', 'Sign in', 'guest-only'],
  ['/register.html', 'Đăng ký', 'Register', 'guest-only'],
].map(([href, vi, en, roles]) => ({ href, labels: [vi, en], roles }))

function visibleCards(me) {
  return CARDS.filter((card) => {
    if (card.roles === 'guest-only') return me == null
    if (card.roles == null) return true
    return me != null && hasAnyRole(me, card.roles)
  })
}

const ghostBtn = (href, label) =>
  `<a class="btn-ghost" href="${href}">${escapeHtml(label)}</a>`

const account = mountAppNav()
const scheduleMotionUpdate = initHomeMotion()
initHomeDiningArt()
const email = import.meta.env.VITE_RMS_RESTAURANT_EMAIL?.trim()
initHomeContact(email)


const me = await account
const isOps = me != null && hasAnyRole(me, ['STAFF', 'KITCHEN', 'ADMIN']) && !hasAnyRole(me, ['CUSTOMER'])

document.body.classList.toggle('home-ops-page', isOps)
document.querySelector('.home').classList.toggle('home-ops', isOps)
document.querySelectorAll('[data-guest-home]').forEach((section) => { section.hidden = isOps })
document.querySelector('[data-ops-home]').hidden = !isOps
scheduleMotionUpdate()
if (isOps) {
  document.querySelector('.home-hero').removeAttribute('data-nav-tone')
  titleEl.removeAttribute('data-split')
  titleEl.removeAttribute('aria-label')
  subEl.classList.remove('rise')
} else {
  const photoUrl = import.meta.env.VITE_RMS_HERO_IMAGE_URL?.trim()
  if (photoUrl) {
    const hero = document.querySelector('.home-hero')
    const photo = new Image()
    photo.alt = ''
    photo.className = 'home-hero-photo'
    photo.hidden = true
    photo.fetchPriority = 'high'
    photo.addEventListener('load', () => {
      photo.hidden = false
      hero.classList.add('has-photo')
    })
    photo.src = photoUrl
    hero.prepend(photo)
  }
  const address = import.meta.env.VITE_RMS_RESTAURANT_ADDRESS?.trim()
  const hours = import.meta.env.VITE_RMS_RESTAURANT_HOURS?.trim()
  document.querySelector('#restaurant-contact').hidden = !(address || hours || email)
  if (address || hours || email) {
    for (const [id, value] of [['restaurant-address', address], ['restaurant-hours', hours], ['restaurant-email', email]]) {
      if (!value) continue
      const element = document.getElementById(id)
      element.textContent = value
      element.hidden = false
      if (element instanceof HTMLAnchorElement) element.href = `mailto:${email}`
    }
  }
}

function renderHome() {
  if (isOps) {
    titleEl.textContent = translated(`Xin chào, ${me.fullName}`, `Welcome, ${me.fullName}`)
    subEl.removeAttribute('data-en')
    subEl.textContent = me.roles.map(statusText).join(' · ')
    const workspace = hasAnyRole(me, ['STAFF', 'ADMIN']) ? '/staff/tables.html' : '/kitchen/'
    ctaEl.innerHTML = ghostBtn(workspace, translated('Vào ca làm', 'Open workspace'))
      + ghostBtn('/menu.html', translated('Thực đơn', 'Menu'))
    gridEl.innerHTML = visibleCards(me)
      .map((card) => `
        <a class="home-card" href="${card.href}">
          <strong>${escapeHtml(translated(...card.labels))}</strong>
        </a>
      `)
      .join('')
  }
  reveal()
}

renderHome()
onLanguageChange(renderHome)
