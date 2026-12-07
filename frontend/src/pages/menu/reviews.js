import { api } from '../../api.js'
import { apiFeedback } from '../../feedback.js'
import { copy, showCopy } from '../../localize.js'
import { menuEnglish } from '../../menu-copy.js'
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
    const rows = await api('/menu/ratings', { anonymous: true })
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

export const PAGE_SIZE = 5

export function reviewHtml(r) {
  const reply = r.adminReply
    ? `<div class="review-reply">
        <strong>${copy('Phản hồi từ nhà hàng', 'Response from the restaurant')}</strong>
        <p>${escapeHtml(r.adminReply)}</p>
        ${r.repliedAt ? `<p class="muted review-date">${dateTimeCopy(r.repliedAt)}</p>` : ''}
      </div>`
    : ''
  return `
    <div class="review">
      <div class="review-head">
        <strong>${r.reviewerName ? escapeHtml(r.reviewerName) : copy('Khách', 'Guest')}</strong>
        <span class="rating-stars" title="${r.rating} / 5">${starsText(r.rating)}</span>
      </div>
      ${r.comment ? `<p>${escapeHtml(r.comment)}</p>` : ''}
      <p class="muted review-date">${dateTimeCopy(r.createdAt)}</p>
      ${reply}
    </div>`
}

export function distributionHtml(detail) {
  const max = Math.max(1, ...detail.stars)
  const rows = [5, 4, 3, 2, 1]
    .map((star) => {
      const n = detail.stars[star - 1] || 0
      const pct = Math.round((n / max) * 100)
      return `<div class="star-row">
          <span class="star-row-label">${star} ★</span>
          <span class="star-bar" role="presentation"><span style="width:${pct}%"></span></span>
          <span class="star-row-count">${n}</span>
        </div>`
    })
    .join('')
  return `
    <div class="star-summary">
      <div class="star-summary-score">
        <strong>${detail.count ? detail.average.toFixed(1) : '–'}</strong>
        <span class="rating-stars">${starsText(detail.average)}</span>
        <span class="muted">${copy(`${detail.count} đánh giá`, `${detail.count} reviews`)}</span>
      </div>
      <div class="star-rows">${rows}</div>
    </div>`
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
      <h2>${copy(item.name, menuEnglish(item.name))}</h2>
      <p class="muted">${copy(item.categoryName || '', menuEnglish(item.categoryName))}</p>
      <p>${copy(item.description || '', menuEnglish(item.description))}</p>
      <p class="price">${moneyCopy(item.price)}</p>
      <div class="dish-rating">${ratingBadge(rating)}</div>
      <div class="dish-reviews-head">
        <h3>${copy('Đánh giá của khách', 'Guest reviews')}</h3>
        <select class="dish-review-sort" aria-label="Sắp xếp đánh giá" data-en-label="Sort reviews" hidden>
          <option value="newest" data-en="Newest">Mới nhất</option>
          <option value="highest" data-en="Highest rating">Sao cao nhất</option>
          <option value="lowest" data-en="Lowest rating">Sao thấp nhất</option>
        </select>
      </div>
      <div class="dish-distribution"></div>
      <div class="dish-reviews"><p class="muted">${copy('Đang tải…', 'Loading…')}</p></div>
      <button type="button" class="btn-secondary dish-more" data-en="Show more" hidden>Xem thêm</button>
    </article>
  `
  dialog.showModal()

  const distributionEl = dialog.querySelector('.dish-distribution')
  const box = dialog.querySelector('.dish-reviews')
  const sortEl = dialog.querySelector('.dish-review-sort')
  const moreBtn = dialog.querySelector('.dish-more')
  let page = 0
  let request = 0

  const showError = (err) => {
    box.insertAdjacentHTML('beforeend', '<p class="error" role="alert"></p>')
    showCopy(box.lastElementChild, apiFeedback(err, ['Không tải được đánh giá', 'Could not load reviews']))
  }

  async function loadPage(reset) {
    const mine = ++request
    if (reset) page = 0
    moreBtn.disabled = true
    try {
      const result = await api(
        `/menu/items/${item.id}/reviews?sort=${sortEl.value}&page=${page}&size=${PAGE_SIZE}`,
        { anonymous: true },
      )
      if (mine !== request || !dialog.open) return
      if (reset) box.innerHTML = ''
      if (!result.total) {
        box.innerHTML = `<p class="muted">${copy('Chưa có đánh giá nào cho món này.', 'No reviews for this dish yet.')}</p>`
      } else {
        box.insertAdjacentHTML('beforeend', result.items.map(reviewHtml).join(''))
      }
      sortEl.hidden = result.total < 2
      moreBtn.hidden = !result.hasMore
      page += 1
    } catch (err) {
      if (mine !== request) return
      if (reset) box.innerHTML = ''
      showError(err)
    } finally {
      moreBtn.disabled = false
    }
  }

  sortEl.addEventListener('change', () => void loadPage(true))
  moreBtn.addEventListener('click', () => void loadPage(false))

  api(`/menu/items/${item.id}/rating`, { anonymous: true })
    .then((detail) => {
      if (detail.count) distributionEl.innerHTML = distributionHtml(detail)
    })
    .catch(() => {})
  await loadPage(true)
}
