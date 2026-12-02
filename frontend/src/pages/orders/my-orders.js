import { apiFeedback } from '../../feedback.js'
import { statusCopy } from '../../status.js'
import { showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireCustomer } from '../auth/requireCustomer.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, moneyCopy, dateTimeCopy } from '../../utils.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const loadingEl = document.querySelector('#loading')
const listEl = document.querySelector('#order-list')

await requireCustomer()

try {
  const rows = await api('/orders/my')
  loadingEl.hidden = true
  if (!rows.length) {
    listEl.innerHTML = '<p class="muted" data-en="No orders yet. Reserve a table, check in with staff and order from the menu.">Chưa có đơn nào. Đặt bàn, nhờ nhân viên check-in khi tới, rồi gọi món từ Thực đơn.</p>'
  } else {
    for (const order of rows) {
      const card = document.createElement('article')
      card.className = 'order-card'
      const lines = (order.items || [])
        .map(
          (i) =>
            `<li>${escapeHtml(i.itemName)} × ${i.quantity} · ${moneyCopy(i.unitPrice)}</li>`,
        )
        .join('')
      card.innerHTML = `
        <div class="order-card-head">
          <strong>${escapeHtml(order.orderNumber)}</strong>
          <span class="badge">${statusCopy(order.status)}</span>
        </div>
        <p class="muted">${escapeHtml(order.tableCode || '—')} · ${dateTimeCopy(order.createdAt)} · ${moneyCopy(order.totalAmount)}</p>
        <ul class="order-lines">${lines}</ul>
      `
      listEl.append(card)
    }
  }
} catch (err) {
  loadingEl.hidden = true
  errorEl.hidden = false
  showCopy(errorEl, apiFeedback(err, ["Không tải được đơn", "Could not load your orders"]))
}
