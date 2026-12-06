import { RESERVATION_RESUME_PATH } from './pages/reservations/reservation-entry.js'

const destinations = new Map([
  ['reservations', RESERVATION_RESUME_PATH],
  ['menu', '/menu.html'],
  ['cart', '/cart.html'],
  ['orders', '/my-orders.html'],
])

export function currentAuthDestination() {
  return destinations.get(new URLSearchParams(location.search).get('next'))
}

export function authQuery() {
  if (['/register.html', '/login.html'].includes(location.pathname)) {
    const next = new URLSearchParams(location.search).get('next')
    return destinations.has(next) ? `?next=${next}` : ''
  }
  for (const [next, path] of destinations) {
    if (path === location.pathname) return `?next=${next}`
  }
  return ''
}
