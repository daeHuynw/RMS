import { apiFeedback } from '../../feedback.js'
import { copy, setCopy, showCopy } from '../../localize.js'
import { menuCourseIndex, menuCourses, menuSearchText } from '../../menu-catalog.js'
import { dishDescription, menuEnglish } from '../../menu-copy.js'
import { getLanguage, onLanguageChange } from '../../i18n.js'
import { api } from '../../api.js'
import { hasAnyRole } from '../../auth.js'
import { addToCart } from '../../cart.js'
import { CART_ROLES, mountAppNav } from '../../nav.js'
import { sendErrorText, sendIdempotent } from '../../utils.js'
import { bindOrderContext } from '../orders/order-context.js'
import { bindMenuScroll } from './menu-scroll.js'
import { createMenuStage } from './menu-stage.js'
import starterPhoto from '../../assets/menu/starters.webp'
import beveragePhoto from '../../assets/menu/beverages.webp'
import { loadRatings, mountDishDetail, ratingBadge } from './reviews.js'
import '../../effects.js'

const account = mountAppNav()
const loadingEl = document.getElementById('menu-loading')
const retryMenu = document.getElementById('menu-retry')
const errorEl = document.getElementById('menu-error')
const filtersEl = document.getElementById('menu-filters')
const listEl = document.getElementById('menu-list')
const layoutEl = document.getElementById('menu-layout')
const masthead = document.getElementById('menu-masthead')
const stageEl = document.getElementById('menu-stage')
const stageTrack = document.getElementById('menu-stage-track')
const toolbarEl = document.getElementById('menu-toolbar')
const searchToggle = document.getElementById('menu-search-toggle')
const searchEl = document.getElementById('menu-search')
const sortEl = document.getElementById('menu-sort')
const resultsEl = document.getElementById('menu-results')
const resultsList = document.getElementById('menu-results-list')
const resultsStatus = document.getElementById('menu-results-status')

const actions = document.getElementById('menu-actions').content.firstElementChild.cloneNode(true)
const actionButtons = actions.querySelector('.dish-action-buttons')
const orderHint = actions.querySelector('#order-hint')
const contextRetry = actions.querySelector('#order-context-retry')
const actionError = actions.querySelector('#menu-action-error')
const actionOk = actions.querySelector('#menu-ok')

let menuScroll
let openedItem
let disclosure
let me
let loggedIn = false
let orderContext = null
let ratings
let sortAnimation
const itemsById = new Map()
const pendingOrders = new Set()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const stage = createMenuStage(stageEl.querySelector('.menu-stage-visual'), reducedMotion)
const mobilePhoto = document.getElementById('menu-photo-mobile')
const initialPhoto = matchMedia(mobilePhoto.media).matches
  ? mobilePhoto.href
  : document.getElementById('menu-photo-desktop').href
void stage.show(initialPhoto, 0).then(() => {
  stage.preload(starterPhoto)
  stage.preload(beveragePhoto)
})

function renderCatalog(catalog) {
  itemsById.clear()
  for (const item of catalog.items) itemsById.set(item.id, item)
  const categories = new Map(catalog.categories.map(({ id, name }) => [id, name]))
  const courses = menuCourses.map(() => [])
  for (const item of catalog.items) {
    const name = categories.get(item.categoryId) ?? item.categoryName ?? ''
    const course = menuCourseIndex(name)
    if (course !== -1) courses[course].push(item)
  }

  const buttons = []
  const sections = menuCourses.map(({ names: [vi, en], intro }, index) => {
    const section = document.createElement('section')
    section.className = 'menu-section'
    section.id = `menu-category-${index + 1}`
    section.setAttribute('aria-labelledby', `${section.id}-title`)
    section.inert = true
    section.innerHTML = `
      <div class="menu-course-track">
        <div class="menu-course">
          <div class="menu-course-content">
            <h2 id="${section.id}-title">${copy(vi, en)}</h2>
            <p class="menu-category-description">${copy(...intro)}</p>
            <div class="menu-items"></div>
          </div>
        </div>
      </div>`
    const items = courses[index]
    const menuItems = section.querySelector('.menu-items')
    if (items.length) renderItems(menuItems, items, section.id)
    else setCopy(menuItems, 'Bếp đang chuẩn bị thêm món cho mục này.', 'The kitchen is preparing more for this course.')

    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-controls', section.id)
    button.setAttribute('aria-pressed', 'false')
    button.title = vi
    button.dataset.enTitle = en
    button.innerHTML = copy(vi, en)
    buttons.push(button)
    return section
  })
  filtersEl.replaceChildren(...buttons)
  listEl.replaceChildren(...sections)
  layoutEl.classList.add('is-ready')
  filtersEl.hidden = listEl.hidden = stageTrack.hidden = false
  menuScroll = bindMenuScroll({
    filters: filtersEl, masthead, sections, stage, stageEl,
    images: [initialPhoto, starterPhoto, beveragePhoto],
  })
}

function renderItems(container, items, group) {
  const rank = new Map(items.map(({ id }, index) => [id, index]))
  for (const item of items) {
    const row = document.createElement('article')
    row.className = 'menu-item'
    row.dataset.menuItem = item.id
    row.dataset.index = rank.get(item.id)
    const [vi, en] = dishDescription(item)
    const rating = ratings?.get(item.id)
    const detailId = `${group}-dish-${item.id}`
    row.innerHTML = `
      <div class="menu-item-body">
        <h3><button type="button" class="menu-item-name" data-detail="${item.id}" aria-expanded="false" aria-controls="${detailId}">${copy(item.name, menuEnglish(item.name))}</button></h3>
        ${vi ? `<p class="muted">${copy(vi, en)}</p>` : ''}
        <div class="menu-item-rating" ${rating?.count ? '' : 'hidden'}>${rating?.count ? ratingBadge(rating) : ''}</div>
      </div>
      <div class="dish-detail" id="${detailId}" inert><div class="dish-detail-inner"></div></div>`
    container.append(row)
  }
}

function sortItems(container) {
  const rows = [...container.children]
  const language = getLanguage()
  const name = language === 'en' ? menuEnglish : (value) => value
  const sorted = [...rows].sort((a, b) => {
    const original = Number(a.dataset.index) - Number(b.dataset.index)
    const x = itemsById.get(Number(a.dataset.menuItem))
    const y = itemsById.get(Number(b.dataset.menuItem))
    if (sortEl.value === 'rating') {
      const first = ratings?.get(x.id)
      const second = ratings?.get(y.id)
      return (second?.average ?? 0) - (first?.average ?? 0) || (second?.count ?? 0) - (first?.count ?? 0) || original
    }
    if (sortEl.value === 'name') return name(x.name).localeCompare(name(y.name), language) || original
    return original
  })
  if (sorted.some((row, index) => row !== rows[index])) container.append(...sorted)
}

function updateSearch() {
  const keyword = menuSearchText(searchEl.value)
  const searching = Boolean(keyword)
  closeDish()
  layoutEl.classList.toggle('is-searching', searching)
  filtersEl.hidden = listEl.hidden = stageTrack.hidden = searching
  resultsEl.hidden = !keyword
  resultsList.replaceChildren()
  if (!keyword) return
  const results = [...itemsById.values()].filter((item) =>
    [item.name, menuEnglish(item.name), item.description ?? '', ...dishDescription(item)].some(
      (value) => menuSearchText(value).includes(keyword),
    ))
  renderItems(resultsList, results, 'menu-result')
  sortItems(resultsList)
  setCopy(resultsStatus, results.length ? `${results.length} món phù hợp` : 'Không có món phù hợp.',
    results.length ? `${results.length} ${results.length === 1 ? 'dish' : 'dishes'} found` : 'No matching dishes.')
}

searchToggle.addEventListener('click', () => {
  searchEl.hidden = !searchEl.hidden
  searchToggle.setAttribute('aria-expanded', String(!searchEl.hidden))
  if (!searchEl.hidden) searchEl.focus()
  else {
    searchEl.value = ''
    updateSearch()
  }
})
searchEl.addEventListener('input', updateSearch)
searchEl.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    searchToggle.click()
    searchToggle.focus()
  }
})
function sortMenu() {
  for (const container of listEl.querySelectorAll('.menu-items')) sortItems(container)
  sortItems(resultsList)
}

async function animateSort() {
  const visibleList = resultsEl.hidden
    ? listEl.querySelector('.menu-section.is-current .menu-items')
    : resultsList
  if (reducedMotion.matches || !visibleList?.children.length) {
    sortAnimation?.cancel()
    sortAnimation = undefined
    sortMenu()
    return
  }

  const style = getComputedStyle(visibleList)
  const start = { opacity: style.opacity, transform: style.transform }
  sortAnimation?.cancel()
  const exit = visibleList.animate([
    start,
    { opacity: 0, transform: 'translateY(-6px)' },
  ], { duration: 110, easing: 'ease-in', fill: 'forwards' })
  sortAnimation = exit
  await exit.finished.catch(() => {})
  if (sortAnimation !== exit) return

  sortMenu()
  const enter = visibleList.animate([
    { opacity: 0, transform: 'translateY(8px)' },
    { opacity: 1, transform: 'none' },
  ], { duration: 230, easing: 'cubic-bezier(.22,.75,.25,1)' })
  sortAnimation = enter
  exit.cancel()
  await enter.finished.catch(() => {})
  if (sortAnimation === enter) sortAnimation = undefined
}

sortEl.addEventListener('change', animateSort)
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches && sortAnimation) void animateSort()
})
onLanguageChange(() => { if (sortEl.value === 'name') sortMenu() })

let swipe
stageEl.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'touch' && event.isPrimary) swipe = { id: event.pointerId, x: event.clientX, y: event.clientY }
})
stageEl.addEventListener('pointercancel', () => { swipe = undefined })
stageEl.addEventListener('pointerup', (event) => {
  if (swipe?.id !== event.pointerId) return
  const x = event.clientX - swipe.x
  const y = event.clientY - swipe.y
  swipe = undefined
  if (Math.abs(x) >= 48 && Math.abs(x) > Math.abs(y) * 1.4) menuScroll?.step(-Math.sign(x))
})

function updateDishActions() {
  if (loggedIn) {
    actionButtons.innerHTML = `
      <button type="button" class="btn-secondary" data-cart data-en="Add to cart">Thêm vào giỏ</button>
      ${orderContext ? `<button type="button" data-order data-en="Order now" ${pendingOrders.has(openedItem?.id) ? 'disabled' : ''}>Đặt ngay</button>` : ''}`
  } else {
    actionButtons.innerHTML = me === null ? '<a href="/login.html?next=menu" data-en="Sign in to add to cart">Đăng nhập để thêm vào giỏ</a>' : ''
  }
}

function showDish(event) {
  const button = event.target.closest('[data-detail]')
  if (!button) return
  const item = itemsById.get(Number(button.dataset.detail))
  if (!item) return
  const sameDish = disclosure?.button === button
  const previous = disclosure?.button
  const group = button.closest('.menu-section, #menu-results')
  const previousAbove = previous?.closest('.menu-section, #menu-results') === group
    && Boolean(previous.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING)
  const buttonTop = previousAbove ? button.getBoundingClientRect().top : 0
  closeDish({ immediate: previousAbove })
  if (sameDish) return
  if (previousAbove) {
    // Removing the panel above this row should not pull the selected dish out of view.
    scrollBy({ top: button.getBoundingClientRect().top - buttonTop, behavior: 'instant' })
  }
  menuScroll?.releaseReadingHold(button)
  const panel = document.getElementById(button.getAttribute('aria-controls'))
  const controller = new AbortController()
  disclosure = { button, panel, controller }
  openedItem = item
  actionOk.hidden = actionError.hidden = true
  updateDishActions()
  mountDishDetail(panel.firstElementChild, item, ratings?.get(item.id), actions, {
    signal: controller.signal,
    beforeResize: () => menuScroll?.releaseReadingHold(panel),
  })
  button.setAttribute('aria-expanded', 'true')
  panel.inert = false
  panel.classList.add('is-open')
}

function closeDish({ immediate = false } = {}) {
  if (!disclosure) return
  const { button, panel, controller } = disclosure
  controller.abort()
  button.setAttribute('aria-expanded', 'false')
  panel.inert = true
  panel.classList.remove('is-open')
  if (immediate) panel.firstElementChild.replaceChildren()
  disclosure = openedItem = undefined
}

function dismissDish(event) {
  if (event.key !== 'Escape' || !disclosure) return
  const { button } = disclosure
  closeDish()
  button.focus({ preventScroll: true })
  button.scrollIntoView({ block: 'nearest' })
  event.preventDefault()
}

for (const container of [listEl, resultsList]) {
  container.addEventListener('click', showDish)
  container.addEventListener('keydown', dismissDish)
}

actions.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-cart], [data-order]')
  if (!button || !openedItem || !loggedIn) return
  const item = openedItem
  actionOk.hidden = actionError.hidden = true
  if (button.hasAttribute('data-cart')) {
    addToCart({ id: item.id, name: item.name, price: Number(item.price), quantity: 1 })
    setCopy(actionOk, `Đã thêm «${item.name}» vào giỏ`, `Added “${menuEnglish(item.name)}” to your cart`)
    actionOk.hidden = false
    return
  }
  if (!orderContext || pendingOrders.has(item.id)) return
  pendingOrders.add(item.id)
  button.disabled = true
  try {
    const body = JSON.stringify({
      items: [{ menuItemId: item.id, quantity: 1 }],
      customerNote: null,
      discountCode: null,
    })
    const order = await sendIdempotent(`order-now:${item.id}`, body, (key) =>
      api('/orders', { method: 'POST', headers: { 'Idempotency-Key': key }, body }),
    )
    if (openedItem === item) {
      setCopy(actionOk, `Bếp đã nhận đơn ${order.orderNumber}.`, `The kitchen has received order ${order.orderNumber}.`)
      actionOk.hidden = false
    }
  } catch (err) {
    if (openedItem === item) {
      showCopy(actionError, sendErrorText(err, ['Chưa gửi được món tới bếp.', 'Could not place the order.']))
      actionError.hidden = false
    }
  } finally {
    pendingOrders.delete(item.id)
    button.disabled = false
    const currentOrder = actionButtons.querySelector('[data-order]')
    if (openedItem === item && currentOrder) currentOrder.disabled = false
  }
})

async function load() {
  retryMenu.hidden = errorEl.hidden = true
  loadingEl.hidden = false
  const pendingRatings = loadRatings()
  try {
    const catalog = await api('/menu', { anonymous: true })
    loadingEl.hidden = true
    toolbarEl.hidden = false
    renderCatalog(catalog)
    sortMenu()
  } catch (err) {
    loadingEl.hidden = true
    showCopy(errorEl, apiFeedback(err, ['Không tải được thực đơn', 'Could not load the menu']))
    errorEl.hidden = retryMenu.hidden = false
    return
  }
  ratings = await pendingRatings
  if (!ratings) return
  for (const row of document.querySelectorAll('[data-menu-item]')) {
    const badge = row.querySelector('.menu-item-rating')
    const rating = ratings.get(Number(row.dataset.menuItem))
    if (rating?.count) {
      badge.innerHTML = ratingBadge(rating)
      badge.hidden = false
    }
  }
  if (sortEl.value === 'rating') {
    if (sortAnimation) void animateSort()
    else sortMenu()
  }
}
retryMenu.addEventListener('click', () => { void load() })
void load()

me = await account
loggedIn = hasAnyRole(me, CART_ROLES)
if (loggedIn) {
  document.getElementById('goto-cart').hidden = Boolean(document.querySelector('.app-nav-cart-header'))
  bindOrderContext(orderHint, contextRetry, {
    waiting: ['Sau khi được đón vào bàn, quý khách có thể gửi món trực tiếp đến bếp.',
      'Once you have been seated, you can send your selection to the kitchen.'],
    onReady(context) {
      orderContext = context
      if (openedItem) updateDishActions()
      return ['', '']
    },
  })
}
if (openedItem) updateDishActions()
