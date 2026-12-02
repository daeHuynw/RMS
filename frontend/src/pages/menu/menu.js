import { apiFeedback } from '../../feedback.js'
import { setCopy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { hasAnyRole } from '../../auth.js'
import { addToCart } from '../../cart.js'
import { CART_ROLES, mountAppNav } from '../../nav.js'
import { escapeHtml, money, sendErrorText, sendIdempotent, moneyCopy } from '../../utils.js'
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

let catalog = { categories: [], items: [] }
let activeCategoryId = null
/** @type {{ reservationId:number, tableId:number, tableCode:string, tableSessionId:number } | null} */
let orderContext = null
/** Khách / ADMIN đã đăng nhập mới có Thêm giỏ, Đặt ngay; STAFF/KITCHEN chỉ xem. */
let loggedIn = false
let categoryMotion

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
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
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

function render() {
  renderFilters()
  renderList()
  gotoCart.hidden = !loggedIn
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

async function loadContext() {
  loggedIn = me != null && hasAnyRole(me, CART_ROLES)
  if (!loggedIn) {
    hintEl.hidden = false
    showCopy(hintEl, me
      ? ['Tài khoản nhân viên có thể xem thực đơn.', 'Staff accounts can browse the menu.']
      : ['Đăng nhập để thêm món vào giỏ. Nhận bàn để gọi món.', 'Sign in to add dishes to your cart. Check in to order.'])
    return
  }
  try {
    orderContext = await api('/orders/context')
    setCopy(subEl, `Gọi món · bàn ${orderContext.tableCode}`, `Order food · table ${orderContext.tableCode}`)
    hintEl.hidden = false
    setCopy(hintEl, "Thêm giỏ (rồi mở Giỏ trên nav để đặt) hoặc Đặt ngay từng món.", "Add dishes to your cart or order a dish immediately.")
  } catch {
    orderContext = null
    hintEl.hidden = false
    setCopy(hintEl, "Đã đăng nhập: có thể Thêm giỏ. Đặt món sau khi staff check-in (Đặt bàn → Gọi món).", "You can add dishes to your cart. Check in with staff to place an order.")
  }
}

async function load() {
  try {
    await loadContext()
    catalog = await api('/menu')
    loadingEl.hidden = true
    render()
  } catch (err) {
    loadingEl.hidden = true
    showError(apiFeedback(err, ["Không tải được thực đơn", "Could not load the menu"]))
  }
}

load()
