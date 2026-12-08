import { apiFeedback } from '../../feedback.js'
import { copy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireAdmin } from './requireAdmin.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, dateTimeCopy } from '../../utils.js'
import { createListControls, highlight } from '../../list-controls.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const loadingEl = document.querySelector('#loading')
const tableEl = document.querySelector('#audit-table')
const bodyEl = document.querySelector('#audit-body')

function render(page, query) {
  errorEl.hidden = true
  bodyEl.innerHTML = ''
  if (!page.items.length) {
    bodyEl.innerHTML = `<tr><td colspan="5" class="muted">${copy('Không có sự kiện nào khớp bộ lọc.', 'No events match the filters.')}</td></tr>`
  }
  for (const row of page.items) {
    const actor = row.actorName
      ? `${escapeHtml(row.actorName)} <span class="muted">#${row.actorId}</span>`
      : row.actorId ?? copy('Hệ thống', 'System')
    const tr = document.createElement('tr')
    tr.innerHTML = `
      <td class="muted">${dateTimeCopy(row.createdAt)}</td>
      <td>${actor}</td>
      <td><strong>${escapeHtml(row.action)}</strong></td>
      <td class="muted">${escapeHtml(row.targetType)} ${highlight(row.targetId || '', query)}</td>
      <td class="muted">${highlight(row.detail || '', query)}</td>
    `
    bodyEl.append(tr)
  }
  loadingEl.hidden = true
  tableEl.hidden = false
}

const list = createListControls({
  form: document.querySelector('#audit-filters'),
  pager: document.querySelector('#audit-pager'),
  storageKey: 'rms.filters.admin-audit',
  fetchPage: (params) => api(`/admin/audit?${params}`),
  render,
  onError: (err) => {
    loadingEl.hidden = true
    errorEl.hidden = false
    showCopy(errorEl, apiFeedback(err, ['Không tải được audit', 'Could not load the audit log']))
  },
})

await requireAdmin()
await list.reload()
