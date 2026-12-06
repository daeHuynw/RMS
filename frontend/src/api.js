const ACCESS = 'accessToken'
const REFRESH = 'refreshToken'

export function saveTokens(accessToken, refreshToken) {
  localStorage.setItem(ACCESS, accessToken)
  localStorage.setItem(REFRESH, refreshToken)
}

export function accessToken() {
  return localStorage.getItem(ACCESS)
}

export function refreshToken() {
  return localStorage.getItem(REFRESH)
}

export function clearTokens() {
  localStorage.removeItem(ACCESS)
  localStorage.removeItem(REFRESH)
}

let refreshInFlight = null

async function refreshAccessToken() {
  if (refreshInFlight) {
    return refreshInFlight
  }

  const current = refreshToken()
  if (!current) {
    return false
  }

  refreshInFlight = (async () => {
    const response = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: current }),
    })
    const data = await response.json().catch(() => null)
    // Another tab may have refreshed the token or signed out while we were waiting.
    if (refreshToken() !== current) return Boolean(accessToken())
    if (response.status === 401 || response.status === 403) {
      clearTokens()
      return false
    }
    if (!response.ok) {
      throw Object.assign(new Error(errorMessage(data)), { status: response.status, code: data?.code })
    }
    if (!data?.accessToken || !data.refreshToken) {
      throw Object.assign(new Error('Invalid refresh response'), { status: 502 })
    }
    saveTokens(data.accessToken, data.refreshToken)
    return true
  })()

  try {
    return await refreshInFlight
  } finally {
    refreshInFlight = null
  }
}

export async function api(path, { anonymous = false, ...options } = {}) {
  const send = async () => {
    const headers = new Headers(options.headers)
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
    const token = anonymous ? null : accessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    return fetch(`/api/v1${path}`, { ...options, headers })
  }

  let response = await send()

  const canRetry =
    !anonymous && response.status === 401
    && path !== '/auth/login'
    && path !== '/auth/register'
    && path !== '/auth/refresh'

  if (canRetry) {
    const refreshed = await refreshAccessToken()
    if (refreshed) {
      response = await send()
    }
  }

  if (response.status === 204) {
    return null
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(errorMessage(data))
    error.status = response.status
    error.code = data?.code
    error.path = data?.path
    error.errors = data?.errors || null
    // 429: server cho biết số giây phải chờ (header Retry-After)
    const retryAfter = Number(response.headers.get('Retry-After'))
    error.retryAfterSeconds = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null
    throw error
  }
  return data
}

// ApiError.errors (lỗi từng ô) được nối vào câu báo lỗi, để mọi trang đang hiện err.message
// đều thấy ô nào sai mà không phải sửa từng trang. Trang nào cần tô từng ô thì đọc err.errors.
function errorMessage(data) {
  const base = data?.message || 'Request failed'
  if (!Array.isArray(data?.errors) || !data.errors.length) {
    return base
  }
  return `${base}: ${data.errors.map((e) => `${e.field} ${e.message}`).join('; ')}`
}

/** Download binary (PDF…) with same auth/refresh as api(). */
export async function apiBlob(path, options = {}) {
  const send = async () => {
    const headers = new Headers(options.headers)
    const token = accessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    return fetch(`/api/v1${path}`, { ...options, headers })
  }

  let response = await send()
  if (response.status === 401) {
    const refreshed = await refreshAccessToken()
    if (refreshed) {
      response = await send()
    }
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    const error = new Error(data?.message || 'Request failed')
    error.status = response.status
    error.code = data?.code
    error.path = data?.path
    throw error
  }
  return response.blob()
}
