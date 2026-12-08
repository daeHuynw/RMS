import { statusCopy, statusNames } from '../../status.js'
import { copy, setCopy, showCopy } from '../../localize.js'
import { api, apiBlob } from '../../api.js'
import { requireStaff } from '../staff/requireStaff.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, money, sendErrorText, sendIdempotent, moneyCopy, dateTimeCopy } from '../../utils.js'
import { createListControls, highlight } from '../../list-controls.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const loadingEl = document.querySelector('#loading')
const listEl = document.querySelector('#order-list')
const form = document.querySelector('#create-form')
const sessionSelect = document.querySelector('#sessionId')
const itemRowsEl = document.querySelector('#item-rows')
const addRowBtn = document.querySelector('#add-item-row')

/** Món đang bán, nạp một lần từ /menu cho các ô chọn món. */
let menuItems = []

const PAY_METHODS = ['CASH', 'BANK_TRANSFER']

// Staff chỉ bấm hai bước: xác nhận đơn và mang ra. IN_PROGRESS / READY do bếp quyết định
// (bếp bắt đầu món đầu tiên → IN_PROGRESS, mọi món xong → READY); backend từ chối nếu gửi tay.
const NEXT = {
  PENDING: 'CONFIRMED',
  READY: 'SERVED',
}

const WAITING_FOR_KITCHEN = {
  CONFIRMED: ['Đã gửi bếp — chờ bếp bắt đầu', 'Sent to kitchen. Awaiting preparation.'],
  IN_PROGRESS: ['Bếp đang chế biến. Đơn sẵn sàng khi mọi món xong.', 'The order will be ready when the kitchen finishes all dishes.'],
}

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

async function loadSessionsAndMenu() {
  const [sessions, catalog] = await Promise.all([
    api('/staff/sessions/open'),
    api('/menu'),
  ])
  sessionSelect.innerHTML = ''
  if (!sessions.length) {
    sessionSelect.innerHTML = '<option value="" data-en="No open table sessions">Không có phiên OPEN</option>'
  } else {
    for (const s of sessions) {
      const opt = document.createElement('option')
      opt.value = s.id
      setCopy(opt, `${s.tableCode} · phiên #${s.id}`, `${s.tableCode} · session #${s.id}`)
      sessionSelect.append(opt)
    }
  }
  menuItems = catalog.items || []
  resetItemRows()
}

// Mỗi dòng: chọn món + số lượng + nút xoá. Luôn còn ít nhất một dòng.
function addItemRow() {
  const row = document.createElement('div')
  row.className = 'item-row'
  const options = menuItems
    .map((item) => `<option value="${item.id}" data-en="${escapeHtml(item.name)} · ${money(item.price, 'en-US')}">${escapeHtml(item.name)} · ${money(item.price, 'vi-VN')}</option>`)
    .join('')
  row.innerHTML = `
    <select data-item-select required aria-label="Món" data-en-label="Dish">${options}</select>
    <input data-item-qty type="number" min="1" max="99" value="1" required aria-label="Số lượng" data-en-label="Quantity" />
    <button type="button" class="btn-secondary" data-remove-row data-en="Remove">Xoá</button>
  `
  itemRowsEl.append(row)
}

function resetItemRows() {
  itemRowsEl.innerHTML = ''
  addItemRow()
}

/** Gộp các dòng trùng món thành một (bếp nhận một dòng "Pepsi × 3" thay vì ba dòng). */
function collectItems() {
  const byId = new Map()
  for (const row of itemRowsEl.querySelectorAll('.item-row')) {
    const id = Number(row.querySelector('[data-item-select]').value)
    const qty = Number(row.querySelector('[data-item-qty]').value)
    if (!id || !qty) continue
    byId.set(id, (byId.get(id) || 0) + qty)
  }
  return [...byId].map(([menuItemId, quantity]) => ({ menuItemId, quantity }))
}

addRowBtn.addEventListener('click', addItemRow)

itemRowsEl.addEventListener('click', (event) => {
  const btn = event.target.closest?.('[data-remove-row]')
  if (!btn) return
  btn.closest('.item-row').remove()
  if (!itemRowsEl.querySelector('.item-row')) addItemRow()
})

function payBox(order) {
  const options = PAY_METHODS
    .map((value) => {
      const [vi, en] = statusNames(value)
      return `<option value="${value}" data-en="${en}">${vi}</option>`
    })
    .join('')
  return `
    <span class="pay-box">
      <select data-pay-method="${order.id}" aria-label="Cách thu" data-en-label="Payment method">${options}</select>
      <input data-pay-ref="${order.id}" maxlength="120" placeholder="Mã giao dịch (tuỳ chọn)" data-en-placeholder="Transaction reference (optional)" hidden />
      <button type="button" data-pay="${order.id}" data-amount="${order.totalAmount}">${copy('Thu', 'Collect')} ${moneyCopy(order.totalAmount)}</button>
    </span>
  `
}

function renderOrders(page, query) {
  listEl.innerHTML = ''
  loadingEl.hidden = true
  if (!page.items.length) {
    listEl.innerHTML = `<p class="muted">${copy('Không có đơn nào khớp bộ lọc.', 'No orders match the filters.')}</p>`
    return
  }
  for (const order of page.items) {
    const card = document.createElement('article')
    card.className = 'order-card'
    const next = NEXT[order.status]
    const canCancel = order.status === 'PENDING' || order.status === 'CONFIRMED'
    const canPay = order.status === 'SERVED'
    const canInvoice = order.status === 'COMPLETED'
    const lines = (order.items || [])
      .map((i) => `<li>${escapeHtml(i.itemName)} × ${i.quantity}</li>`)
      .join('')
    card.innerHTML = `
      <div class="order-card-head">
        <strong>${highlight(order.orderNumber, query)}</strong>
        <span class="badge">${statusCopy(order.status)}</span>
      </div>
      <p class="muted">${escapeHtml(order.tableCode || '—')} · ${order.customerName ? `${highlight(order.customerName, query)} · ` : ''}${dateTimeCopy(order.createdAt)} · ${moneyCopy(order.totalAmount)}</p>
      <ul class="order-lines">${lines}</ul>
      <div class="admin-actions">
        ${next ? `<button type="button" data-status="${order.id}" data-next="${next}">${statusCopy(next)}</button>` : ''}
        ${WAITING_FOR_KITCHEN[order.status] ? `<span class="muted">${copy(...WAITING_FOR_KITCHEN[order.status])}</span>` : ''}
        ${canPay ? payBox(order) : ''}
        ${canInvoice ? `<button type="button" class="btn-secondary" data-invoice="${order.id}" data-en="Invoice PDF">Hóa đơn PDF</button>` : ''}
        ${canCancel ? `<button type="button" class="btn-danger" data-cancel="${order.id}" data-en="Cancel">Hủy</button>` : ''}
      </div>
    `
    listEl.append(card)
  }
}

const orderList = createListControls({
  form: document.querySelector('#order-filters'),
  pager: document.querySelector('#order-pager'),
  storageKey: 'rms.filters.staff-orders',
  fetchPage: (params) => api(`/staff/orders?${params}`),
  render: renderOrders,
  onError: (err) => {
    loadingEl.hidden = true
    flash(sendErrorText(err, ['Không tải được danh sách đơn', 'Could not load orders']), true)
  },
})

/** Tải lại trang đơn hiện tại (giữ bộ lọc và số trang) sau mỗi thao tác. */
function loadOrders() {
  return orderList.reload()
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const items = collectItems()
  if (!items.length) {
    flash(["Chọn ít nhất một món", "Select at least one dish"], true)
    return
  }
  const submitBtn = form.querySelector('button[type="submit"]')
  submitBtn.disabled = true
  const body = JSON.stringify({
    tableSessionId: Number(form.sessionId.value),
    items,
    customerNote: form.customerNote.value.trim() || null,
    discountCode: form.discountCode.value.trim() || null,
  })
  try {
    const order = await sendIdempotent('staff-create', body, (key) =>
      api('/staff/orders', { method: 'POST', headers: { 'Idempotency-Key': key }, body }),
    )
    flash([`Đã tạo ${order.orderNumber} · ${money(order.totalAmount, 'vi-VN')}`,
      `Created ${order.orderNumber} · ${money(order.totalAmount, 'en-US')}`], false)
    resetItemRows()
    form.customerNote.value = ''
    form.discountCode.value = ''
    await loadOrders()
  } catch (err) {
    flash(sendErrorText(err, ["Tạo đơn thất bại", "Could not create the order"]), true)
  } finally {
    submitBtn.disabled = false
  }
})

// Chọn "Chuyển khoản" mới hiện ô mã giao dịch.
listEl.addEventListener('change', (event) => {
  const orderId = event.target.getAttribute?.('data-pay-method')
  if (!orderId) return
  const refInput = listEl.querySelector(`[data-pay-ref="${orderId}"]`)
  refInput.hidden = event.target.value !== 'BANK_TRANSFER'
})

listEl.addEventListener('click', async (event) => {
  const action = event.target.closest?.('button')
  if (!action) return
  const statusId = action.getAttribute('data-status')
  const next = action.getAttribute('data-next')
  const cancelId = action.getAttribute('data-cancel')
  const payId = action.getAttribute('data-pay')
  const amount = action.getAttribute('data-amount')
  const invoiceOrderId = action.getAttribute('data-invoice')
  try {
    if (statusId && next) {
      await api(`/staff/orders/${statusId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      })
      const [vi, en] = statusNames(next)
      flash([`Đã chuyển sang ${vi}`, `Changed to ${en}`], false)
      await loadOrders()
      return
    }
    if (cancelId) {
      await api(`/staff/orders/${cancelId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by staff' }),
      })
      flash(["Đã hủy đơn", "Order cancelled"], false)
      await loadOrders()
      return
    }
    if (payId) {
      const method = listEl.querySelector(`[data-pay-method="${payId}"]`).value
      const reference = method === 'BANK_TRANSFER'
        ? listEl.querySelector(`[data-pay-ref="${payId}"]`).value.trim() || null
        : null
      const body = JSON.stringify({ amount: Number(amount), method, reference })
      action.disabled = true
      try {
        const payment = await sendIdempotent(`pay:${payId}`, body, (key) =>
          api(`/staff/orders/${payId}/payments`, {
            method: 'POST',
            headers: { 'Idempotency-Key': key },
            body,
          }),
        )
        const [vi, en] = statusNames(method)
        flash([`Đã thu ${money(payment.amount, 'vi-VN')} (${vi}) · HĐ ${payment.invoiceNumber}`,
          `Collected ${money(payment.amount, 'en-US')} (${en}) · Invoice ${payment.invoiceNumber}`], false)
        await loadOrders()
      } finally {
        action.disabled = false
      }
      return
    }
    if (invoiceOrderId) {
      const invoice = await api(`/invoices/by-order/${invoiceOrderId}`)
      const blob = await apiBlob(`/invoices/${invoice.id}/pdf`)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${invoice.invoiceNumber}.pdf`
      a.click()
      URL.revokeObjectURL(url)
      flash([`Đã tải ${invoice.invoiceNumber}.pdf`, `Downloaded ${invoice.invoiceNumber}.pdf`], false)
    }
  } catch (err) {
    flash(sendErrorText(err, ["Thao tác thất bại", "Could not complete the action"]), true)
  }
})

await requireStaff()
await loadSessionsAndMenu()
await loadOrders()
