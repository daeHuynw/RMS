const draftKey = 'rms-home-reservation'

export const HOME_RESERVATION_PATH = '/reservations.html?from=home'

export function isHomeReservation() {
  return new URLSearchParams(location.search).get('from') === 'home'
}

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
