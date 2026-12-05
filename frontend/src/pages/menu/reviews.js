import { api } from '../../api.js'
import { apiFeedback } from '../../feedback.js'
import { copy, showCopy } from '../../localize.js'
import { dateTimeCopy, escapeHtml, moneyCopy } from '../../utils.js'

export function starsText(value) {
  const full = Math.max(0, Math.min(5, Math.round((Number(value) || 0) - 0.001)))
  return '★'.repeat(full) + '☆'.repeat(5 - full)
}

export function ratingBadge(rating) {
  if (!rating || !rating.count) {
    return `<span class="rating rating-empty">${copy('Chưa có đánh giá', 'No reviews yet')}</span>`
  }
  return `<span class="rating" title="${rating.average} / 5">
    <span class="rating-stars" aria-hidden="true">${starsText(rating.average)}</span>
    <span class="rating-num">${rating.average.toFixed(1)}</span>
    <span class="muted">(${rating.count})</span>
  </span>`
}

export async function loadRatings() {
  try {
    const rows = await api('/menu/ratings')
    return new Map(rows.map((r) => [r.menuItemId, r]))
  } catch {
    return new Map()
  }
}

function ensureDialog() {
  let dialog = document.getElementById('dish-dialog')
  if (dialog) return dialog
  dialog = document.createElement('dialog')
  dialog.id = 'dish-dialog'
  dialog.className = 'dish-dialog'
  document.body.append(dialog)
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest?.('[data-close]')) {
      dialog.close()
    }
  })
  return dialog
}

export async function openDishDialog(item, rating) {
  const dialog = ensureDialog()
  const img = item.imageUrl
    ? `<img class="dish-photo" src="${escapeHtml(item.imageUrl)}" alt="" />`
    : ''
  dialog.innerHTML = `
    <article class="dish-card">
      <button type="button" class="dish-close" data-close aria-label="Đóng" data-en-label="Close">×</button>
      ${img}
      <h2>${escapeHtml(item.name)}</h2>
      <p class="muted">${escapeHtml(item.categoryName || '')}</p>
      <p>${escapeHtml(item.description || '')}</p>
      <p class="price">${moneyCopy(item.price)}</p>
      <div class="dish-rating">${ratingBadge(rating)}</div>
      <h3>${copy('Đánh giá của khách', 'Guest reviews')}</h3>
      <div id="dish-reviews" class="dish-reviews"><p class="muted">${copy('Đang tải…', 'Loading…')}</p></div>
    </article>
  `
  dialog.showModal()

  const box = dialog.querySelector('#dish-reviews')
  try {
    const reviews = await api(`/menu/items/${item.id}/reviews`)
    if (!reviews.length) {
      box.innerHTML = `<p class="muted">${copy('Chưa có đánh giá nào cho món này.', 'No reviews for this dish yet.')}</p>`
      return
    }
    box.innerHTML = reviews
      .map(
        (r) => `
        <div class="review">
          <div class="review-head">
            <strong>${r.reviewerName ? escapeHtml(r.reviewerName) : copy('Khách', 'Guest')}</strong>
            <span class="rating-stars" title="${r.rating} / 5">${starsText(r.rating)}</span>
          </div>
          ${r.comment ? `<p>${escapeHtml(r.comment)}</p>` : ''}
          <p class="muted review-date">${dateTimeCopy(r.createdAt)}</p>
        </div>`,
      )
      .join('')
  } catch (err) {
    box.innerHTML = '<p class="error"></p>'
    showCopy(box.firstElementChild, apiFeedback(err, ['Không tải được đánh giá', 'Could not load reviews']))
  }
}
