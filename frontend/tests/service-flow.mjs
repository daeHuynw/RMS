import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const base = process.env.RMS_TEST_BASE
const password = process.env.RMS_TEST_PASSWORD
const testTableCode = process.env.RMS_TEST_TABLE_CODE
const testDish = process.env.RMS_TEST_DISH_ENGLISH
const emails = Object.fromEntries(
  ['customer', 'staff', 'kitchen', 'admin'].map((role) => [role, process.env['RMS_TEST_' + role.toUpperCase()]]),
)
assert(base && password && Object.values(emails).every(Boolean),
  'Set RMS_TEST_BASE, RMS_TEST_PASSWORD and RMS_TEST_{CUSTOMER,STAFF,KITCHEN,ADMIN} for a disposable RMS database.')

const { chromium } = await import(process.env.RMS_PLAYWRIGHT_MODULE || 'playwright-core')
const browser = await chromium.launch({ executablePath: process.env.RMS_CHROME_PATH, headless: true })
const errors = []
const url = (path) => new URL(path, base).href

async function newPage(viewport, reducedMotion = 'no-preference') {
  const page = await browser.newPage({ viewport, reducedMotion, timezoneId: 'UTC' })
  page.setDefaultTimeout(15000)
  page.on('pageerror', (err) => errors.push(err.message))
  return page
}

async function chooseLanguage(page, code) {
  await page.locator('[data-language="' + code + '"]').click()
  await page.waitForFunction((language) => document.documentElement.lang === language, code)
  assert.equal(await page.locator('html').getAttribute('lang'), code)
  assert.equal(await page.locator('[data-language="' + code + '"]').getAttribute('aria-pressed'), 'true')
}

async function signIn(page, role) {
  await page.locator('#email').fill(emails[role])
  await page.locator('#password').fill(password)
  await page.locator('#login-form button[type=submit]').click()
  await page.waitForURL((u) => u.pathname !== '/login.html')
}

async function requestOnClick(page, control, method, path) {
  const response = page.waitForResponse((item) =>
    item.request().method() === method && new URL(item.url()).pathname === '/api/v1' + path)
  await control.click()
  const result = await response
  assert(result.ok(), method + ' ' + path + ' returned ' + result.status() + ' ' + await result.text())
  return result.json()
}

async function failNextRequest(page, path) {
  await page.route('**/api/v1' + path, (route) =>
    route.fulfill({ status: 503, json: { code: 'SERVICE_UNAVAILABLE' } }), { times: 1 })
}

try {
  const visitor = await newPage({ width: 1440, height: 900 })
  await visitor.addInitScript(() => {
    window.arrivalAnimated = false
    new MutationObserver((records) => {
      for (const { addedNodes } of records) {
        for (const node of addedNodes) {
          if (node.matches?.('.dining-curtain-in')) {
            window.arrivalAnimated = getComputedStyle(node).animationName === 'dining-fade'
          }
        }
      }
    }).observe(document, { childList: true, subtree: true })
  })
  await visitor.goto(url('/home.html'))
  assert(await visitor.locator('.home-hero').evaluate((hero) => hero.offsetHeight >= innerHeight))
  assert(await visitor.locator('.home').evaluate((home) => home.offsetHeight >= 3 * innerHeight))
  await visitor.locator('.home-scrollcue').click()
  const chapterTitle = visitor.locator('#experience h2')
  await visitor.waitForFunction(() => document.querySelector('#experience h2').classList.contains('is-in'))
  assert.equal(await chapterTitle.getAttribute('aria-label'), 'Khám phá ẩm thực nhà hàng')
  assert.equal(await chapterTitle.locator('.char').first().evaluate((element) => getComputedStyle(element).animationName), 'char-in')
  await visitor.waitForFunction(() => {
    const chapter = document.querySelector('#experience')
    return Math.abs(chapter.getBoundingClientRect().top - parseFloat(getComputedStyle(chapter).scrollMarginTop)) < 2
  })
  const scrollBefore = await visitor.evaluate(() => scrollY)
  await chooseLanguage(visitor, 'en')
  await visitor.waitForFunction(() => document.querySelector('#experience h2').getAttribute('aria-label') === 'Discover Our Cuisine')
  assert(Math.abs(await visitor.evaluate(() => scrollY) - scrollBefore) <= 1)

  const visitorToggle = visitor.locator('.app-nav-toggle')
  await visitorToggle.click()
  await visitor.keyboard.press('Tab')
  assert(await visitor.locator('.app-nav-sound').evaluate((button) => document.activeElement === button))
  await visitor.keyboard.press('Tab')
  assert.equal(await visitor.locator(':focus').getAttribute('href'), '/home.html')
  await visitor.keyboard.press('Escape')
  await visitor.locator('#app-nav-panel').waitFor({ state: 'hidden' })
  assert(await visitorToggle.evaluate((node) => node === document.activeElement))

  await visitorToggle.click()
  await Promise.all([
    visitor.locator('.dining-curtain-out').waitFor({ state: 'attached' }),
    visitor.locator('#app-nav-panel a[href="/menu.html"]').click(),
  ])
  await visitor.waitForURL('**/menu.html')
  assert(await visitor.evaluate(() => window.arrivalAnimated))
  const filters = visitor.locator('#menu-filters button')
  await filters.nth(2).waitFor()
  await filters.nth(1).focus()
  await visitor.keyboard.press('Enter')
  await visitor.waitForFunction(() => document.querySelector('#menu-category-2').classList.contains('is-current'))
  assert.equal(await filters.nth(1).getAttribute('aria-pressed'), 'true')
  assert(await filters.nth(1).evaluate((node) => node === document.activeElement))
  await visitor.keyboard.press('Tab')
  await visitor.keyboard.press('Enter')
  await visitor.waitForFunction(() => document.querySelector('#menu-category-3').classList.contains('is-current'))
  assert.equal(await filters.nth(2).getAttribute('aria-pressed'), 'true')
  assert.equal(await visitor.locator('#menu-filters [aria-pressed="true"]').count(), 1)
  await visitor.waitForFunction(() => {
    const section = document.querySelector('#menu-category-3')
    return Math.abs(section.getBoundingClientRect().top - parseFloat(getComputedStyle(section).scrollMarginTop)) <= 2
  })
  assert.equal(await visitor.locator('#menu-stage .menu-scene').last().getAttribute('data-scene'), '2')
  await filters.first().press('Enter')
  await visitor.waitForFunction(() => document.querySelector('#menu-category-1').classList.contains('is-current')
    && document.querySelector('#menu-stage .menu-scene:last-of-type')?.dataset.scene === '0'
    && document.querySelectorAll('#menu-stage .menu-scene').length === 1)
  const stageBox = await visitor.locator('#menu-stage').boundingBox()
  const beforeMenuWheel = await visitor.evaluate(() => scrollY)
  await visitor.mouse.move(stageBox.x + stageBox.width / 2, stageBox.y + stageBox.height / 2)
  await visitor.mouse.wheel(0, 120)
  await visitor.waitForFunction((before) => scrollY > before, beforeMenuWheel)
  await visitor.locator('#menu-category-3').evaluate((section) => section.scrollIntoView({ block: 'start', behavior: 'instant' }))
  await visitor.waitForFunction(() => document.querySelector('#menu-filters button:last-child').ariaPressed === 'true')
  await visitor.locator('footer').scrollIntoViewIfNeeded()
  console.log('Desktop chapter reveals, live translation, menu keyboard navigation and category motion passed')

  const customer = await newPage({ width: 390, height: 844 }, 'reduce')
  await customer.goto(url('/home.html'))
  await chooseLanguage(customer, 'en')
  assert.equal(await customer.title(), 'Home — RMS')
  assert.equal(await customer.locator('#home-title .char').count(), 0)
  await customer.emulateMedia({ reducedMotion: 'no-preference' })
  await customer.locator('#home-title .char').first().waitFor()
  await customer.emulateMedia({ reducedMotion: 'reduce' })
  await customer.locator('#home-title .char').first().waitFor({ state: 'detached' })
  assert(await customer.locator('body').evaluate((body) => body.scrollWidth <= window.innerWidth))
  await customer.locator('.app-nav-toggle').click()
  await customer.locator('#app-nav-panel').waitFor({ state: 'visible' })
  assert(await customer.locator('main').evaluate((main) => main.inert))
  await customer.keyboard.press('Escape')
  await customer.locator('#app-nav-panel').waitFor({ state: 'hidden' })
  assert(await customer.locator('.app-nav-toggle').evaluate((node) => node === document.activeElement))
  await customer.locator('#home-cta a[href="/reservations.html"]').click()
  await customer.waitForURL('**/reservations.html')
  assert.equal(await customer.locator('h1').innerText(), 'Reservation')

  const localTime = (hours) => new Date(Date.now() + (hours + 7) * 3600000).toISOString().slice(0, 16)
  await customer.locator('#start').fill(localTime(1))
  await customer.locator('#end').fill(localTime(2))
  await customer.locator('#specialRequest').fill('Browser smoke reservation')
  const startValue = await customer.locator('#start').inputValue()
  await chooseLanguage(customer, 'vi')
  assert.equal(await customer.locator('h1').innerText(), 'Đặt bàn')
  await chooseLanguage(customer, 'en')
  assert.equal(await customer.locator('#start').inputValue(), startValue)
  assert.equal(await customer.locator('#specialRequest').inputValue(), 'Browser smoke reservation')
  const search = customer.locator('#search-form button[type=submit]')
  const rows = customer.locator('#availability .avail-row')
  const reserve = (testTableCode
    ? rows.filter({ has: customer.getByText(testTableCode, { exact: true }) })
    : rows).locator('[data-book]').first()
  await search.click()
  await reserve.waitFor()
  await customer.locator('#guestCount').fill('3')
  await reserve.waitFor({ state: 'detached' })
  await failNextRequest(customer, '/tables/availability?*')
  await search.click()
  await customer.getByRole('alert').filter({ hasText: 'The server encountered an error' }).waitFor()
  assert.equal(await customer.locator('[data-book]').count(), 0)
  await customer.locator('#guestCount').fill('2')
  await search.click()
  await reserve.waitFor()
  await customer.locator('#specialRequest').fill('Updated browser smoke reservation')
  await reserve.click()
  await customer.waitForURL('**/login.html?next=reservations')
  await customer.locator('#email').fill('review@example.test')
  await customer.locator('#login-form button[type=submit]').click()
  assert.equal(await customer.locator('#password').evaluate((input) => input.validity.valueMissing), true)
  await signIn(customer, 'customer')
  await customer.waitForURL('**/reservations.html?from=signin')
  await customer.locator('.avail-preferred button').waitFor()
  const reservation = await requestOnClick(customer, reserve, 'POST', '/reservations')
  assert.equal(reservation.status, 'PENDING')
  assert.equal(reservation.specialRequest, 'Updated browser smoke reservation')
  assert.equal(reservation.guestCount, 2)
  console.log('Mobile navigation, language persistence, validation and booking passed')

  const staff = await newPage({ width: 1280, height: 900 })
  await staff.goto(url('/login.html'))
  await chooseLanguage(staff, 'en')
  await signIn(staff, 'staff')
  await staff.goto(url('/staff/reservations.html'))
  const booking = '/staff/reservations/' + reservation.id
  await requestOnClick(staff, staff.locator('[data-path="' + booking + '/confirm"]'), 'PATCH', booking + '/confirm')
  const checkedIn = await requestOnClick(staff, staff.locator('[data-path="' + booking + '/check-in"]'), 'POST', booking + '/check-in')
  assert.equal(checkedIn.status, 'CHECKED_IN')

  const kitchen = await newPage({ width: 1280, height: 900 })
  await kitchen.goto(url('/login.html'))
  await chooseLanguage(kitchen, 'en')
  await signIn(kitchen, 'kitchen')
  await failNextRequest(kitchen, '/kitchen/orders')
  let kitchenSocket
  await kitchen.routeWebSocket(/\/ws$/, (socket) => {
    kitchenSocket = socket
    socket.connectToServer()
  })
  await kitchen.locator('#home-cta a[href="/kitchen/"]').click()
  await kitchen.waitForURL('**/kitchen/')
  await kitchen.waitForFunction(() => document.querySelector('#ws-status').textContent.includes('connected'))
  await kitchen.locator('#ticket-grid > *').first().waitFor()
  const queueOnReconnect = kitchen.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/v1/kitchen/orders' && response.ok())
  await kitchenSocket.close({ code: 1011, reason: 'Exercise reconnection' })
  await queueOnReconnect
  await kitchen.getByText('Live updates connected', { exact: true }).waitFor()

  await failNextRequest(customer, '/orders/context')
  const catalogResponse = customer.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/menu' && r.ok())
  await customer.goto(url('/menu.html'))
  assert.equal(await customer.locator('.app-nav-toggle').getAttribute('aria-expanded'), 'false')
  let itemButton = customer.locator('.menu-section.is-current [data-detail]').first()
  if (testDish) {
    await customer.locator('#menu-search-toggle').click()
    await customer.locator('#menu-search').fill(testDish)
    itemButton = customer.getByRole('button', { name: testDish, exact: true })
  }
  await itemButton.waitFor()
  const dishId = Number(await itemButton.getAttribute('data-detail'))
  const dish = (await (await catalogResponse).json()).items.find((item) => item.id === dishId)
  await itemButton.click()
  const detail = customer.locator('.dish-detail.is-open')
  await detail.locator('.dish-price').waitFor()
  await customer.getByRole('button', { name: 'Retry table check' }).waitFor()
  assert.match(await customer.locator('#order-hint').innerText(), /server encountered an error/)
  await customer.getByRole('button', { name: 'Retry table check' }).click()
  await customer.locator('[data-order]').first().waitFor()
  await detail.locator('[data-cart]').click()
  await customer.keyboard.press('Escape')
  await failNextRequest(customer, '/orders/context')
  await customer.locator('#app-nav-cart').click()
  await customer.waitForURL('**/cart.html')
  const retryCart = customer.getByRole('button', { name: 'Retry table check' })
  await retryCart.waitFor()
  assert(await customer.locator('#place-order').isDisabled())
  await retryCart.click()
  await customer.locator('#place-order:enabled').waitFor()
  await customer.locator('[data-inc]').first().click()
  await chooseLanguage(customer, 'vi')
  await chooseLanguage(customer, 'en')
  assert.equal(await customer.locator('.cart-qty > span').first().innerText(), '2')

  // Delay the request to exercise cart edits while checkout is pending.
  const orderSent = Promise.withResolvers()
  const releaseOrder = Promise.withResolvers()
  await customer.route('**/api/v1/orders', async (route) => {
    orderSent.resolve()
    await releaseOrder.promise
    await route.continue()
  }, { times: 1 })
  const placing = requestOnClick(customer, customer.locator('#place-order'), 'POST', '/orders')
  try {
    await orderSent.promise
    await customer.locator('[data-inc]').first().click()
    await chooseLanguage(customer, 'vi')
  } finally {
    releaseOrder.resolve()
  }
  const order = await placing
  assert.equal(order.items[0].menuItemId, dish.id)
  assert.equal(order.items[0].unitPrice, dish.price)
  assert.equal(order.items[0].quantity, 2)
  await customer.waitForFunction(() => document.querySelector('.cart-qty > span')?.textContent === '1')
  await customer.locator('#last-order').waitFor()
  await customer.locator('#view-last-order').click()
  await customer.waitForURL('**/my-orders.html#order-' + order.id)
  await customer.getByText(order.orderNumber, { exact: true }).waitFor()

  await staff.goto(url('/staff/orders.html'))
  const orderPath = '/staff/orders/' + order.id
  const transition = (status) => staff.locator('[data-status="' + order.id + '"][data-next="' + status + '"]')
  await requestOnClick(staff, transition('CONFIRMED'), 'PATCH', orderPath + '/status')
  const ticket = kitchen.locator('.ticket-card').filter({ hasText: order.orderNumber })
  await ticket.waitFor()
  if (testDish) assert((await ticket.innerText()).includes(dish.name))
  const item = '/kitchen/order-items/' + order.items[0].id + '/status'
  await requestOnClick(kitchen, ticket.locator('[data-next="PREPARING"]'), 'PATCH', item)
  await requestOnClick(kitchen, ticket.locator('[data-next="READY"]'), 'PATCH', item)
  await staff.reload()
  await requestOnClick(staff, transition('SERVED'), 'PATCH', orderPath + '/status')
  const payment = await requestOnClick(staff, staff.locator('[data-pay="' + order.id + '"]'), 'POST', orderPath + '/payments')
  assert(payment.invoiceNumber)
  const pendingDownload = staff.waitForEvent('download')
  await staff.locator('[data-invoice="' + order.id + '"]').click()
  const download = await pendingDownload
  const pdf = await readFile(await download.path())
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF')
  await customer.reload()
  const customerDownload = customer.waitForEvent('download')
  await customer.locator('[data-invoice="' + order.id + '"]').click()
  const customerPdf = await readFile(await (await customerDownload).path())
  assert.equal(customerPdf.subarray(0, 4).toString(), '%PDF')
  console.log('Staff check-in, cart, WebSocket ticket, payment and PDF passed')

  const admin = await newPage({ width: 1280, height: 900 })
  await admin.goto(url('/login.html'))
  await chooseLanguage(admin, 'en')
  await signIn(admin, 'admin')
  for (const [page, [title, endpoint]] of Object.entries({
    dashboard: ['Dashboard', 'dashboard/overview'], categories: ['Categories', 'categories'],
    menu: ['Dishes', 'menu'], tables: ['Tables & QR', 'tables'], discounts: ['Discounts', 'discounts'],
    users: ['Users', 'users'], settings: ['Restaurant settings', 'settings'], audit: ['Audit log', 'audit'],
  })) {
    const response = admin.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/admin/' + endpoint)
    await admin.goto(url('/admin/' + page + '.html'))
    await admin.getByRole('heading', { name: title, exact: true }).first().waitFor()
    assert((await response).ok(), page + ' API request succeeded')
    if (page === 'menu') {
      await admin.locator('#item-table').waitFor()
      await admin.setViewportSize({ width: 390, height: 844 })
      assert(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await admin.setViewportSize({ width: 1280, height: 900 })
    }
    await admin.locator('[data-language="en"]').waitFor()
    await chooseLanguage(admin, 'vi')
    await chooseLanguage(admin, 'en')
  }
  assert.deepEqual(errors, [])
  console.log('All eight admin pages loaded in both languages without browser errors')
} finally {
  await browser.close()
}
