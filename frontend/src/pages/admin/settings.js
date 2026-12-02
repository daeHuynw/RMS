import { apiFeedback } from '../../feedback.js'
import { setCopy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireAdmin } from './requireAdmin.js'
import { mountAppNav } from '../../nav.js'
import { formatDateTime } from '../../utils.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const form = document.querySelector('#settings-form')
const updatedAt = document.querySelector('#updatedAt')

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

async function load() {
  const s = await api('/admin/settings')
  form.taxRate.value = s.taxRate
  form.reservationDurationMinutes.value = s.reservationDurationMinutes
  setCopy(updatedAt, s.updatedAt ? `Cập nhật lần cuối: ${formatDateTime(s.updatedAt, 'vi-VN')}` : '',
    s.updatedAt ? `Last updated: ${formatDateTime(s.updatedAt, 'en-US')}` : '')
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  try {
    await api('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        taxRate: Number(form.taxRate.value),
        reservationDurationMinutes: Number(form.reservationDurationMinutes.value),
      }),
    })
    flash(["Đã lưu cài đặt", "Settings saved"], false)
    await load()
  } catch (err) {
    flash(apiFeedback(err, ["Lưu thất bại", "Could not save your changes"]), true)
  }
})

await requireAdmin()
await load()
