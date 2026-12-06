import { statusNames } from '../../status.js'
import { copy, setCopy, showCopy } from '../../localize.js'
import { menuEnglish } from '../../menu-copy.js'
import { api } from '../../api.js'
import { CART_ROLES, mountAppNav } from '../../nav.js'
import { getCart, removeFromCart, removeOrderedItems, setCartQty } from '../../cart.js'
import { requireRoles } from '../../auth.js'
import { escapeHtml, money, sendErrorText, sendIdempotent, moneyCopy } from '../../utils.js'
import { bindOrderContext } from '../orders/order-context.js'

await mountAppNav()
await requireRoles(CART_ROLES, { loginRedirect: '/login.html?next=cart' })

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const hintEl = document.querySelector('#hint')
const subEl = document.querySelector('#cart-sub')
const listEl = document.querySelector('#cart-items')
const checkoutEl = document.querySelector('#checkout')
const noteEl = document.querySelector('#customerNote')
const discountEl = document.querySelector('#discountCode')
const placeBtn = document.querySelector('#place-order')
const lastOrderEl = document.querySelector('#last-order')
const confirmation = document.querySelector('#order-confirmation')
const viewOrder = document.querySelector('#view-last-order')
const contextRetry = document.querySelector('#order-context-retry')

/** @type {{ tableCode:string, tableSessionId:number } | null} */
let orderContext = null

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

function render() {
  const items = getCart()
  listEl.innerHTML = ''
  if (!items.length) {
    listEl.innerHTML = '<p class="muted"><span data-en="Your cart is empty. Browse the">Giỏ trống. Vào</span> <a href="/menu.html" data-en="menu">thực đơn</a> <span data-en="to add dishes.">thêm món.</span></p>'
    checkoutEl.hidden = true
    return
  }

  let total = 0
  for (const item of items) {
    total += Number(item.price) * Number(item.quantity)
    const english = menuEnglish(item.name)
    const name = escapeHtml(item.name)
    const englishName = escapeHtml(english)
    const row = document.createElement('div')
    row.className = 'cart-row'
    row.innerHTML = `
      <div>
        <strong>${copy(item.name, english)}</strong>
        <span class="muted"> · ${moneyCopy(item.price)}</span>
      </div>
      <div class="cart-qty">
        <button type="button" data-dec="${item.id}" aria-label="Giảm số lượng ${name}" data-en-label="Decrease quantity of ${englishName}">−</button>
        <span>${item.quantity}</span>
        <button type="button" data-inc="${item.id}" aria-label="Tăng số lượng ${name}" data-en-label="Increase quantity of ${englishName}">+</button>
        <button type="button" class="btn-secondary" data-rm="${item.id}" aria-label="Xóa ${name}" data-en-label="Remove ${englishName}" data-en="Remove">Xóa</button>
      </div>
    `
    listEl.append(row)
  }
  const sum = document.createElement('p')
  sum.innerHTML = `<strong>${copy('Tạm tính:', 'Subtotal:')} ${moneyCopy(total)}</strong>`
  listEl.append(sum)
  checkoutEl.hidden = false
}

listEl.addEventListener('click', (event) => {
  const btn = event.target.closest?.('button')
  if (!btn) return
  const action = ['data-inc', 'data-dec', 'data-rm'].find((attribute) => btn.hasAttribute(attribute))
  if (!action) return
  const id = Number(btn.getAttribute(action))
  if (!id) return
  const items = getCart()
  const item = items.find((i) => i.id === id)
  if (!item) return
  if (btn.hasAttribute('data-rm')) removeFromCart(id)
  else if (btn.hasAttribute('data-inc')) setCartQty(id, item.quantity + 1)
  else if (btn.hasAttribute('data-dec')) setCartQty(id, item.quantity - 1)
  render()
  const nextFocus = listEl.querySelector(`[${action}="${id}"]`) || listEl.querySelector('button, a') || document.querySelector('h1')
  nextFocus.focus({ preventScroll: true })
})

placeBtn.addEventListener('click', async () => {
  const items = getCart()
  if (!items.length) {
    flash(["Giỏ trống", "Your cart is empty"], true)
    return
  }
  if (!orderContext) return
  placeBtn.disabled = true
  const body = JSON.stringify({
    items: items.map((i) => ({ menuItemId: i.id, quantity: i.quantity })),
    customerNote: noteEl.value.trim() || null,
    discountCode: discountEl.value.trim() || null,
  })
  try {
    const order = await sendIdempotent('cart', body, (key) =>
      api('/orders', { method: 'POST', headers: { 'Idempotency-Key': key }, body }),
    )
    removeOrderedItems(items)
    render()
    flash([`Đã đặt ${order.orderNumber}`, `Placed ${order.orderNumber}`], false)
    confirmation.hidden = false
    const [statusVi, statusEn] = statusNames(order.status)
    const table = order.tableCode || orderContext.tableCode
    setCopy(lastOrderEl, `${order.orderNumber} · Bàn ${table} · ${statusVi} · ${money(order.totalAmount, 'vi-VN')}`,
      `${order.orderNumber} · Table ${table} · ${statusEn} · ${money(order.totalAmount, 'en-US')}`)
    viewOrder.href = order.id ? `/my-orders.html#order-${encodeURIComponent(order.id)}` : '/my-orders.html'
    lastOrderEl.focus()
  } catch (err) {
    flash(sendErrorText(err, ["Đặt món thất bại", "Could not place the order"]), true)
  } finally {
    placeBtn.disabled = false
  }
})

render()
bindOrderContext(hintEl, contextRetry, {
  waiting: ['Giỏ vẫn giữ món. Hãy báo nhân viên nhận bàn để đặt món.', 'Your cart is saved. You can place your order after staff check-in.'],
  onReady(context) {
    orderContext = context
    placeBtn.disabled = false
    setCopy(subEl, `Bàn ${context.tableCode} · sẵn sàng đặt`, `Table ${context.tableCode} · ready to order`)
    return ['Chỉnh số lượng rồi bấm Đặt món.', 'Adjust quantities and select Place order.']
  },
})
