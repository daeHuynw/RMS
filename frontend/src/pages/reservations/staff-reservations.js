import { apiFeedback } from '../../feedback.js'
import { statusCopy } from '../../status.js'
import { copy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireStaff } from '../staff/requireStaff.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, dateTimeCopy } from '../../utils.js'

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

async function load() {
  const rows = await api('/staff/reservations')
  bodyEl.innerHTML = ''
  for (const r of rows) {
    const tr = document.createElement('tr')
    tr.innerHTML = `
      <td>${escapeHtml(r.tableCode)}</td>
      <td>
        ${escapeHtml(r.guestName || '')}<br />
        <span class="muted">${escapeHtml(r.guestPhone || '')} · ${r.guestCount} ${copy('khách', 'guests')}</span>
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

bodyEl.addEventListener('click', async (event) => {
  const path = event.target.getAttribute?.('data-path')
  const method = event.target.getAttribute?.('data-method') || 'POST'
  if (!path) return
  try {
    await api(path, { method, body: method === 'GET' ? undefined : '{}' })
    flash(["Đã cập nhật", "Changes saved"], false)
    await load()
  } catch (err) {
    flash(apiFeedback(err, ["Thao tác thất bại", "Could not complete the action"]), true)
  }
})

await requireStaff()
await load()
