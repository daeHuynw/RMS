import { apiFeedback } from '../../feedback.js'
import { copy, setCopy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireAdmin } from './requireAdmin.js'
import { mountAppNav } from '../../nav.js'
import { dateTimeCopy, escapeHtml } from '../../utils.js'
import { starsText } from '../menu/reviews.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const loadingEl = document.querySelector('#loading')
const tableEl = document.querySelector('#review-table')
const bodyEl = document.querySelector('#review-body')
const summaryEl = document.querySelector('#summary')
const textEl = document.querySelector('#filter-text')
const starsEl = document.querySelector('#filter-stars')
const visibilityEl = document.querySelector('#filter-visibility')

let rows = []

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

function filtered() {
  const text = textEl.value.trim().toLowerCase()
  const stars = starsEl.value ? Number(starsEl.value) : null
  const visibility = visibilityEl.value
  return rows.filter((r) => {
    if (stars != null && r.rating !== stars) return false
    if (visibility === 'shown' && r.hidden) return false
    if (visibility === 'hidden' && !r.hidden) return false
    if (text) {
      const hay = `${r.menuItemName} ${r.reviewerName || ''} ${r.comment || ''}`.toLowerCase()
      if (!hay.includes(text)) return false
    }
    return true
  })
}

function render() {
  const list = filtered()
  const hiddenCount = rows.filter((r) => r.hidden).length
  setCopy(summaryEl,
    `${list.length} / ${rows.length} đánh giá · ${hiddenCount} đã ẩn`,
    `${list.length} / ${rows.length} reviews · ${hiddenCount} hidden`)

  bodyEl.innerHTML = ''
  if (!list.length) {
    bodyEl.innerHTML = `<tr><td colspan="7" class="muted">${copy('Không có đánh giá nào.', 'No reviews.')}</td></tr>`
  }
  for (const r of list) {
    const tr = document.createElement('tr')
    tr.innerHTML = `
      <td><strong>${escapeHtml(r.menuItemName)}</strong></td>
      <td>${escapeHtml(r.reviewerName || '—')}<br /><span class="muted">${copy('Đơn', 'Order')} #${r.orderId}</span></td>
      <td><span class="rating-stars">${starsText(r.rating)}</span></td>
      <td>${escapeHtml(r.comment || '')}</td>
      <td class="muted">${dateTimeCopy(r.createdAt)}</td>
      <td><span class="badge ${r.hidden ? 'badge-off' : 'badge-on'}">${r.hidden ? copy('Ẩn', 'Hidden') : copy('Hiện', 'Visible')}</span></td>
      <td>
        <button type="button" data-toggle="${r.id}" class="${r.hidden ? 'btn-secondary' : 'btn-danger'}">
          ${r.hidden ? copy('Hiện lại', 'Show') : copy('Ẩn', 'Hide')}
        </button>
      </td>
    `
    bodyEl.append(tr)
  }
  tableEl.hidden = false
  loadingEl.hidden = true
}

async function load() {
  rows = await api('/admin/reviews')
  render()
}

bodyEl.addEventListener('click', async (event) => {
  const btn = event.target.closest?.('[data-toggle]')
  if (!btn) return
  const id = btn.getAttribute('data-toggle')
  const review = rows.find((r) => String(r.id) === id)
  if (!review) return
  btn.disabled = true
  try {
    await api(`/admin/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ hidden: !review.hidden }),
    })
    flash(review.hidden ? ['Đã hiện lại đánh giá', 'Review is visible again'] : ['Đã ẩn đánh giá', 'Review hidden'], false)
    await load()
  } catch (err) {
    flash(apiFeedback(err, ['Cập nhật thất bại', 'Update failed']), true)
    btn.disabled = false
  }
})

for (const el of [textEl, starsEl, visibilityEl]) {
  el.addEventListener(el === textEl ? 'input' : 'change', render)
}

await requireAdmin()

try {
  await load()
} catch (err) {
  loadingEl.hidden = true
  flash(apiFeedback(err, ['Không tải được danh sách đánh giá', 'Could not load reviews']), true)
}
