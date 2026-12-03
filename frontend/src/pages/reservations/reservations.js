import { apiFeedback } from '../../feedback.js'
import { statusCopy } from '../../status.js'
import { copy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireCustomer } from '../auth/requireCustomer.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, dateTimeCopy } from '../../utils.js'
import { isHomeReservation, takeReservationDraft } from './reservation-entry.js'
import '../../effects.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const searchForm = document.querySelector('#search-form')
const searchButton = searchForm.querySelector('button[type="submit"]')
const availabilityEl = document.querySelector('#availability')
const mineList = document.querySelector('#mine-list')
const loadingEl = document.querySelector('#loading')

let activeSearch = null

const fromHome = isHomeReservation()
await requireCustomer({ loginRedirect: fromHome ? '/?next=reservations&from=home' : '/?next=reservations' })

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

function toIso(localValue) {
  // datetime-local → treat as local wall time
  return new Date(localValue).toISOString()
}

function clearAvailability() {
  activeSearch = null
  availabilityEl.hidden = true
  availabilityEl.replaceChildren()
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
      <p class="muted">${dateTimeCopy(r.start)} → ${dateTimeCopy(r.end)} · ${r.guestCount} ${copy('khách', 'guests')}</p>
      ${r.specialRequest ? `<p class="muted">${escapeHtml(r.specialRequest)}</p>` : ''}
      <div class="admin-actions">
        ${canOrder ? `<a class="menu-link" href="/menu.html" data-en="Order food">Gọi món</a>` : ''}
        ${canCancel ? `<button type="button" class="btn-danger" data-cancel="${r.id}" data-en="Cancel">Hủy</button>` : ''}
      </div>
    `
    mineList.append(card)
  }
}

searchForm.addEventListener('input', (event) => {
  if (event.target !== searchForm.specialRequest) clearAvailability()
})
searchForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (searchButton.disabled) return
  clearAvailability()
  errorEl.hidden = true
  okEl.hidden = true

  const search = {
    start: toIso(searchForm.start.value),
    end: toIso(searchForm.end.value),
    guestCount: Number(searchForm.guestCount.value),
  }
  activeSearch = search
  try {
    const { start, end, guestCount } = search
    const q = new URLSearchParams({ start, end, guestCount: String(guestCount) })
    const tables = await api(`/tables/availability?${q}`)
    if (activeSearch !== search) return
    availabilityEl.hidden = false
    if (!tables.length) {
      availabilityEl.innerHTML = '<p class="muted" data-en="No matching tables are available.">Không còn bàn phù hợp.</p>'
      return
    }
    for (const t of tables) {
      const row = document.createElement('div')
      row.className = 'avail-row'
      row.innerHTML = `
        <div>
          <strong>${escapeHtml(t.tableCode)}</strong>
          <span class="muted"> · ${t.capacity} ${copy('ghế', 'seats')} · ${escapeHtml(t.area || '')}</span>
        </div>
        <button type="button" data-book="${t.tableId}" data-en="Reserve">Đặt</button>
      `
      availabilityEl.append(row)
    }
  } catch (err) {
    if (activeSearch !== search) return
    clearAvailability()
    flash(apiFeedback(err, ["Không tìm được bàn", "Could not find available tables"]), true)
  }
})

availabilityEl.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-book]')
  const search = activeSearch
  if (!button || !search || searchButton.disabled) return
  const bookButtons = availabilityEl.querySelectorAll('button[data-book]')
  searchButton.disabled = true
  bookButtons.forEach((element) => { element.disabled = true })
  try {
    await api('/reservations', {
      method: 'POST',
      body: JSON.stringify({
        ...search,
        tableId: Number(button.dataset.book),
        specialRequest: searchForm.specialRequest.value.trim() || null,
      }),
    })
    clearAvailability()
    flash(["Đã gửi yêu cầu đặt bàn (PENDING)", "Reservation requested. Awaiting confirmation."], false)
  } catch (err) {
    flash(apiFeedback(err, ["Đặt bàn thất bại", "Could not reserve the table"]), true)
    return
  } finally {
    searchButton.disabled = false
    bookButtons.forEach((element) => { element.disabled = false })
  }
  await refreshMine()
})

mineList.addEventListener('click', async (event) => {
  const id = event.target.getAttribute?.('data-cancel')
  if (!id) return
  try {
    await api(`/reservations/${id}/cancel`, { method: 'POST', body: '{}' })
    flash(["Đã hủy đặt bàn", "Reservation cancelled"], false)
    await loadMine()
  } catch (err) {
    flash(apiFeedback(err, ["Hủy thất bại", "Could not cancel the reservation"]), true)
  }
})

async function refreshMine() {
  try {
    await loadMine()
  } catch (err) {
    loadingEl.hidden = true
    flash(apiFeedback(err, ['Không tải được danh sách đặt bàn.', 'Could not load your reservations.']), true)
  }
}

if (fromHome) {
  const draft = takeReservationDraft()
  if (draft) {
    for (const field of ['start', 'end', 'guestCount', 'specialRequest']) {
      searchForm.elements[field].value = draft[field] ?? ''
    }
    searchForm.requestSubmit()
  }
}

await refreshMine()
