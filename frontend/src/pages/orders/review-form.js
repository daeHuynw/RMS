import { api } from '../../api.js'
import { apiFeedback } from '../../feedback.js'
import { copy, showCopy } from '../../localize.js'
import { menuEnglish } from '../../menu-copy.js'
import { escapeHtml } from '../../utils.js'
import { starsText } from '../menu/reviews.js'

const CONFIRM_MS = 4000

const keyOf = (orderId, menuItemId) => `${orderId}:${menuItemId}`

export async function loadReviewState() {
  const [reviewable, mine] = await Promise.all([
    api('/reviews/reviewable').catch(() => []),
    api('/reviews/mine').catch(() => []),
  ])
  return {
    canReview: new Set(reviewable.map((r) => keyOf(r.orderId, r.menuItemId))),
    mine: new Map(mine.map((r) => [keyOf(r.orderId, r.menuItemId), r])),
  }
}

export function reviewSlot(order, item) {
  if (order.status !== 'COMPLETED' || item.status === 'CANCELLED') return ''
  return `<span class="review-slot" data-key="${keyOf(order.id, item.menuItemId)}"
      data-name="${escapeHtml(item.itemName)}"></span>`
}

export function slotHtml(key, state) {
  const review = state.mine.get(key)
  if (review) {
    const hidden = review.hidden
      ? ` <span class="muted">${copy('(đã bị ẩn)', '(hidden)')}</span>`
      : ''
    const reply = review.adminReply
      ? `<span class="review-reply review-reply-inline"><strong>${copy('Nhà hàng', 'Restaurant')}:</strong> ${escapeHtml(review.adminReply)}</span>`
      : ''
    return `<span class="review-mine">
        <span class="rating-stars" title="${review.rating} / 5">${starsText(review.rating)}</span>${hidden}
        <button type="button" class="review-btn btn-secondary" data-edit data-en="Edit">Sửa</button>
        <button type="button" class="review-btn btn-danger" data-delete data-en="Delete">Xoá</button>
      </span>${reply}`
  }
  if (state.canReview.has(key)) {
    return '<button type="button" class="review-btn" data-review data-en="Review">Đánh giá</button>'
  }
  return ''
}

function formHtml(name, review) {
  const stars = [1, 2, 3, 4, 5]
    .map((n) => `<button type="button" data-star="${n}" aria-label="${n} sao" data-en-label="${n} stars">★</button>`)
    .join('')
  const title = review ? copy('Sửa đánh giá', 'Edit review') : copy('Đánh giá', 'Review')
  return `
    <form class="review-form">
      <strong>${title} «${copy(name, menuEnglish(name))}»</strong>
      <div class="star-picker" role="group" aria-label="Số sao" data-en-label="Stars">${stars}</div>
      <textarea maxlength="1000" rows="3" aria-label="Cảm nhận của bạn" data-en-label="Your thoughts"
        placeholder="Cảm nhận của bạn (không bắt buộc)"
        data-en-placeholder="Your thoughts (optional)">${escapeHtml(review?.comment || '')}</textarea>
      <p class="error" role="alert" hidden></p>
      <div class="admin-actions">
        <button type="submit">${review ? copy('Lưu thay đổi', 'Save changes') : copy('Gửi đánh giá', 'Submit review')}</button>
        <button type="button" class="btn-secondary" data-cancel data-en="Cancel">Huỷ</button>
      </div>
    </form>`
}

function paintStars(form, value) {
  form.querySelectorAll('[data-star]').forEach((btn) => {
    const on = Number(btn.getAttribute('data-star')) <= value
    btn.classList.toggle('on', on)
    btn.setAttribute('aria-pressed', String(on))
  })
}

function renderSlots(container, state, key) {
  const selector = key ? `.review-slot[data-key="${key}"]` : '.review-slot'
  container.querySelectorAll(selector).forEach((slot) => {
    slot.innerHTML = slotHtml(slot.dataset.key, state)
  })
}

function openForm(container, state, slot) {
  const li = slot.closest('li')
  if (li.querySelector('.review-form')) return
  const key = slot.dataset.key
  const existing = state.mine.get(key)
  li.insertAdjacentHTML('beforeend', formHtml(slot.dataset.name, existing))
  const form = li.querySelector('.review-form')
  const errorEl = form.querySelector('.error')
  let rating = existing?.rating ?? 0
  paintStars(form, rating)

  form.addEventListener('click', (e) => {
    const star = e.target.closest?.('[data-star]')
    if (star) {
      rating = Number(star.getAttribute('data-star'))
      paintStars(form, rating)
    }
    if (e.target.closest?.('[data-cancel]')) form.remove()
  })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (!rating) {
      showCopy(errorEl, ['Chọn số sao trước khi gửi', 'Pick a star rating first'])
      errorEl.hidden = false
      return
    }
    const comment = form.querySelector('textarea').value.trim() || null
    const submit = form.querySelector('[type="submit"]')
    submit.disabled = true
    try {
      const [orderId, menuItemId] = key.split(':').map(Number)
      const saved = existing
        ? await api(`/reviews/${existing.id}`, { method: 'PUT', body: JSON.stringify({ rating, comment }) })
        : await api('/reviews', { method: 'POST', body: JSON.stringify({ orderId, menuItemId, rating, comment }) })
      state.mine.set(key, saved)
      state.canReview.delete(key)
      form.remove()
      renderSlots(container, state, key)
    } catch (err) {
      showCopy(errorEl, apiFeedback(err, ['Lưu đánh giá thất bại', 'Could not save your review']))
      errorEl.hidden = false
      submit.disabled = false
    }
  })
}

async function confirmDelete(container, state, slot, btn) {
  if (!btn.dataset.armed) {
    btn.dataset.armed = '1'
    showCopy(btn, ['Bấm lần nữa để xoá', 'Click again to delete'])
    setTimeout(() => {
      if (!btn.isConnected) return
      delete btn.dataset.armed
      showCopy(btn, ['Xoá', 'Delete'])
    }, CONFIRM_MS)
    return
  }
  const key = slot.dataset.key
  const review = state.mine.get(key)
  btn.disabled = true
  try {
    await api(`/reviews/${review.id}`, { method: 'DELETE' })
    state.mine.delete(key)
    state.canReview.add(key)
    slot.closest('li').querySelector('.review-form')?.remove()
    renderSlots(container, state, key)
  } catch (err) {
    btn.disabled = false
    slot.insertAdjacentHTML('beforeend', '<span class="error review-inline-error" role="alert"></span>')
    showCopy(slot.querySelector('.review-inline-error'), apiFeedback(err, ['Xoá thất bại', 'Could not delete']))
  }
}

export function mountReviewButtons(container, state) {
  renderSlots(container, state)
  container.addEventListener('click', (event) => {
    const slot = event.target.closest?.('.review-slot')
    if (!slot) return
    if (event.target.closest('[data-review], [data-edit]')) openForm(container, state, slot)
    const del = event.target.closest('[data-delete]')
    if (del && !del.disabled) void confirmDelete(container, state, slot, del)
  })
}
