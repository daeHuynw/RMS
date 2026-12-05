import { apiFeedback } from '../../feedback.js'
import { statusCopy } from '../../status.js'
import { copy, showCopy } from '../../localize.js'
import { menuEnglish } from '../../menu-copy.js'
import { api, apiBlob } from '../../api.js'
import { requireCustomer } from '../auth/requireCustomer.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, moneyCopy, dateTimeCopy } from '../../utils.js'
import { mountReviewButtons, reviewControl } from './review-form.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const loadingEl = document.querySelector('#loading')
const listEl = document.querySelector('#order-list')

await requireCustomer({ loginRedirect: '/login.html?next=orders' })

try {
  const [rows, reviewable] = await Promise.all([
    api('/orders/my'),
    api('/reviews/reviewable').catch(() => []),
  ])
  const canReview = new Set(reviewable.map((r) => `${r.orderId}:${r.menuItemId}`))
  loadingEl.hidden = true
  if (!rows.length) {
    listEl.innerHTML = '<p class="muted" data-en="No orders yet. Reserve a table, check in with staff and order from the menu.">Chưa có đơn nào. Đặt bàn, nhờ nhân viên check-in khi tới, rồi gọi món từ Thực đơn.</p>'
  } else {
    for (const order of rows) {
      const card = document.createElement('article')
      card.className = 'order-card'
      card.id = `order-${order.id}`
      card.tabIndex = -1
      const lines = (order.items || [])
        .map(
          (i) =>
            `<li>${copy(i.itemName, menuEnglish(i.itemName))} × ${i.quantity} · ${moneyCopy(i.unitPrice)}${reviewControl(order, i, canReview)}</li>`,
        )
        .join('')
      card.innerHTML = `
        <div class="order-card-head">
          <strong>${escapeHtml(order.orderNumber)}</strong>
          <span class="badge">${statusCopy(order.status)}</span>
        </div>
        <p class="muted">${escapeHtml(order.tableCode || '—')} · ${dateTimeCopy(order.createdAt)} · ${moneyCopy(order.totalAmount)}</p>
        <ul class="order-lines">${lines}</ul>
        ${order.status === 'COMPLETED' ? `<button type="button" class="btn-secondary" data-invoice="${escapeHtml(order.id)}" data-en="Download invoice (PDF)">Tải hóa đơn (PDF)</button>
        <p class="error" role="alert" hidden></p>` : ''}
      `
      listEl.append(card)
    }
    mountReviewButtons(listEl)
    const current = document.getElementById(location.hash.slice(1))
    if (current?.classList.contains('order-card')) current.focus()
  }
} catch (err) {
  loadingEl.hidden = true
  errorEl.hidden = false
  showCopy(errorEl, apiFeedback(err, ["Không tải được đơn", "Could not load your orders"]))
}

listEl.addEventListener('click', async ({ target }) => {
  const button = target.closest('button[data-invoice]')
  if (!button || button.disabled) return
  const feedback = button.nextElementSibling
  feedback.hidden = true
  button.disabled = true
  try {
    const invoice = await api(`/invoices/by-order/${button.dataset.invoice}`)
    const pdf = await apiBlob(`/invoices/${invoice.id}/pdf`)
    const url = URL.createObjectURL(pdf)
    const link = document.createElement('a')
    link.href = url
    link.download = `${invoice.invoiceNumber}.pdf`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (err) {
    feedback.hidden = false
    showCopy(feedback, err.status === 404
      ? ['Hóa đơn chưa được phát hành.', 'The invoice has not been issued yet.']
      : apiFeedback(err, ['Không tải được hóa đơn.', 'Could not download the invoice.']))
  } finally {
    button.disabled = false
  }
})
