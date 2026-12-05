import { apiFeedback } from '../../feedback.js'
import { copy, setCopy, showCopy } from '../../localize.js'
import { menuEnglish } from '../../menu-copy.js'
import { api } from '../../api.js'
import { hasAnyRole } from '../../auth.js'
import { addToCart } from '../../cart.js'
import { CART_ROLES, mountAppNav } from '../../nav.js'
import { escapeHtml, money, sendErrorText, sendIdempotent, moneyCopy } from '../../utils.js'
import { bindOrderContext } from '../orders/order-context.js'
import { bindMenuScroll } from './menu-scroll.js'
import { createMenuStage } from './menu-stage.js'
import { loadRatings, openDishDialog, ratingBadge } from './reviews.js'
import '../../effects.js'

const account = mountAppNav()

const loadingEl = document.getElementById('menu-loading')
const retryMenu = document.getElementById('menu-retry')
const errorEl = document.getElementById('menu-error')
const actionErrorEl = document.getElementById('menu-action-error')
const feedbackEl = document.getElementById('menu-feedback')
const okEl = document.getElementById('menu-ok')
const hintEl = document.getElementById('order-hint')
const subEl = document.getElementById('menu-sub')
const filtersEl = document.getElementById('menu-filters')
const scrollport = document.getElementById('menu-scrollport')
const listEl = document.getElementById('menu-list')
const gotoCart = document.getElementById('goto-cart')
const contextRetry = document.getElementById('order-context-retry')
const layoutEl = document.getElementById('menu-layout')
const stageEl = document.getElementById('menu-stage')
const toolbarEl = document.getElementById('menu-toolbar')
const searchEl = document.getElementById('menu-search')
const minPriceEl = document.getElementById('menu-min-price')
const maxPriceEl = document.getElementById('menu-max-price')
const sortEl = document.getElementById('menu-sort')

let stepCategory
let feedbackTimer
let lastAction
let ratings = new Map()
const itemsById = new Map()
/** @type {{ reservationId:number, tableId:number, tableCode:string, tableSessionId:number } | null} */
let orderContext = null
/** Khách / ADMIN đã đăng nhập mới có Thêm giỏ, Đặt ngay; STAFF/KITCHEN chỉ xem. */
let loggedIn = false
let menuItems = []
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const stage = createMenuStage(stageEl.querySelector('.menu-stage-visual'), reducedMotion)
const nav = document.querySelector('#app-nav')
const navSize = new ResizeObserver(() => {
  if (nav.offsetHeight) document.body.style.setProperty('--menu-top', `${nav.offsetHeight}px`)
})
navSize.observe(nav)

feedbackEl.querySelector('button').addEventListener('click', () => {
  feedbackEl.hidden = true
  lastAction?.focus({ preventScroll: true })
})

function flash(message, isError) {
  clearTimeout(feedbackTimer)
  feedbackEl.hidden = false
  actionErrorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? actionErrorEl : okEl, message)
  if (!isError) feedbackTimer = setTimeout(() => {
    if (!feedbackEl.contains(document.activeElement)) feedbackEl.hidden = true
  }, 6000)
}

function canOrder() {
  return orderContext != null
}

function renderCatalog(catalog) {
  menuItems = catalog.items
  layoutEl.classList.toggle('menu-layout-with-photos', menuItems.some((item) => item.imageUrl))
  const categories = catalog.categories.map((category) => ({ ...category, items: [] }))
  const byId = new Map(categories.map((category) => [category.id, category]))
  const otherItems = []
  for (const item of catalog.items) {
    const items = byId.get(item.categoryId)?.items ?? otherItems
    items.push(item)
  }
  if (otherItems.length) categories.push({ items: otherItems })

  const all = document.createElement('button')
  all.type = 'button'
  all.setAttribute('aria-pressed', 'true')
  all.setAttribute('aria-controls', listEl.id)
  setCopy(all, 'Tất cả', 'All')
  filtersEl.replaceChildren(all)

  const sections = categories.map((category, index) => {
    const section = document.createElement('section')
    section.className = 'menu-section'
    section.id = `menu-category-${index + 1}`
    const heading = document.createElement('h2')
    heading.id = `${section.id}-title`
    section.setAttribute('aria-labelledby', heading.id)
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-controls', section.id)
    button.setAttribute('aria-pressed', 'false')
    const name = category.name || 'Món khác'
    const english = category.name ? menuEnglish(name) : 'Other dishes'
    if (category.name) {
      button.title = name
      button.dataset.enTitle = english
    }
    setCopy(button, name, english)
    setCopy(heading, name, english)
    section.append(heading)
    if (category.description) {
      const description = document.createElement('p')
      description.className = 'muted menu-category-description'
      setCopy(description, category.description, menuEnglish(category.description))
      section.append(description)
    }
    renderItems(section, category.items)
    filtersEl.append(button)
    return section
  })
  listEl.replaceChildren(...sections)
  if (!sections.length) renderItems(listEl, [])
  layoutEl.hidden = false
  stepCategory = bindMenuScroll({
    filters: filtersEl, scrollport, sections, stage, reducedMotion,
    images: [undefined, ...categories.map(({ items }) => items.find((item) => item.imageUrl)?.imageUrl)],
  })
}

let swipe
stageEl.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !event.isPrimary) return
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY }
})
stageEl.addEventListener('pointercancel', () => { swipe = undefined })
stageEl.addEventListener('pointerup', (event) => {
  if (swipe?.id !== event.pointerId) return
  const x = event.clientX - swipe.x
  const y = event.clientY - swipe.y
  swipe = undefined
  if (Math.abs(x) >= 48 && Math.abs(x) > Math.abs(y) * 1.4) stepCategory?.(-Math.sign(x))
})

function itemActions(item) {
  if (!loggedIn) return ''
  const add = `<button type="button" class="btn-add" data-cart="${item.id}"
      data-name="${escapeHtml(item.name)}" data-price="${item.price}" data-en="Add to cart">Thêm giỏ</button>`
  const orderNow = canOrder() ? orderAction(item) : ''
  return `<div class="menu-item-actions">${add}${orderNow}</div>`
}

function orderAction(item) {
  return `<button type="button" class="btn-add btn-order-now" data-order="${item.id}"
        data-name="${escapeHtml(item.name)}" data-price="${item.price}" data-en="Order now">Đặt ngay</button>`
}

function renderItems(container, items) {

  if (items.length === 0) {
    const empty = document.createElement('p')
    empty.className = 'muted'
    setCopy(empty, "Không có món trong mục này.", "No dishes in this category.")
    container.append(empty)
    return
  }

  for (const item of items) {
    const row = document.createElement('article')
    row.className = 'menu-item'
    row.dataset.menuItem = item.id
    row.dataset.id = item.id
    row.dataset.index = itemsById.size
    itemsById.set(item.id, item)
    const img = item.imageUrl
      ? `<img class="menu-thumb" src="${escapeHtml(item.imageUrl)}" alt="" loading="lazy" />`
      : ``
    row.innerHTML = `
      ${img}
      <div class="menu-item-body">
        <h3><button type="button" class="menu-item-name" data-detail="${item.id}">${copy(item.name, menuEnglish(item.name))}</button></h3>
        ${ratingBadge(ratings.get(item.id))}
        <p class="muted">${copy(item.description, menuEnglish(item.description))}</p>
        ${itemActions(item)}
      </div>
      <p class="price">${moneyCopy(item.price)}</p>
    `
    container.append(row)
  }
}

function matches(item) {
  const keyword = searchEl.value.trim().toLocaleLowerCase('vi')
  const min = minPriceEl.value === '' ? null : Number(minPriceEl.value)
  const max = maxPriceEl.value === '' ? null : Number(maxPriceEl.value)
  if (keyword && !`${item.name} ${item.description || ''}`.toLocaleLowerCase('vi').includes(keyword)) return false
  const price = Number(item.price)
  if (min != null && price < min) return false
  if (max != null && price > max) return false
  return true
}

function compareRows(a, b) {
  const x = itemsById.get(Number(a.dataset.id))
  const y = itemsById.get(Number(b.dataset.id))
  const original = Number(a.dataset.index) - Number(b.dataset.index)
  const avg = (item) => ratings.get(item.id)?.average ?? 0
  const count = (item) => ratings.get(item.id)?.count ?? 0
  switch (sortEl.value) {
    case 'rating': return avg(y) - avg(x) || count(y) - count(x) || original
    case 'price-asc': return Number(x.price) - Number(y.price) || original
    case 'price-desc': return Number(y.price) - Number(x.price) || original
    case 'name': return x.name.localeCompare(y.name, 'vi') || original
    default: return original
  }
}

function applyToolbar() {
  const groups = listEl.querySelectorAll('.menu-section')
  for (const group of groups.length ? groups : [listEl]) {
    const rows = [...group.querySelectorAll(':scope > .menu-item')]
    if (!rows.length) continue
    let shown = 0
    for (const row of rows.sort(compareRows)) {
      row.hidden = !matches(itemsById.get(Number(row.dataset.id)))
      if (!row.hidden) shown++
      group.append(row)
    }
    let empty = group.querySelector(':scope > .menu-no-match')
    if (!empty) {
      empty = document.createElement('p')
      empty.className = 'muted menu-no-match'
      setCopy(empty, 'Không có món phù hợp.', 'No matching dishes.')
      group.append(empty)
    }
    empty.hidden = shown > 0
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

listEl.addEventListener('error', ({ target }) => {
  if (target instanceof HTMLImageElement) target.hidden = true
}, true)

listEl.addEventListener('click', async (event) => {
  const detailBtn = event.target.closest?.('[data-detail]')
  if (detailBtn) {
    const id = Number(detailBtn.getAttribute('data-detail'))
    const item = itemsById.get(id)
    if (item) void openDishDialog(item, ratings.get(id))
    return
  }
  const cartBtn = event.target.closest?.('[data-cart]')
  const orderBtn = event.target.closest?.('[data-order]')
  if (cartBtn || orderBtn) lastAction = cartBtn || orderBtn
  if (cartBtn) {
    if (!loggedIn) {
      flash(["Đăng nhập để thêm giỏ", "Sign in to add dishes to your cart"], true)
      return
    }
    addToCart(payloadFromBtn(cartBtn))
    const dish = cartBtn.getAttribute('data-name')
    flash([`Đã thêm «${dish}» vào giỏ`, `Added “${menuEnglish(dish)}” to your cart`], false)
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

retryMenu.addEventListener('click', () => { void load() })
void load()

const me = await account
loggedIn = hasAnyRole(me, CART_ROLES)
if (loggedIn) {
  const byId = new Map(menuItems.map((item) => [String(item.id), item]))
  listEl.querySelectorAll('[data-menu-item]').forEach((row) => {
    row.querySelector('.menu-item-body').insertAdjacentHTML('beforeend', itemActions(byId.get(row.dataset.menuItem)))
  })
  gotoCart.hidden = Boolean(document.querySelector('.app-nav-cart-header'))
  bindOrderContext(hintEl, contextRetry, {
    waiting: ['Bạn có thể thêm món vào giỏ. Hãy báo nhân viên nhận bàn để đặt món.', 'You can add dishes to your cart. Check in with staff to place an order.'],
    onReady(context) {
      orderContext = context
      setCopy(subEl, `Gọi món · bàn ${context.tableCode}`, `Order food · table ${context.tableCode}`)
      for (const button of listEl.querySelectorAll('[data-cart]')) {
        const actions = button.parentElement
        if (!actions.querySelector('[data-order]')) {
          actions.insertAdjacentHTML('beforeend', orderAction(payloadFromBtn(button)))
        }
      }
      return ['Thêm món vào giỏ hoặc đặt ngay từng món.', 'Add dishes to your cart or order a dish immediately.']
    },
  })
} else {
  hintEl.hidden = false
  if (me) {
    showCopy(hintEl, ['Tài khoản nhân viên có thể xem thực đơn.', 'Staff accounts can browse the menu.'])
  } else {
    hintEl.innerHTML = `<a href="/login.html?next=menu" data-en="Sign in">Đăng nhập</a>
      ${copy('để thêm món vào giỏ. Nhận bàn để gọi món.', 'to add dishes to your cart. Check in to order.')}`
  }
}

async function load() {
  retryMenu.hidden = errorEl.hidden = true
  loadingEl.hidden = false
  try {
    const [catalog, loadedRatings] = await Promise.all([api('/menu', { anonymous: true }), loadRatings()])
    ratings = loadedRatings
    loadingEl.hidden = true
    renderCatalog(catalog)
    toolbarEl.hidden = false
    applyToolbar()
  } catch (err) {
    loadingEl.hidden = true
    showCopy(errorEl, apiFeedback(err, ['Không tải được thực đơn', 'Could not load the menu']))
    errorEl.hidden = retryMenu.hidden = false
  }
}

for (const el of [searchEl, minPriceEl, maxPriceEl, sortEl]) {
  el.addEventListener(el === sortEl ? 'change' : 'input', applyToolbar)
}
