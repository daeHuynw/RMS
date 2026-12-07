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
    if (visibility === 'unreplied' && r.adminReply) return false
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
      <td>
        ${escapeHtml(r.comment || '')}
        ${r.adminReply ? `<p class="review-reply review-reply-inline"><strong>${copy('Nhà hàng', 'Restaurant')}:</strong> ${escapeHtml(r.adminReply)}</p>` : ''}
      </td>
      <td class="muted">${dateTimeCopy(r.createdAt)}</td>
      <td><span class="badge ${r.hidden ? 'badge-off' : 'badge-on'}">${r.hidden ? copy('Ẩn', 'Hidden') : copy('Hiện', 'Visible')}</span></td>
      <td class="review-actions">
        <button type="button" data-reply="${r.id}" class="btn-secondary">
          ${r.adminReply ? copy('Sửa phản hồi', 'Edit reply') : copy('Trả lời', 'Reply')}
        </button>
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

function openReply(tr, review) {
  const next = tr.nextElementSibling
  if (next?.classList.contains('reply-row')) {
    next.remove()
    return
  }
  const row = document.createElement('tr')
  row.className = 'reply-row'
  row.innerHTML = `
    <td colspan="7">
      <form class="review-form reply-form">
        <label>
          <strong>${copy('Phản hồi cho', 'Reply to')} ${escapeHtml(review.reviewerName || '—')}</strong>
          <textarea maxlength="1000" rows="3" placeholder="Cảm ơn bạn đã ghé quán…"
            data-en-placeholder="Thank you for visiting…">${escapeHtml(review.adminReply || '')}</textarea>
        </label>
        <div class="admin-actions">
          <button type="submit" data-en="Save reply">Lưu phản hồi</button>
          ${review.adminReply ? '<button type="button" class="btn-danger" data-clear data-en="Remove reply">Xoá phản hồi</button>' : ''}
          <button type="button" class="btn-secondary" data-cancel data-en="Cancel">Huỷ</button>
        </div>
      </form>
    </td>`
  tr.after(row)
  const form = row.querySelector('form')
  const textarea = form.querySelector('textarea')
  textarea.focus()

  async function save(text) {
    form.querySelectorAll('button').forEach((b) => { b.disabled = true })
    try {
      await api(`/admin/reviews/${review.id}/reply`, {
        method: 'PUT',
        body: JSON.stringify({ reply: text }),
      })
      flash(text ? ['Đã lưu phản hồi', 'Reply saved'] : ['Đã xoá phản hồi', 'Reply removed'], false)
      await load()
    } catch (err) {
      flash(apiFeedback(err, ['Lưu phản hồi thất bại', 'Could not save the reply']), true)
      form.querySelectorAll('button').forEach((b) => { b.disabled = false })
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const text = textarea.value.trim()
    if (!text) {
      flash(['Nhập nội dung phản hồi', 'Write a reply first'], true)
      return
    }
    void save(text)
  })
  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-cancel]')) row.remove()
    if (e.target.closest('[data-clear]')) void save(null)
  })
}

bodyEl.addEventListener('click', async (event) => {
  const replyBtn = event.target.closest?.('[data-reply]')
  if (replyBtn) {
    const review = rows.find((r) => String(r.id) === replyBtn.getAttribute('data-reply'))
    if (review) openReply(replyBtn.closest('tr'), review)
    return
  }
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
