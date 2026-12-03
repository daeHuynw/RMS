import { mountAppNav } from '../nav.js'
import { hasAnyRole } from '../auth.js'
import { onLanguageChange } from '../i18n.js'
import { setCopy, showCopy, translated } from '../localize.js'
import { statusText } from '../status.js'
import { escapeHtml } from '../utils.js'
import { reveal } from '../effects.js'
import { navigateWithDiningTransition } from '../dining-transition.js'
import { changeHomeLanguage, initHomeMotion } from './home-motion.js'
import { HOME_RESERVATION_PATH, saveReservationDraft } from './reservations/reservation-entry.js'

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

const ghostBtn = (href, label) =>
  `<a class="btn-ghost" href="${href}">${escapeHtml(label)}</a>`

const scheduleMotionUpdate = initHomeMotion()
const contactForm = document.querySelector('#home-contact-form')
const contactError = document.querySelector('#home-contact-error')
const notes = contactForm.elements.specialRequest
const buttonLetters = contactForm.querySelector('.home-contact-button-letters')

function renderButtonLetters() {
  const label = translated('Tìm bàn', 'Find a Table')
  const characters = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter(document.documentElement.lang).segment(label), ({ segment }) => segment)
    : Array.from(label)
  buttonLetters.replaceChildren(...characters.map((character, index) => {
    const span = document.createElement('span')
    span.style.setProperty('--letter-delay', `${index * 45}ms`)
    span.textContent = character
    return span
  }))
}
renderButtonLetters()
onLanguageChange(renderButtonLetters)

if (!CSS.supports('field-sizing', 'content')) {
  const resizeNotes = () => {
    notes.style.height = 'auto'
    notes.style.height = `${notes.scrollHeight + 2}px`
  }
  notes.addEventListener('input', resizeNotes)
  addEventListener('resize', resizeNotes)
}

document.addEventListener('pointerdown', (event) => {
  if (event.target.closest('[data-language]') && contactForm.contains(document.activeElement)) {
    event.preventDefault()
  }
})

contactForm.addEventListener('input', () => { contactError.hidden = true })
contactForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const fields = contactForm.elements
  const start = `${fields.date.value}T${fields.startTime.value}`
  const end = `${fields.date.value}T${fields.endTime.value}`
  if (new Date(end) <= new Date(start)) {
    showCopy(contactError, ['Bạn vui lòng chọn giờ kết thúc sau giờ bắt đầu.', 'Please select an end time after the start time.'])
    contactError.hidden = false
    fields.endTime.focus()
    return
  }
  try {
    saveReservationDraft({
      start,
      end,
      guestCount: fields.guestCount.value,
      specialRequest: fields.specialRequest.value,
    })
  } catch {
    showCopy(contactError, [
      'Tab này không lưu được thông tin. Vui lòng mở mục Đặt bàn để tìm bàn.',
      'This tab could not save your details. Open Reservation to find a table.',
    ])
    contactError.hidden = false
    return
  }
  if (!navigateWithDiningTransition(HOME_RESERVATION_PATH)) location.assign(HOME_RESERVATION_PATH)
})

const me = await mountAppNav({ changeLanguage: changeHomeLanguage })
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
}

const account = document.querySelector('#home-account')
if (me && !isOps) {
  account.href = '/profile.html'
  setCopy(account, 'Hồ sơ', 'Profile')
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
