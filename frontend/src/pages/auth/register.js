import { apiFeedback } from '../../feedback.js'
import { setCopy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { mountAppNav } from '../../nav.js'
import { RESERVATION_LOGIN_PATH } from '../reservations/reservation-entry.js'

await mountAppNav()

const form = document.querySelector('#register-form')
const submit = form.querySelector('button[type="submit"]')
const error = document.querySelector('#error')
const booking = new URLSearchParams(location.search).get('next') === 'reservations'
const loginPath = booking ? RESERVATION_LOGIN_PATH : '/login.html'
document.querySelector('#register-login-link').href = loginPath

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (submit.disabled) return
  submit.disabled = true
  setCopy(submit, 'Đang tạo tài khoản…', 'Creating account…')
  error.hidden = true
  try {
    await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: form.fullName.value.trim(),
        email: form.email.value.trim(),
        phone: form.phone.value.trim() || null,
        password: form.password.value,
      }),
    })
    window.location.href = loginPath
  } catch (err) {
    showCopy(error, apiFeedback(err, ["Đăng ký thất bại", "Could not register"]))
    error.hidden = false
  } finally {
    submit.disabled = false
    setCopy(submit, 'Tạo tài khoản', 'Create account')
  }
})
