import { apiFeedback } from '../../feedback.js'
import { statusNames } from '../../status.js'
import { setCopy, showCopy } from '../../localize.js'
import { api, clearTokens } from '../../api.js'
import { requireRoles } from '../../auth.js'
import { mountAppNav } from '../../nav.js'

await mountAppNav()
const me = await requireRoles(['CUSTOMER', 'STAFF', 'KITCHEN', 'ADMIN'])

const error = document.querySelector('#error')
const ok = document.querySelector('#ok')
const profileForm = document.querySelector('#profile-form')
const passwordForm = document.querySelector('#password-form')

function flash(message, isError) {
  error.hidden = !isError
  ok.hidden = isError
  showCopy(isError ? error : ok, message)
}

profileForm.fullName.value = me.fullName
profileForm.email.value = me.email
profileForm.phone.value = me.phone || ''
setCopy(document.querySelector('#roles'), ...[0, 1].map((index) => me.roles.map((role) => statusNames(role)[index]).join(', ')))

profileForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  try {
    await api('/auth/me', {
      method: 'PUT',
      body: JSON.stringify({
        fullName: profileForm.fullName.value.trim(),
        phone: profileForm.phone.value.trim() || null,
      }),
    })
    flash(["Đã lưu hồ sơ", "Profile saved"], false)
  } catch (err) {
    flash(apiFeedback(err, ["Lưu thất bại", "Could not save your changes"]), true)
  }
})

passwordForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  try {
    await api('/auth/me/password', {
      method: 'PUT',
      body: JSON.stringify({
        currentPassword: passwordForm.currentPassword.value,
        newPassword: passwordForm.newPassword.value,
      }),
    })
    passwordForm.reset()
    // Backend đã thu hồi mọi phiên (kể cả phiên này): xoá token cũ và về trang đăng nhập.
    flash(["Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới…", "Password updated. Sign in with your new password…"], false)
    clearTokens()
    setTimeout(() => {
      window.location.href = '/login.html'
    }, 1500)
  } catch (err) {
    flash(apiFeedback(err, ["Đổi mật khẩu thất bại", "Could not change the password"]), true)
  }
})
