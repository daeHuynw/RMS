const draftKey = 'rms-home-reservation'

export const HOME_RESERVATION_PATH = '/reservations.html?from=home'
export const RESERVATION_LOGIN_PATH = '/login.html?next=reservations'
export const RESERVATION_RESUME_PATH = '/reservations.html?from=signin'

export function isReservationHandoff() {
  return ['home', 'signin'].includes(new URLSearchParams(location.search).get('from'))
}

// RMS serves bookings in Vietnam time. The reservation API accepts UTC instants.
const vietnamOffset = 7 * 60 * 60 * 1000
export const restaurantInstant = (value) => new Date(`${value}+07:00`)
export const restaurantLocal = (date) => new Date(date.getTime() + vietnamOffset).toISOString().slice(0, 16)

export function saveReservationDraft(draft) {
  sessionStorage.setItem(draftKey, JSON.stringify(draft))
}

export function takeReservationDraft() {
  try {
    const draft = sessionStorage.getItem(draftKey)
    sessionStorage.removeItem(draftKey)
    return JSON.parse(draft)
  } catch {
    return null
  }
}
