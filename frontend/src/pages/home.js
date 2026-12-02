import { mountAppNav } from '../nav.js'
import { hasAnyRole } from '../auth.js'
import { onLanguageChange } from '../i18n.js'
import { translated } from '../localize.js'
import { statusText } from '../status.js'
import { escapeHtml } from '../utils.js'
import { splitText, reveal } from '../effects.js'

const titleEl = document.querySelector('#home-title')
const subEl = document.querySelector('#home-sub')
const gridEl = document.querySelector('#home-grid')
const ctaEl = document.querySelector('#home-cta')

const CARDS = [
  ['/menu.html', 'Thực đơn', 'Menu', null],
  ['/reservations.html', 'Đặt bàn', 'Reserve a table', ['CUSTOMER', 'ADMIN']],
  ['/my-orders.html', 'Đơn của tôi', 'My orders', ['CUSTOMER', 'ADMIN']],
  ['/staff/tables.html', 'Sơ đồ bàn', 'Floor plan', ['STAFF', 'ADMIN']],
  ['/staff/orders.html', 'Đơn và thanh toán', 'Orders and payments', ['STAFF', 'ADMIN']],
  ['/staff/reservations.html', 'Lịch đặt bàn', 'Reservations', ['STAFF', 'ADMIN']],
  ['/kitchen/', 'Màn hình bếp', 'Kitchen display', ['KITCHEN', 'STAFF', 'ADMIN']],
  ['/admin/dashboard.html', 'Quản trị', 'Administration', ['ADMIN']],
  ['/profile.html', 'Hồ sơ', 'Profile', ['CUSTOMER', 'STAFF', 'KITCHEN', 'ADMIN']],
  ['/', 'Đăng nhập', 'Sign in', 'guest-only'],
  ['/register.html', 'Đăng ký', 'Register', 'guest-only'],
].map(([href, vi, en, roles]) => ({ href, labels: [vi, en], roles }))

function visibleCards(me) {
  return CARDS.filter((card) => {
    if (card.roles === 'guest-only') return me == null
    if (card.roles == null) return true
    return me != null && hasAnyRole(me, card.roles)
  })
}

const swapBtn = (href, label) =>
  `<a class="btn-swap" href="${href}" data-text="${escapeHtml(label)}"><span>${escapeHtml(label)}</span></a>`
const ghostBtn = (href, label) =>
  `<a class="btn-ghost" href="${href}">${escapeHtml(label)}</a>`

const me = await mountAppNav()
const isOps = me != null && hasAnyRole(me, ['STAFF', 'KITCHEN', 'ADMIN']) && !hasAnyRole(me, ['CUSTOMER'])

document.body.classList.toggle('home-ops-page', isOps)
document.querySelector('.home').classList.toggle('home-ops', isOps)

function renderHome() {
  titleEl.textContent = isOps ? translated(`Xin chào, ${me.fullName}`, `Welcome, ${me.fullName}`) : 'RMS'
  subEl.textContent = isOps
    ? me.roles.map(statusText).join(' · ')
    : translated('Xem thực đơn, chọn bàn và gọi món khi đến nhà hàng.', 'Explore the menu, reserve a table and order when you arrive.')

  if (isOps) {
    const workspace = hasAnyRole(me, ['STAFF', 'ADMIN']) ? '/staff/tables.html' : '/kitchen/'
    ctaEl.innerHTML = ghostBtn(workspace, translated('Vào ca làm', 'Open workspace'))
      + ghostBtn('/menu.html', translated('Thực đơn', 'Menu'))
  } else {
    const booking = '/reservations.html'
    ctaEl.innerHTML = swapBtn(booking, translated('Đặt bàn', 'Reserve a table'))
      + ghostBtn('/menu.html', translated('Xem thực đơn', 'Explore the menu'))
  }

  gridEl.innerHTML = visibleCards(me)
    .map((card, i) => `
      <a class="home-card${isOps ? '' : ' rise'}" style="--d:${i % 6}" href="${card.href}">
        <strong>${escapeHtml(translated(...card.labels))}</strong>
      </a>
    `)
    .join('')
  if (!isOps) splitText(titleEl)
  reveal()
}

renderHome()
onLanguageChange(renderHome)
