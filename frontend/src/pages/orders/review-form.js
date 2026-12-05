import { api } from '../../api.js'
import { apiFeedback } from '../../feedback.js'
import { copy, showCopy } from '../../localize.js'
import { escapeHtml } from '../../utils.js'

const DONE = `<span class="review-done">✓ ${copy('Đã đánh giá', 'Reviewed')}</span>`

export function reviewControl(order, item, canReview) {
  if (order.status !== 'COMPLETED' || item.status === 'CANCELLED') return ''
  const key = `${order.id}:${item.menuItemId}`
  if (!canReview.has(key)) return DONE
  return `<button type="button" class="review-btn" data-review="${key}"
      data-name="${escapeHtml(item.itemName)}" data-en="Review">Đánh giá</button>`
}

function formHtml(name) {
  const stars = [1, 2, 3, 4, 5]
    .map((n) => `<button type="button" data-star="${n}" aria-label="${n} sao" data-en-label="${n} stars">★</button>`)
    .join('')
  return `
    <form class="review-form">
      <strong>${copy('Đánh giá', 'Review')} «${escapeHtml(name)}»</strong>
      <div class="star-picker" role="group" aria-label="Số sao" data-en-label="Stars">${stars}</div>
      <textarea maxlength="1000" rows="3" placeholder="Cảm nhận của bạn (không bắt buộc)"
        data-en-placeholder="Your thoughts (optional)"></textarea>
      <p class="error" role="alert" hidden></p>
      <div class="admin-actions">
        <button type="submit" data-en="Submit review">Gửi đánh giá</button>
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

export function mountReviewButtons(container) {
  container.addEventListener('click', (event) => {
    const btn = event.target.closest?.('[data-review]')
    if (!btn) return
    const li = btn.closest('li')
    if (li.querySelector('.review-form')) return

    li.insertAdjacentHTML('beforeend', formHtml(btn.getAttribute('data-name')))
    const form = li.querySelector('.review-form')
    const errorEl = form.querySelector('.error')
    let rating = 0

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
      const key = btn.getAttribute('data-review')
      const [orderId, menuItemId] = key.split(':').map(Number)
      const submit = form.querySelector('[type="submit"]')
      submit.disabled = true
      try {
        await api('/reviews', {
          method: 'POST',
          body: JSON.stringify({
            orderId,
            menuItemId,
            rating,
            comment: form.querySelector('textarea').value.trim() || null,
          }),
        })
        form.remove()
        container.querySelectorAll(`[data-review="${key}"]`).forEach((b) => {
          b.outerHTML = DONE
        })
      } catch (err) {
        showCopy(errorEl, apiFeedback(err, ['Gửi đánh giá thất bại', 'Could not submit your review']))
        errorEl.hidden = false
        submit.disabled = false
      }
    })
  })
}
