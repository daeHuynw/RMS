import { apiFeedback } from './feedback.js'
import { setCopy, showCopy } from './localize.js'
import { api, saveTokens, clearTokens, accessToken } from './api.js'
import { fetchMe, hasAnyRole, homePathFor } from './auth.js'
import { mountAppNav } from './nav.js'
import { authQuery, currentAuthDestination } from './auth-return.js'

const form = document.querySelector('#login-form')
const error = document.querySelector('#error')
const submit = form.querySelector('button[type="submit"]')
const returnTo = currentAuthDestination()
document.querySelector('#login-register-link').href = `/register.html${authQuery()}`

function destination(user) {
  if (returnTo && hasAnyRole(user, ['CUSTOMER', 'ADMIN'])) {
    return returnTo
  }
  return homePathFor(user)
}
// Nếu đã đăng nhập, chuyển hướng đến trang đích (hoặc trang chủ nếu không có trang đích).
const me = await mountAppNav()
if (accessToken() && me) {
  window.location.href = destination(me)
}

// Phân biệt lỗi đăng nhập: chỉ 401 mới là sai email/mật khẩu (backend cố ý trả cùng
// 401 cho tài khoản bị khoá để không lộ email nào tồn tại).
function loginErrorMessage(err) {
  if (err.status == null) {
    return ["Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.", "Could not reach the server. Check your connection and try again."]
  }
  if (err.status === 401) {
    return ["Sai email hoặc mật khẩu (hoặc tài khoản đã bị khoá).", "The email or password is incorrect, or the account is locked."]
  }
  if (err.status === 429) {
    const minutes = Math.max(1, Math.ceil((err.retryAfterSeconds || 900) / 60))
    return [`Đăng nhập sai quá nhiều lần. Thử lại sau ${minutes} phút.`,
      `Too many sign-in attempts. Try again in ${minutes} min.`]
  }
  if (err.status === 400) {
    return ["Email hoặc mật khẩu không đúng định dạng.", "The email or password format is invalid."]
  }
  if (err.status >= 500) {
    return ["Máy chủ đang lỗi. Thử lại sau ít phút.", "The server encountered an error. Try again shortly."]
  }
  return apiFeedback(err, ["Đăng nhập thất bại.", "Could not sign in."])
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (submit.disabled) return
  submit.disabled = true
  setCopy(submit, 'Đang đăng nhập…', 'Signing in…')
  error.hidden = true
  try {
    const login = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: form.email.value.trim(),
        password: form.password.value,
      }),
    })
    saveTokens(login.accessToken, login.refreshToken)
    const user = await fetchMe()
    window.location.href = destination(user)
  } catch (err) {
    clearTokens()
    showCopy(error, loginErrorMessage(err))
    error.hidden = false
  } finally {
    submit.disabled = false
    setCopy(submit, 'Đăng nhập', 'Sign in')
  }
})
