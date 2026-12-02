import { apiFeedback } from '../../feedback.js'
import { showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireAdmin } from './requireAdmin.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, dateTimeCopy } from '../../utils.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const loadingEl = document.querySelector('#loading')
const tableEl = document.querySelector('#audit-table')
const bodyEl = document.querySelector('#audit-body')

await requireAdmin()
try {
  const rows = await api('/admin/audit')
  bodyEl.innerHTML = ''
  for (const row of rows) {
    const tr = document.createElement('tr')
    tr.innerHTML = `
      <td class="muted">${dateTimeCopy(row.createdAt)}</td>
      <td>${row.actorId ?? '—'}</td>
      <td><strong>${escapeHtml(row.action)}</strong></td>
      <td class="muted">${escapeHtml(row.targetType)} ${escapeHtml(row.targetId || '')}</td>
      <td class="muted">${escapeHtml(row.detail || '')}</td>
    `
    bodyEl.append(tr)
  }
  loadingEl.hidden = true
  tableEl.hidden = false
} catch (err) {
  loadingEl.hidden = true
  errorEl.hidden = false
  showCopy(errorEl, apiFeedback(err, ["Không tải được audit", "Could not load the audit log"]))
}
