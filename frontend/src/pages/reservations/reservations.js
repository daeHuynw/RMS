import { apiFeedback } from '../../feedback.js'
import { statusCopy } from '../../status.js'
import { copy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { hasAnyRole } from '../../auth.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, dateTimeCopy } from '../../utils.js'
import {
  isReservationHandoff, restaurantInstant, restaurantLocal,
  RESERVATION_LOGIN_PATH, saveReservationDraft, takeReservationDraft,
} from './reservation-entry.js'
import '../../effects.js'

const me = await mountAppNav()
const canReserve = hasAnyRole(me, ['CUSTOMER', 'ADMIN'])

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const searchForm = document.querySelector('#search-form')
const searchButton = searchForm.querySelector('button[type="submit"]')
const availabilityEl = document.querySelector('#availability')
const searchStatus = document.querySelector('#availability-status')
const mineList = document.querySelector('#mine-list')
const loadingEl = document.querySelector('#loading')
const areaNames = new Map([['Tầng 1', 'First floor'], ['Sân vườn', 'Garden']])

let activeSearch
let lookup
let booking = false
document.querySelector('#my-reservations').hidden = !canReserve

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

function clearAvailability() {
  lookup?.abort()
  activeSearch = undefined
  availabilityEl.hidden = true
  availabilityEl.replaceChildren()
}

function readDraft(tableId) {
  const { start, end, guestCount, specialRequest } = searchForm.elements
  return { start: start.value, end: end.value, guestCount: guestCount.value, specialRequest: specialRequest.value, tableId }
}

async function loadMine() {
  const rows = await api('/reservations/my')
  loadingEl.hidden = true
  mineList.innerHTML = ''
  if (!rows.length) {
    mineList.innerHTML = '<p class="muted" data-en="No reservations yet.">Chưa có đặt bàn.</p>'
    return
  }
  for (const r of rows) {
    const card = document.createElement('article')
    card.className = 'res-card'
    const canCancel = r.status === 'PENDING' || r.status === 'CONFIRMED'
    const canOrder = r.status === 'CHECKED_IN'
    card.innerHTML = `
      <strong>${escapeHtml(r.tableCode)}</strong>
      <span class="badge">${statusCopy(r.status)}</span>
      <p class="muted">${dateTimeCopy(r.start, 'Asia/Ho_Chi_Minh')} → ${dateTimeCopy(r.end, 'Asia/Ho_Chi_Minh')} · ${r.guestCount} ${copy('khách', 'guests')}</p>
      ${r.specialRequest ? `<p class="muted">${escapeHtml(r.specialRequest)}</p>` : ''}
      <div class="admin-actions">
        ${canOrder ? `<a class="menu-link" href="/menu.html" data-en="Order food">Gọi món</a>` : ''}
        ${canCancel ? `<button type="button" class="btn-danger" data-cancel="${r.id}" data-en="Cancel">Hủy</button>` : ''}
      </div>
    `
    mineList.append(card)
  }
}

const startField = searchForm.elements.start
const endField = searchForm.elements.end
startField.min = restaurantLocal(new Date())
startField.addEventListener('change', () => {
  const start = restaurantInstant(startField.value)
  const end = restaurantInstant(endField.value)
  if (Number.isFinite(start.getTime()) && !(end > start)) {
    endField.value = restaurantLocal(new Date(start.getTime() + 2 * 60 * 60 * 1000))
  }
})

searchForm.addEventListener('input', (event) => {
  if (event.target !== searchForm.elements.specialRequest) {
    clearAvailability()
    searchStatus.hidden = true
    searchButton.disabled = booking
  }
})
searchForm.addEventListener('submit', (event) => {
  event.preventDefault()
  if (!booking && !searchButton.disabled) void searchTables()
})

async function searchTables({ preferredTableId, keepFeedback = false } = {}) {
  clearAvailability()
  if (!keepFeedback) errorEl.hidden = okEl.hidden = true
  const draft = readDraft()
  const start = restaurantInstant(draft.start)
  const end = restaurantInstant(draft.end)
  if (!(start > new Date()) || !(end > start)) {
    flash(['Chọn giờ đến trong tương lai và giờ kết thúc sau giờ đến.', 'Choose a future arrival time and an end time after your arrival.'], true)
    return
  }
  const search = { start: start.toISOString(), end: end.toISOString(), guestCount: Number(draft.guestCount) }
  lookup = new AbortController()
  const { signal } = lookup
  searchButton.disabled = true
  searchStatus.hidden = false
  showCopy(searchStatus, ['Đang tìm bàn trống…', 'Finding available tables…'])
  try {
    const q = new URLSearchParams(search)
    const tables = await api(`/tables/availability?${q}`, { anonymous: true, signal })
    if (signal.aborted) return
    activeSearch = search
    availabilityEl.hidden = false
    showCopy(searchStatus, tables.length
      ? [`Có ${tables.length} bàn phù hợp.`, `${tables.length} matching tables available.`]
      : ['Không còn bàn phù hợp. Thử giờ khác hoặc điều chỉnh số khách.', 'No matching tables. Try another time or party size.'])
    for (const t of tables) {
      const row = document.createElement('div')
      row.className = 'avail-row'
      const preferred = t.tableId === preferredTableId
      row.innerHTML = `
        <div>
          <strong>${escapeHtml(t.tableCode)}</strong>
          <span class="muted"> · ${t.capacity} ${copy('ghế', 'seats')}${t.area ? ` · ${copy(t.area, areaNames.get(t.area) ?? t.area)}` : ''}</span>
        </div>
        <button type="button" data-book="${t.tableId}" data-en="${preferred ? 'Confirm reservation request' : 'Reserve'}">${preferred ? 'Xác nhận yêu cầu' : 'Đặt bàn'}</button>
      `
      if (preferred) row.classList.add('avail-preferred')
      availabilityEl.append(row)
    }
    if (preferredTableId != null) {
      const preferred = availabilityEl.querySelector('.avail-preferred button')
      if (preferred) preferred.focus()
      else showCopy(searchStatus, ['Bàn đã chọn vừa hết. Vui lòng chọn bàn khác hoặc đổi giờ.', 'Your selected table is no longer available. Choose another table or time.'])
    }
  } catch (err) {
    if (signal.aborted) return
    searchStatus.hidden = true
    flash(apiFeedback(err, ['Không tìm được bàn. Vui lòng thử lại.', 'Could not find available tables. Try again.']), true)
  } finally {
    if (!signal.aborted) searchButton.disabled = false
  }
}

availabilityEl.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-book]')
  const search = activeSearch
  if (!button || !search || booking) return
  const tableId = Number(button.dataset.book)
  if (!me) {
    try {
      saveReservationDraft(readDraft(tableId))
      location.assign(RESERVATION_LOGIN_PATH)
    } catch {
      flash(['Không lưu được lựa chọn trong tab này.', 'This tab could not save your selection.'], true)
    }
    return
  }
  if (!canReserve) {
    flash(['Vui lòng đăng nhập bằng tài khoản khách để đặt bàn.', 'Sign in with a guest account to reserve.'], true)
    return
  }
  booking = true
  searchButton.disabled = true
  const bookButtons = availabilityEl.querySelectorAll('button[data-book]')
  bookButtons.forEach((element) => { element.disabled = true })
  let unavailable = false
  try {
    await api('/reservations', {
      method: 'POST',
      body: JSON.stringify({ ...search, tableId, specialRequest: searchForm.elements.specialRequest.value.trim() || null }),
    })
    clearAvailability()
    searchStatus.hidden = true
    flash(['Đã gửi yêu cầu. Nhà hàng sẽ xác nhận bàn.', 'Request sent. The restaurant will confirm your table.'], false)
    okEl.tabIndex = -1
    okEl.focus()
    await refreshMine()
  } catch (err) {
    flash(apiFeedback(err, ['Đặt bàn thất bại', 'Could not reserve the table']), true)
    unavailable = ['RESERVATION_CONFLICT', 'TABLE_UNAVAILABLE'].includes(err.code)
  } finally {
    booking = false
    searchButton.disabled = false
    bookButtons.forEach((element) => { element.disabled = false })
  }
  if (unavailable && activeSearch === search) void searchTables({ keepFeedback: true })
})

mineList.addEventListener('click', async (event) => {
  const id = event.target.getAttribute?.('data-cancel')
  if (!id || event.target.disabled) return
  event.target.disabled = true
  try {
    await api(`/reservations/${id}/cancel`, { method: 'POST', body: '{}' })
    flash(["Đã hủy đặt bàn", "Reservation cancelled"], false)
    await loadMine()
  } catch (err) {
    flash(apiFeedback(err, ["Hủy thất bại", "Could not cancel the reservation"]), true)
  } finally {
    event.target.disabled = false
  }
})

async function refreshMine() {
  try {
    await loadMine()
  } catch (err) {
    loadingEl.hidden = false
    showCopy(loadingEl, apiFeedback(err, ['Không tải được danh sách đặt bàn.', 'Could not load your reservations.']))
  }
}

if (isReservationHandoff()) {
  const draft = takeReservationDraft()
  if (draft) {
    for (const field of ['start', 'end', 'guestCount', 'specialRequest']) {
      searchForm.elements[field].value = draft[field] ?? ''
    }
    if (searchForm.reportValidity()) void searchTables({ preferredTableId: draft.tableId })
  }
}

if (canReserve) void refreshMine()
