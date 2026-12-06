import { navigateWithDiningTransition } from '../dining-transition.js'
import { onLanguageChange } from '../i18n.js'
import { setCopy, showCopy, translated } from '../localize.js'
import { HOME_RESERVATION_PATH, restaurantInstant, restaurantLocal, saveReservationDraft } from './reservations/reservation-entry.js'

export function initHomeContact(email) {
  const form = document.querySelector('#home-contact-form')
  const error = document.querySelector('#home-contact-error')
  const status = document.querySelector('#home-contact-status')
  const reservation = document.querySelector('#contact-reservation')
  const enquiry = document.querySelector('#contact-enquiry')
  const fields = form.elements
  const label = form.querySelector('.home-contact-button-label')
  const letters = form.querySelector('.home-contact-button-letters')
  const mailto = email ? `mailto:${encodeURIComponent(email).replace('%40', '@')}` : ''

  const show = (element, message) => {
    showCopy(element, message)
    element.hidden = false
  }
  fields.date.min = restaurantLocal(new Date()).slice(0, 10)
  fields.startTime.addEventListener('change', () => {
    if (!fields.startTime.value || fields.endTime.value) return
    const [hours, minutes] = fields.startTime.value.split(':').map(Number)
    const suggested = Math.min(hours * 60 + minutes + 120, 1439)
    fields.endTime.value = `${String(Math.floor(suggested / 60)).padStart(2, '0')}:${String(suggested % 60).padStart(2, '0')}`
  })

  function renderButtonLetters() {
    const text = label.textContent
    const characters = typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter(document.documentElement.lang).segment(text), ({ segment }) => segment)
      : Array.from(text)
    letters.replaceChildren(...characters.map((character, index) => {
      const span = document.createElement('span')
      span.style.setProperty('--letter-delay', `${index * 45}ms`)
      span.textContent = character
      return span
    }))
  }

  function selectTopic() {
    const isEnquiry = Boolean(mailto) && fields.topic.value === 'enquiry'
    reservation.hidden = reservation.disabled = isEnquiry
    enquiry.hidden = enquiry.disabled = !isEnquiry
    error.hidden = status.hidden = true
    setCopy(label, ...(isEnquiry ? ['Soạn email', 'Compose email'] : ['Tìm bàn trống', 'Check availability']))
    renderButtonLetters()
  }

  if (mailto) {
    document.querySelector('#contact-topic-label').hidden = false
    const recipient = document.querySelector('#contact-recipient')
    recipient.textContent = email
    recipient.href = mailto
    document.querySelector('#contact-copy-email').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(email)
        show(status, ['Đã sao chép địa chỉ email.', 'Email address copied.'])
      } catch {
        show(status, ['Hãy chọn địa chỉ bên trên để sao chép.', 'Select the address above to copy it.'])
      }
    })
  }
  fields.topic.addEventListener('change', selectTopic)
  addEventListener('pageshow', selectTopic)
  selectTopic()
  onLanguageChange(() => queueMicrotask(renderButtonLetters))

  if (!CSS.supports('field-sizing', 'content')) {
    for (const notes of [fields.specialRequest, fields.message]) {
      const resize = () => {
        if (!notes.getClientRects().length) return
        notes.style.height = 'auto'
        notes.style.height = `${notes.scrollHeight + 2}px`
      }
      notes.addEventListener('input', resize)
      fields.topic.addEventListener('change', resize)
      addEventListener('resize', resize)
    }
  }

  form.addEventListener('input', () => { error.hidden = status.hidden = true })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    if (!enquiry.disabled) {
      const name = fields.guestName.value.trim()
      const message = fields.message.value.trim()
      if (!name || !message) {
        show(error, ['Vui lòng điền họ tên và lời nhắn.', 'Enter your name and message.'])
        const invalid = name ? fields.message : fields.guestName
        invalid.focus()
        return
      }
      const subject = translated('Liên hệ RMS', 'RMS enquiry')
      const body = [name, fields.guestEmail.value, fields.guestPhone.value.trim(), '', message].join('\r\n')
      location.href = `${mailto}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
      show(status, [
        'Hãy gửi bản nháp trong ứng dụng email của bạn.',
        'Send the draft from your email app.',
      ])
      return
    }

    const start = `${fields.date.value}T${fields.startTime.value}`
    const end = `${fields.date.value}T${fields.endTime.value}`
    if (restaurantInstant(start) <= new Date()) {
      show(error, ['Chọn giờ đến trong tương lai theo giờ nhà hàng.', 'Choose a future arrival in the restaurant’s time zone.'])
      fields.startTime.focus()
      return
    }
    if (restaurantInstant(end) <= restaurantInstant(start)) {
      show(error, ['Vui lòng chọn giờ kết thúc sau giờ bắt đầu.', 'Choose an end time after the start time.'])
      fields.endTime.focus()
      return
    }
    try {
      saveReservationDraft({ start, end, guestCount: fields.guestCount.value, specialRequest: fields.specialRequest.value })
    } catch {
      show(error, [
        'Tab này không lưu được thông tin. Vui lòng mở mục Đặt bàn để tìm bàn.',
        'This tab could not save your details. Open Reservation to find a table.',
      ])
      return
    }
    if (!navigateWithDiningTransition(HOME_RESERVATION_PATH)) location.assign(HOME_RESERVATION_PATH)
  })
}
