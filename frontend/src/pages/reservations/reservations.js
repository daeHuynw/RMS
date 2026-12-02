import { apiFeedback } from '../../feedback.js'
import { statusCopy } from '../../status.js'
import { copy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireCustomer } from '../auth/requireCustomer.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, dateTimeCopy } from '../../utils.js'
import '../../effects.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const searchForm = document.querySelector('#search-form')
const availabilityEl = document.querySelector('#availability')
const mineList = document.querySelector('#mine-list')
const loadingEl = document.querySelector('#loading')

let me = null

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

function toIso(localValue) {
  // datetime-local → treat as local wall time
  return new Date(localValue).toISOString()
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

searchForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  const start = toIso(searchForm.start.value)
  const end = toIso(searchForm.end.value)
  const guestCount = Number(searchForm.guestCount.value)
  try {
    const q = new URLSearchParams({ start, end, guestCount: String(guestCount) })
    const tables = await api(`/tables/availability?${q}`)
    availabilityEl.hidden = false
    availabilityEl.innerHTML = ''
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
    availabilityEl.dataset.start = start
    availabilityEl.dataset.end = end
    availabilityEl.dataset.guestCount = String(guestCount)
    availabilityEl.dataset.note = searchForm.specialRequest.value.trim()
  } catch (err) {
    flash(apiFeedback(err, ["Không tìm được bàn", "Could not find available tables"]), true)
  }
})

availabilityEl.addEventListener('click', async (event) => {
  const tableId = event.target.getAttribute?.('data-book')
  if (!tableId) return
  try {
    await api('/reservations', {
      method: 'POST',
      body: JSON.stringify({
        tableId: Number(tableId),
        start: availabilityEl.dataset.start,
        end: availabilityEl.dataset.end,
        guestCount: Number(availabilityEl.dataset.guestCount),
        specialRequest: availabilityEl.dataset.note || null,
      }),
    })
    flash(["Đã gửi yêu cầu đặt bàn (PENDING)", "Reservation requested. Awaiting confirmation."], false)
    await loadMine()
  } catch (err) {
    flash(apiFeedback(err, ["Đặt bàn thất bại", "Could not reserve the table"]), true)
  }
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

me = await requireCustomer({ loginRedirect: '/?next=reservations' })
try {
  await loadMine()
} catch (err) {
  loadingEl.hidden = true
  flash(apiFeedback(err, ['Không tải được danh sách đặt bàn.', 'Could not load your reservations.']), true)
}
