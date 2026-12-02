import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const base = process.env.RMS_TEST_BASE
const password = process.env.RMS_TEST_PASSWORD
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
  assert.equal(await page.locator('html').getAttribute('lang'), code)
  assert.equal(await page.locator('[data-language="' + code + '"]').getAttribute('aria-pressed'), 'true')
}

async function signIn(page, role) {
  await page.locator('#email').fill(emails[role])
  await page.locator('#password').fill(password)
  await page.locator('#login-form button[type=submit]').click()
  await page.waitForURL((u) => u.pathname !== '/')
}

async function requestOnClick(page, control, method, path) {
  const response = page.waitForResponse((item) =>
    item.request().method() === method && new URL(item.url()).pathname === '/api/v1' + path)
  await control.click()
  const result = await response
  assert(result.ok(), method + ' ' + path + ' returned ' + result.status() + ' ' + await result.text())
  return result.json()
}

try {
  const visitor = await newPage({ width: 1440, height: 900 })
  await visitor.goto(url('/home.html'))
  assert(await visitor.locator('.home-hero').evaluate((hero) => hero.offsetHeight >= innerHeight))
  assert(await visitor.locator('.home').evaluate((home) => home.offsetHeight >= 3 * innerHeight))
  await visitor.locator('.home-scrollcue').click()
  const chapterTitle = visitor.locator('#experience h2')
  await visitor.waitForFunction(() => document.querySelector('#experience h2').classList.contains('is-in'))
  assert.equal(await chapterTitle.getAttribute('aria-label'), 'Quanh bàn ăn')
  const scrollBefore = await visitor.evaluate(() => scrollY)
  await chooseLanguage(visitor, 'en')
  await visitor.waitForFunction(() => document.querySelector('#experience h2').getAttribute('aria-label') === 'Around the table')
  assert.equal(await visitor.evaluate(() => scrollY), scrollBefore)

  const visitorToggle = visitor.locator('.app-nav-toggle')
  await visitorToggle.click()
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
  const filters = visitor.locator('#menu-filters button')
  await filters.nth(2).waitFor()
  await filters.nth(1).focus()
  await visitor.keyboard.press('Enter')
  assert.equal(await filters.nth(1).getAttribute('aria-pressed'), 'true')
  assert(await filters.nth(1).evaluate((node) => node === document.activeElement))
  await visitor.keyboard.press('Tab')
  await visitor.keyboard.press('Enter')
  assert.equal(await filters.nth(2).getAttribute('aria-pressed'), 'true')
  assert.equal(await visitor.locator('#menu-filters [aria-pressed="true"]').count(), 1)
  assert(await visitor.locator('#menu-list').evaluate((list) =>
    list.getAnimations().some((animation) => animation.effect.getTiming().duration === 500)))
  console.log('Desktop chapter reveals, live translation, menu keyboard navigation and category motion passed')

  const customer = await newPage({ width: 390, height: 844 }, 'reduce')
  await customer.goto(url('/home.html'))
  await chooseLanguage(customer, 'en')
  assert.equal(await customer.title(), 'Home — RMS')
  assert.equal(await customer.locator('#home-title .char').count(), 0)
  assert(await customer.locator('body').evaluate((body) => body.scrollWidth <= window.innerWidth))
  await customer.locator('.app-nav-toggle').click()
  await customer.locator('#app-nav-panel').waitFor({ state: 'visible' })
  assert(await customer.locator('main').evaluate((main) => main.inert))
  await customer.keyboard.press('Escape')
  await customer.locator('#app-nav-panel').waitFor({ state: 'hidden' })
  assert(await customer.locator('.app-nav-toggle').evaluate((node) => node === document.activeElement))
  await customer.locator('#home-cta a[href="/reservations.html"]').click()
  await customer.waitForURL('**/?next=reservations')
  await customer.locator('#login-form button[type=submit]').click()
  assert.equal(await customer.locator('#password').evaluate((input) => input.validationMessage), 'Complete this field.')
  await signIn(customer, 'customer')
  await customer.waitForURL('**/reservations.html')
  assert.equal(await customer.locator('h1').innerText(), 'Reserve a table')

  const localTime = (hours) => new Date(Date.now() + hours * 3600000).toISOString().slice(0, 16)
  await customer.locator('#start').fill(localTime(1))
  await customer.locator('#end').fill(localTime(2))
  await customer.locator('#specialRequest').fill('Browser smoke reservation')
  const startValue = await customer.locator('#start').inputValue()
  await chooseLanguage(customer, 'vi')
  assert.equal(await customer.locator('h1').innerText(), 'Đặt bàn')
  await chooseLanguage(customer, 'en')
  assert.equal(await customer.locator('#start').inputValue(), startValue)
  assert.equal(await customer.locator('#specialRequest').inputValue(), 'Browser smoke reservation')
  await customer.locator('#search-form button[type=submit]').click()
  const reservation = await requestOnClick(customer, customer.locator('[data-book]').first(), 'POST', '/reservations')
  assert.equal(reservation.status, 'PENDING')
  console.log('Mobile navigation, language persistence, validation and booking passed')

  const staff = await newPage({ width: 1280, height: 900 })
  await staff.goto(url('/'))
  await chooseLanguage(staff, 'en')
  await signIn(staff, 'staff')
  await staff.goto(url('/staff/reservations.html'))
  const booking = '/staff/reservations/' + reservation.id
  await requestOnClick(staff, staff.locator('[data-path="' + booking + '/confirm"]'), 'PATCH', booking + '/confirm')
  const checkedIn = await requestOnClick(staff, staff.locator('[data-path="' + booking + '/check-in"]'), 'POST', booking + '/check-in')
  assert.equal(checkedIn.status, 'CHECKED_IN')

  const kitchen = await newPage({ width: 1280, height: 900 })
  await kitchen.goto(url('/'))
  await chooseLanguage(kitchen, 'en')
  await signIn(kitchen, 'kitchen')
  await kitchen.locator('#home-cta a[href="/kitchen/"]').click()
  await kitchen.waitForURL('**/kitchen/')
  await kitchen.waitForFunction(() => document.querySelector('#ws-status').textContent.includes('connected'))

  await customer.goto(url('/menu.html'))
  await customer.locator('[data-cart]').first().click()
  await customer.goto(url('/cart.html'))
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
  assert.equal(order.items[0].quantity, 2)
  await customer.waitForFunction(() => document.querySelector('.cart-qty > span')?.textContent === '1')
  await customer.goto(url('/my-orders.html'))
  await customer.getByText(order.orderNumber, { exact: true }).waitFor()

  await staff.goto(url('/staff/orders.html'))
  const orderPath = '/staff/orders/' + order.id
  const transition = (status) => staff.locator('[data-status="' + order.id + '"][data-next="' + status + '"]')
  await requestOnClick(staff, transition('CONFIRMED'), 'PATCH', orderPath + '/status')
  const ticket = kitchen.locator('.ticket-card').filter({ hasText: order.orderNumber })
  await ticket.waitFor()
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
  console.log('Staff check-in, cart, WebSocket ticket, payment and PDF passed')

  const admin = await newPage({ width: 1280, height: 900 })
  await admin.goto(url('/'))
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
    await admin.locator('[data-language="en"]').waitFor()
    await chooseLanguage(admin, 'vi')
    await chooseLanguage(admin, 'en')
  }
  assert.deepEqual(errors, [])
  console.log('All eight admin pages loaded in both languages without browser errors')
} finally {
  await browser.close()
}
