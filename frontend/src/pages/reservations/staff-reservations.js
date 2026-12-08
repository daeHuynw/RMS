import { apiFeedback } from '../../feedback.js'
import { statusCopy } from '../../status.js'
import { copy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireStaff } from '../staff/requireStaff.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, dateTimeCopy } from '../../utils.js'
import { createListControls, highlight } from '../../list-controls.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const loadingEl = document.querySelector('#loading')
const tableEl = document.querySelector('#res-table')
const bodyEl = document.querySelector('#res-body')

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

function actionsFor(status, id) {
  const btn = (label, en, path, method = 'POST') =>
    `<button type="button" data-path="${path}" data-method="${method}" data-en="${en}">${label}</button>`
  if (status === 'PENDING') {
    return `
      ${btn('Xác nhận', 'Confirm', `/staff/reservations/${id}/confirm`, 'PATCH')}
      ${btn('Từ chối', 'Decline', `/staff/reservations/${id}/reject`, 'PATCH')}
    `
  }
  if (status === 'CONFIRMED') {
    return `
      ${btn('Nhận bàn', 'Check in', `/staff/reservations/${id}/check-in`)}
      ${btn('Không đến', 'No show', `/staff/reservations/${id}/no-show`)}
    `
  }
  if (status === 'CHECKED_IN') {
    return btn('Hoàn tất', 'Complete', `/staff/reservations/${id}/complete`)
  }
  return ''
}

function render(page, query) {
  bodyEl.innerHTML = ''
  if (!page.items.length) {
    bodyEl.innerHTML = `<tr><td colspan="5" class="muted">${copy('Không có lượt đặt nào khớp bộ lọc.', 'No reservations match the filters.')}</td></tr>`
  }
  for (const r of page.items) {
    const tr = document.createElement('tr')
    tr.innerHTML = `
      <td>${highlight(r.tableCode, query)}</td>
      <td>
        ${highlight(r.guestName || '', query)}<br />
        <span class="muted">${highlight(r.guestPhone || '', query)} · ${r.guestCount} ${copy('khách', 'guests')}</span>
      </td>
      <td class="muted">${dateTimeCopy(r.start)}<br />→ ${dateTimeCopy(r.end)}</td>
      <td><span class="badge">${statusCopy(r.status)}</span></td>
      <td><div class="admin-actions">${actionsFor(r.status, r.id)}</div></td>
    `
    bodyEl.append(tr)
  }
  loadingEl.hidden = true
  tableEl.hidden = false
}

const list = createListControls({
  form: document.querySelector('#filters'),
  pager: document.querySelector('#pager'),
  storageKey: 'rms.filters.staff-reservations',
  fetchPage: (params) => api(`/staff/reservations?${params}`),
  render,
  onError: (err) => {
    loadingEl.hidden = true
    flash(apiFeedback(err, ['Không tải được danh sách đặt bàn', 'Could not load reservations']), true)
  },
})

async function loadAreas() {
  const select = document.querySelector('#area-filter')
  const saved = window.location.search || localStorage.getItem('rms.filters.staff-reservations') || ''
  const wanted = new URLSearchParams(saved).get('area')
  try {
    const tables = await api('/staff/tables')
    const areas = [...new Set(tables.map((t) => t.area).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'))
    for (const area of areas) select.add(new Option(area, area))
    if (wanted) select.value = wanted
  } catch {
    // Không có danh sách khu vực vẫn lọc được theo các tiêu chí khác.
  }
}

bodyEl.addEventListener('click', async (event) => {
  const path = event.target.getAttribute?.('data-path')
  const method = event.target.getAttribute?.('data-method') || 'POST'
  if (!path) return
  try {
    await api(path, { method, body: method === 'GET' ? undefined : '{}' })
    flash(["Đã cập nhật", "Changes saved"], false)
    await list.reload()
  } catch (err) {
    flash(apiFeedback(err, ["Thao tác thất bại", "Could not complete the action"]), true)
  }
})

await requireStaff()
await loadAreas()
await list.reload()
