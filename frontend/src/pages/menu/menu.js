import { apiFeedback } from '../../feedback.js'
import { setCopy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { hasAnyRole } from '../../auth.js'
import { addToCart } from '../../cart.js'
import { CART_ROLES, mountAppNav } from '../../nav.js'
import { escapeHtml, money, sendErrorText, sendIdempotent, moneyCopy } from '../../utils.js'
import { bindOrderContext } from '../orders/order-context.js'
import '../../effects.js'

const me = await mountAppNav()

const loadingEl = document.getElementById('menu-loading')
const errorEl = document.getElementById('menu-error')
const okEl = document.getElementById('menu-ok')
const hintEl = document.getElementById('order-hint')
const subEl = document.getElementById('menu-sub')
const filtersEl = document.getElementById('menu-filters')
const listEl = document.getElementById('menu-list')
const gotoCart = document.getElementById('goto-cart')
const contextRetry = document.getElementById('order-context-retry')

let catalog = { categories: [], items: [] }
let activeCategoryId = null
/** @type {{ reservationId:number, tableId:number, tableCode:string, tableSessionId:number } | null} */
let orderContext = null
/** Khách / ADMIN đã đăng nhập mới có Thêm giỏ, Đặt ngay; STAFF/KITCHEN chỉ xem. */
const loggedIn = me != null && hasAnyRole(me, CART_ROLES)
let categoryMotion
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
reducedMotion.addEventListener('change', ({ matches }) => {
  if (matches) categoryMotion?.cancel()
})

function showError(message) {
  showCopy(errorEl, message)
  errorEl.hidden = false
  okEl.hidden = true
}

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

function canOrder() {
  return orderContext != null
}

function renderFilters() {
  for (const category of [{ id: null }, ...catalog.categories]) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'chip'
    btn.setAttribute('aria-controls', 'menu-list')
    btn.setAttribute('aria-pressed', String(activeCategoryId === category.id))
    if (category.id == null) setCopy(btn, 'Tất cả', 'All')
    else btn.textContent = category.name
    btn.addEventListener('click', () => {
      if (activeCategoryId === category.id) return
      filtersEl.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false')
      btn.setAttribute('aria-pressed', 'true')
      activeCategoryId = category.id
      renderList()
      categoryMotion?.cancel()
      if (!reducedMotion.matches) {
        categoryMotion = listEl.animate([
          { opacity: 0, transform: 'translateX(-100px)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 500, easing: 'ease-in-out' })
      }
    })
    filtersEl.append(btn)
  }
  filtersEl.hidden = false
}

function itemActions(item) {
  if (!loggedIn) return ''
  const add = `<button type="button" class="btn-add" data-cart="${item.id}"
      data-name="${escapeHtml(item.name)}" data-price="${item.price}" data-en="Add to cart">Thêm giỏ</button>`
  const orderNow = canOrder()
    ? `<button type="button" class="btn-add btn-order-now" data-order="${item.id}"
        data-name="${escapeHtml(item.name)}" data-price="${item.price}" data-en="Order now">Đặt ngay</button>`
    : ''
  return `<div class="menu-item-actions">${add}${orderNow}</div>`
}

function renderList() {
  listEl.innerHTML = ''
  listEl.hidden = false

  const items =
    activeCategoryId == null
      ? catalog.items
      : catalog.items.filter((item) => item.categoryId === activeCategoryId)

  if (items.length === 0) {
    const empty = document.createElement('p')
    empty.className = 'muted'
    setCopy(empty, "Không có món trong mục này.", "No dishes in this category.")
    listEl.append(empty)
    return
  }

  for (const item of items) {
    const row = document.createElement('article')
    row.className = 'menu-item'
    const img = item.imageUrl
      ? `<img class="menu-thumb" src="${escapeHtml(item.imageUrl)}" alt="" loading="lazy" />`
      : ``
    row.innerHTML = `
      ${img}
      <div class="menu-item-body">
        <h2>${escapeHtml(item.name)}</h2>
        <p class="muted">${escapeHtml(item.categoryName || '')}</p>
        <p class="muted">${escapeHtml(item.description || '')}</p>
        ${itemActions(item)}
      </div>
      <p class="price">${moneyCopy(item.price)}</p>
    `
    listEl.append(row)
  }
}

function payloadFromBtn(btn) {
  return {
    id: Number(btn.getAttribute('data-cart') || btn.getAttribute('data-order')),
    name: btn.getAttribute('data-name'),
    price: Number(btn.getAttribute('data-price')),
    quantity: 1,
  }
}

listEl.addEventListener('click', async (event) => {
  const cartBtn = event.target.closest?.('[data-cart]')
  const orderBtn = event.target.closest?.('[data-order]')
  if (cartBtn) {
    if (!loggedIn) {
      flash(["Đăng nhập để thêm giỏ", "Sign in to add dishes to your cart"], true)
      return
    }
    addToCart(payloadFromBtn(cartBtn))
    const dish = cartBtn.getAttribute('data-name')
    flash([`Đã thêm «${dish}» vào giỏ`, `Added “${dish}” to your cart`], false)
    return
  }
  if (orderBtn) {
    if (!canOrder()) {
      flash(["Chưa check-in — chỉ thêm giỏ được, hoặc chờ staff check-in", "You can add dishes to the cart. Check in with staff to order."], true)
      return
    }
    const item = payloadFromBtn(orderBtn)
    orderBtn.disabled = true
    try {
      const body = JSON.stringify({
        items: [{ menuItemId: item.id, quantity: 1 }],
        customerNote: null,
        discountCode: null,
      })
      const order = await sendIdempotent(`order-now:${item.id}`, body, (key) =>
        api('/orders', { method: 'POST', headers: { 'Idempotency-Key': key }, body }),
      )
      flash([`Đã đặt ngay ${order.orderNumber} · ${money(order.totalAmount, 'vi-VN')}`,
        `Placed ${order.orderNumber} · ${money(order.totalAmount, 'en-US')}`], false)
    } catch (err) {
      flash(sendErrorText(err, ["Đặt ngay thất bại", "Could not place the order"]), true)
    } finally {
      orderBtn.disabled = false
    }
  }
})

if (loggedIn) {
  gotoCart.hidden = Boolean(document.querySelector('.app-nav-cart-header'))
  bindOrderContext(hintEl, contextRetry, {
    waiting: ['Bạn có thể thêm món vào giỏ. Hãy báo nhân viên nhận bàn để đặt món.', 'You can add dishes to your cart. Check in with staff to place an order.'],
    onReady(context) {
      orderContext = context
      setCopy(subEl, `Gọi món · bàn ${context.tableCode}`, `Order food · table ${context.tableCode}`)
      if (!listEl.hidden) renderList()
      return ['Thêm món vào giỏ hoặc đặt ngay từng món.', 'Add dishes to your cart or order a dish immediately.']
    },
  })
} else {
  hintEl.hidden = false
  showCopy(hintEl, me
    ? ['Tài khoản nhân viên có thể xem thực đơn.', 'Staff accounts can browse the menu.']
    : ['Đăng nhập để thêm món vào giỏ. Nhận bàn để gọi món.', 'Sign in to add dishes to your cart. Check in to order.'])
}

async function load() {
  try {
    catalog = await api('/menu')
    loadingEl.hidden = true
    renderFilters()
    renderList()
  } catch (err) {
    loadingEl.hidden = true
    showError(apiFeedback(err, ["Không tải được thực đơn", "Could not load the menu"]))
  }
}

load()
