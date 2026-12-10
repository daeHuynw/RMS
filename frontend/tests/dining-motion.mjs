import assert from 'node:assert/strict'

const base = process.env.RMS_TEST_BASE || 'http://127.0.0.1:5173'
const { chromium } = await import(process.env.RMS_PLAYWRIGHT_MODULE || 'playwright-core')
const browser = await chromium.launch({
  executablePath: process.env.RMS_CHROME_PATH,
  ignoreDefaultArgs: ['--disable-back-forward-cache'],
  args: ['--enable-unsafe-swiftshader'],
})
const url = (path) => new URL(path, base).href
const catalog = {
  categories: [
    { id: 1, name: 'Khai vị', description: 'Món mở đầu' },
    { id: 2, name: 'Món chính', description: 'Món mặn chính' },
  ],
  items: Array.from({ length: 18 }, (_, index) => ({
    id: index + 1, categoryId: 1, name: `Starter ${index + 1}`, description: 'Seasonal herbs', price: 65000,
  })),
}

async function openPage(width, options = {}) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 900 },
    reducedMotion: 'no-preference',
    ...options,
  })
  page.setDefaultTimeout(10000)
  await page.route('**/api/v1/menu', (route) => route.fulfill({ json: catalog }))
  await page.addInitScript(() => {
    window.diningAnimations = []
    window.introAnimations = []
    document.addEventListener('animationstart', ({ animationName, target }) => {
      if (animationName === 'dining-fade') window.diningAnimations.push(target.className)
      if (target.closest('#experience') && ['char-in', 'home-rise'].includes(animationName)) {
        window.introAnimations.push(animationName)
      }
    })
  })
  return page
}

async function assertHeading(page, selector, delays = ['0.3s', '0.33s']) {
  const letters = page.locator(selector).locator('.char')
  await letters.first().waitFor()
  assert.deepEqual(await letters.evaluateAll((elements) => elements.slice(0, 2).map((element) => {
    const style = getComputedStyle(element)
    return [style.animationName, style.animationDuration, style.animationDelay]
  })), delays.map((delay) => ['char-in', '0.8s', delay]))
}

try {
  for (const width of [1440, 390]) {
    const page = await openPage(width)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    const toggle = page.locator('.app-nav-toggle')
    const panel = page.locator('#app-nav-panel')
    const menuLink = panel.locator('a[href="/menu.html"]')

    await page.goto(url('/'))
    await page.waitForURL(url('/home.html'))
    await assertHeading(page, '#home-title.is-in')
    const snow = page.locator('.home-arch-glass')
    assert.equal(await snow.evaluate((glass) => getComputedStyle(glass).overflow), 'hidden')
    await page.waitForFunction(() => {
      const glass = document.querySelector('.home-arch-glass')
      return ['::before', '::after'].every((layer) => getComputedStyle(glass, layer).animationPlayState === 'running')
    })
    assert.deepEqual(await snow.evaluate((glass) => ['::before', '::after'].map(
      (layer) => getComputedStyle(glass, layer).animationDuration,
    )), ['11s', '8.5s'])
    const intro = page.locator('#experience')
    const brand = page.locator('.app-nav-brand')
    assert.equal(await brand.evaluate((element) => element.inert), false)
    await page.waitForFunction(() => !document.querySelector('#experience').classList.contains('is-in'))
    const shortcuts = page.locator('.home-shortcuts')
    assert.equal(await shortcuts.getByRole('link', { name: 'Thông tin trước khi đến' }).count(), 1)
    assert.equal(await shortcuts.getByRole('link', { name: 'Đặt bàn' }).evaluate((link) =>
      Math.min(link.offsetWidth, link.offsetHeight) >= 44), true)
    if (width < 1000) {
      await page.evaluate(() => scrollTo(0, 50))
      await page.waitForFunction(() => document.querySelector('.home-shortcuts').inert)
      await page.evaluate(() => scrollTo(0, 0))
      await page.waitForFunction(() => !document.querySelector('.home-shortcuts').inert)
    }
    await page.locator('#experience h2').scrollIntoViewIfNeeded()
    await assertHeading(page, '#experience h2.is-in', ['0.5s', '0.53s'])
    assert.equal(await intro.locator('.home-intro-copy').evaluate((element) =>
      getComputedStyle(element, '::before').transitionDuration), '0.5s')
    assert.equal(await brand.evaluate((element) => element.inert), false)
    assert.equal(await intro.locator('.home-intro-art').evaluate((element) =>
      getComputedStyle(element, '::after').transitionDuration), '3s')
    await page.waitForFunction(() => document.querySelector('#experience').classList.contains('curtain-open'))
    const firstIntroStarts = await intro.locator('h2, .rise').evaluateAll(async (elements) => {
      await Promise.all(elements.flatMap((element) => element.getAnimations({ subtree: true }))
        .map((animation) => animation.finished))
      return window.introAnimations.slice()
    })
    assert.equal(firstIntroStarts.filter((name) => name === 'home-rise').length, 2)
    assert(firstIntroStarts.includes('char-in'))

    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForFunction(() => scrollY === 0 && !document.body.classList.contains('home-past-hero'))
    assert.equal(await intro.evaluate((element) => element.classList.contains('is-in')), true)
    assert.equal(await intro.evaluate((element) => element.classList.contains('curtain-open')), true)
    await page.waitForFunction(() => !document.querySelector('.app-nav-brand').inert)
    await page.locator('#experience h2').scrollIntoViewIfNeeded()
    assert.equal(await intro.locator('h2 .char').first().evaluate((letter) => letter.getAnimations()[0].playState), 'finished')

    const scrollBefore = await page.evaluate(() => scrollY)
    assert.equal(await intro.locator('h2').getAttribute('aria-label'), 'Khám phá ẩm thực nhà hàng')
    assert.equal(await intro.locator('.home-intro-copy p').textContent(),
      'Dạo qua thực đơn, chọn món yêu thích và thong thả thưởng thức.')
    await page.locator('[data-language="en"]').click()
    await page.waitForFunction(() => document.querySelector('#experience h2').ariaLabel === 'Discover Our Cuisine')
    assert.equal(await intro.locator('.home-intro-copy p').textContent(),
      'Browse the menu, choose what tempts you, and savour the meal.')
    assert.equal(await page.evaluate(() => scrollY), scrollBefore)
    assert.deepEqual(await page.evaluate(() => window.introAnimations), firstIntroStarts)

    await toggle.click()
    assert.deepEqual(await panel.evaluate((element) => ({
      backdrop: getComputedStyle(element).transitionDuration,
      panel: getComputedStyle(element, '::before').transitionDelay,
      links: [...element.querySelectorAll('.app-nav-links a')].slice(0, 2)
        .map((link) => getComputedStyle(link).transitionDelay.split(',')[0]),
      account: getComputedStyle(element.querySelector('.app-nav-auth a')).transitionDelay.split(',')[0],
    })), { backdrop: '0.26s', panel: '0.04s', links: ['0.08s', '0.104s'], account: '0.128s' })
    await page.keyboard.press('Tab')
    assert(await page.locator('.app-nav-sound').evaluate((button) => document.activeElement === button))
    await page.keyboard.press('Tab')
    assert.equal(await page.locator(':focus').getAttribute('href'), '/home.html')
    await page.keyboard.press('Escape')
    assert(await toggle.evaluate((element) => element === document.activeElement))
    await panel.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => scrollY), scrollBefore)
    assert(await intro.evaluate((element) => element.classList.contains('is-in')))

    await toggle.click()
    await panel.locator('a[href="/home.html#visit-info"]').click()
    await page.waitForURL(url('/home.html#visit-info'))
    await panel.waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.querySelector('#visit-info').getBoundingClientRect().top <= 72)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)

    await toggle.click()
    await Promise.all([
      page.locator('.dining-curtain-out').waitFor({ state: 'attached' }),
      menuLink.click(),
    ])
    await page.waitForURL(url('/menu.html'))
    await page.waitForFunction(() => window.diningAnimations.some((name) => name.includes('dining-curtain-in')))
    await assertHeading(page, 'h1.is-in')
    const filter = page.locator('#menu-filters button').nth(1)
    await filter.click()
    await page.locator('.menu-scene[data-scene="1"]').waitFor()
    const duration = await page.locator('.menu-scene').last().evaluate((scene) =>
      scene.getAnimations()[0]?.effect.getTiming().duration)
    assert.equal(duration, 1000)
    const filters = page.locator('#menu-filters button')
    for (const index of [2, 0, 0]) {
      await filters.nth(index).click()
      await page.waitForFunction((index) => {
        const section = document.querySelector(`#menu-category-${index + 1}`)
        return section.classList.contains('is-current')
          && Math.abs(section.getBoundingClientRect().top - parseFloat(getComputedStyle(section).scrollMarginTop)) <= 2
      }, index)
      await page.waitForFunction(() => document.querySelectorAll('.menu-scene').length === 1)
      const course = page.locator('.menu-section.is-current')
      const stage = page.locator('#menu-stage')
      const heading = course.locator('h2')
      const start = await heading.boundingBox()
      const art = await stage.boundingBox()
      await page.mouse.move(Math.round(art.x + art.width / 2), Math.round(art.y + art.height / 2))
      for (let notch = 0; notch < 2; notch++) {
        const before = await page.evaluate(() => scrollY)
        await page.mouse.wheel(0, 120)
        await page.waitForFunction((y) => scrollY >= y + 119, before)
        assert.equal(await course.getAttribute('id'), `menu-category-${index + 1}`)
        assert(Math.abs((await heading.boundingBox()).y - start.y) <= 2)
        assert(Math.abs((await stage.boundingBox()).y - art.y) <= 2)
      }
    }
    // Cross the boundary by wheel so the new, tall course arrives under momentum.
    const hold = await page.locator('#menu-category-2').evaluate((section) => (
      parseFloat(getComputedStyle(section, '::after').height)
      + parseFloat(getComputedStyle(section.querySelector('.menu-course-track'), '::after').height)
    ))
    assert(hold >= 380 && hold <= 500)
    const boundary = await filters.nth(1).evaluate((button) => {
      const section = document.getElementById(button.getAttribute('aria-controls'))
      return section.getBoundingClientRect().top - parseFloat(getComputedStyle(section).scrollMarginTop)
    })
    await page.mouse.wheel(0, Math.ceil(boundary + 70))
    await page.locator('#menu-category-2.is-current').waitFor()
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.is-current .menu-course-content')).opacity === '1')
    const firstStarter = page.locator('#menu-category-2 .menu-item').first()
    const firstY = (await firstStarter.boundingBox()).y
    for (let notch = 0; notch < 2; notch++) {
      const before = await page.evaluate(() => scrollY)
      await page.mouse.wheel(0, 90)
      await page.waitForFunction((y) => scrollY >= y + 89, before)
      assert(Math.abs((await firstStarter.boundingBox()).y - firstY) <= 2)
      assert.equal(await page.locator('.menu-scene').last().getAttribute('data-scene'), '1')
    }
    await page.mouse.wheel(0, -500)
    await page.locator('#menu-category-1.is-current').waitFor()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForFunction(() => document.querySelector('#menu-list').getAnimations({ subtree: true }).length === 0)
    await page.waitForFunction(() => document.querySelectorAll('.menu-scene').length === 1)
    await page.locator('h1 .char').first().waitFor({ state: 'detached' })
    assert.equal(await page.locator('h1').innerText(), 'Menu')
    await page.locator('#menu-filters button').first().click()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const restoredLetter = page.locator('h1.is-in .char').first()
    await restoredLetter.waitFor()
    assert.equal(await restoredLetter.evaluate((letter) => getComputedStyle(letter).animationName), 'none')

    await page.goBack({ waitUntil: 'commit' })
    await page.waitForURL(url('/home.html#visit-info'), { waitUntil: 'commit' })
    await page.waitForFunction(() =>
      document.querySelector('.app-nav-toggle')?.getAttribute('aria-expanded') === 'false'
      && !document.querySelector('main').inert
    )
    assert.equal(await page.locator('.dining-curtain-out').count(), 0)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('#home-title .char').first().waitFor({ state: 'detached' })
    await toggle.click()
    assert.equal(await panel.evaluate((element) => getComputedStyle(element).transitionDuration), '0s')
    await menuLink.click()
    await page.waitForURL(url('/menu.html'))
    assert.deepEqual(await page.evaluate(() => window.diningAnimations), [])
    assert.deepEqual(errors, [])
    await page.close()
    console.log(`${width}px: headings, overlay, transitions, language, Back, and reduced motion passed`)
  }

  const featuredDishes = await openPage(390, { hasTouch: true })
  await featuredDishes.clock.install()
  await featuredDishes.goto(url('/home.html'))
  const plate = featuredDishes.locator('.home-plate')
  const currentDish = () => plate.locator('.is-current').getAttribute('src')
  await featuredDishes.clock.fastForward(5100)
  assert.match(await currentDish(), /fresh-spring-rolls/)
  await plate.scrollIntoViewIfNeeded()
  await featuredDishes.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  }))
  await featuredDishes.clock.fastForward(5100)
  assert.match(await currentDish(), /tamarind-duck/)
  const swap = await plate.evaluate((element) => {
    const animations = element.getAnimations({ subtree: true })
    const exit = animations.find(({ effect }) => effect.target.matches('.home-plated-dish:not(.is-current)'))
    const entrance = animations.find(({ effect }) => effect.target.matches('.home-plated-dish.is-current'))
    const splash = animations.find(({ effect }) => effect.target.matches('.home-plate-splash'))
    return [exit?.effect.getComputedTiming().endTime, entrance?.effect.getTiming().delay, splash?.effect.getTiming().delay]
  })
  const [exitEnd, entranceStart, splashStart] = swap
  assert(splashStart < exitEnd && exitEnd <= entranceStart)
  await featuredDishes.clock.fastForward(4000)
  await plate.tap()
  assert.match(await currentDish(), /prawn-rice-cakes/)
  await featuredDishes.clock.fastForward(1500)
  assert.match(await currentDish(), /prawn-rice-cakes/)
  await featuredDishes.clock.fastForward(3600)
  assert.match(await currentDish(), /fresh-spring-rolls/)
  await featuredDishes.emulateMedia({ reducedMotion: 'reduce' })
  await featuredDishes.clock.runFor(50)
  await featuredDishes.clock.fastForward(5100)
  assert.match(await currentDish(), /fresh-spring-rolls/)
  await plate.press('Enter')
  assert.match(await currentDish(), /tamarind-duck/)
  assert.equal(await plate.evaluate((element) => element.getAnimations({ subtree: true }).length), 0)
  await featuredDishes.close()
  console.log('Featured dishes rotate in view, reset after a tap, and support reduced motion and keyboard input')

  const layout = await openPage(1920)
  await layout.emulateMedia({ reducedMotion: 'reduce' })
  await layout.goto(url('/home.html'))
  await layout.locator('.app-nav-toggle').click()
  for (const width of [1920, 1440, 1000, 960, 800, 768, 641, 640, 390, 320]) {
    await layout.setViewportSize({ width, height: width <= 390 ? 540 : 900 })
    for (const language of ['en', 'vi']) {
      await layout.locator(`[data-language="${language}"]`).click()
      const { gap, x, sameRow, overflow } = await layout.locator('.app-nav-groups').evaluate((groups) => {
        const links = groups.querySelector('.app-nav-links').getBoundingClientRect()
        const account = groups.querySelector('.app-nav-auth').getBoundingClientRect()
        return {
          gap: account.left - links.right,
          x: account.left - links.left,
          sameRow: Math.abs(account.top - links.top) < 2,
          overflow: document.documentElement.scrollWidth > innerWidth ||
            groups.parentElement.scrollWidth > groups.parentElement.clientWidth,
        }
      })
      assert.equal(overflow, false, `Navigation overflow at ${width}px in ${language}`)
      if (width > 640) assert(sameRow && gap >= 31 && gap <= 65, `Navigation columns at ${width}px`)
      else assert(!sameRow && Math.abs(x) < 2, `Stacked navigation at ${width}px`)

      const hero = await layout.locator('.home-hero').evaluate((section) => {
        const arch = section.querySelector('.home-hero-arch').getBoundingClientRect()
        const copy = section.querySelector('.home-hero-copy').getBoundingClientRect()
        const buttons = [...section.querySelectorAll('.home-cta a')].map((link) => link.getBoundingClientRect())
        return {
          gap: innerWidth < 900 ? copy.top - arch.bottom : arch.left - copy.right,
          widthDifference: Math.abs(buttons[0].width - buttons[1].width),
          minHeight: Math.min(...buttons.map((button) => button.height)),
        }
      })
      assert(hero.gap >= 15 && hero.widthDifference < 1 && hero.minHeight >= 44,
        `Home arch and CTA alignment at ${width}px in ${language}`)
    }
  }
  await layout.close()
  console.log('1920–320px: bilingual hero, navigation and account alignment passed')

  const loadingMenu = await openPage(390, { reducedMotion: 'reduce' })
  let releaseCatalog
  const waitForCatalog = new Promise((resolve) => { releaseCatalog = resolve })
  await loadingMenu.route('**/api/v1/menu', async (route) => {
    await waitForCatalog
    await route.fulfill({ json: catalog })
  })
  try {
    await loadingMenu.goto(url('/menu.html'), { waitUntil: 'domcontentloaded' })
    const photo = loadingMenu.locator('.menu-scene img')
    await photo.waitFor()
    assert.match(await photo.getAttribute('src'), /main-courses-mobile[^/]*\.webp/)
    assert(await loadingMenu.locator('#menu-loading').isVisible())
    releaseCatalog()
    await loadingMenu.locator('#menu-filters').waitFor()
    for (const language of ['en', 'vi']) {
      await loadingMenu.locator(`[data-language="${language}"]`).click()
      const widths = await loadingMenu.locator('.menu-filters button').evaluateAll(
        (buttons) => buttons.map((button) => button.offsetWidth),
      )
      assert.equal(widths.length, 3)
      assert(Math.max(...widths) - Math.min(...widths) <= 1)
      const activeLabel = loadingMenu.locator('#menu-filters button[aria-pressed="true"] span')
      assert.equal(await activeLabel.evaluate((label) => getComputedStyle(label, '::after').transform),
        'matrix(1, 0, 0, 1, 0, 0)')
    }
  } finally {
    releaseCatalog()
    await loadingMenu.close()
  }
  console.log('The first menu photo loads before the catalog and the three category buttons align')

  const sorting = await openPage(1440)
  await sorting.goto(url('/menu.html'))
  const category = sorting.getByRole('button', { name: 'Khai vị', exact: true })
  await category.click()
  await sorting.waitForFunction(() => document.querySelector('#menu-filters [aria-pressed=true]')?.textContent === 'Khai vị')
  const dishNames = sorting.locator('.menu-section.is-current .menu-item-name')
  const position = await sorting.evaluate(() => scrollY)
  const select = sorting.locator('#menu-sort')
  await select.selectOption('name')
  const list = sorting.locator('.menu-section.is-current .menu-items')
  assert(await list.evaluate((element) => element.getAnimations().some(
    (animation) => animation.effect.getKeyframes().some((frame) => frame.opacity === '0'),
  )))
  await sorting.waitForFunction(() =>
    document.querySelectorAll('.menu-section.is-current .menu-item-name')[1]?.textContent === 'Starter 10')
  await list.evaluate((element) => Promise.allSettled(element.getAnimations().map((animation) => animation.finished)))
  assert.equal(await category.getAttribute('aria-pressed'), 'true')
  assert.equal(await sorting.evaluate(() => scrollY), position)
  await sorting.emulateMedia({ reducedMotion: 'reduce' })
  await select.selectOption('default')
  assert.equal(await dishNames.nth(1).innerText(), 'Starter 2')
  assert.equal(await list.evaluate((element) => element.getAnimations().length), 0)
  await sorting.close()
  console.log('Menu sorting fades while preserving the category and scroll position, with reduced motion support')

  const menu = await openPage(320, { hasTouch: true, isMobile: true })
  await menu.addInitScript(() => localStorage.setItem('accessToken', 'motion-test'))
  await menu.route('**/api/v1/auth/me', (route) =>
    route.fulfill({ json: { fullName: 'Motion test', roles: ['CUSTOMER'] } }))
  await menu.route('**/api/v1/orders/context', (route) =>
    route.fulfill({ json: { reservationId: 1, tableId: 1, tableCode: 'A1', tableSessionId: 1 } }))
  const orderRequests = []
  await menu.route('**/api/v1/orders', (route) => {
    orderRequests.push(route.request().postDataJSON().items)
    return route.fulfill({ json: { orderNumber: 'MOTION-QA', totalAmount: 65000 } })
  })
  await menu.route('**/api/v1/menu', (route) => route.fulfill({ json: {
    categories: [...catalog.categories, { id: 3, name: 'Đồ uống' }, { id: 4, name: 'Món theo mùa' }],
    items: ['Gỏi cuốn', 'Cơm gà', 'Món mới'].map((name, index) => ({
      id: index + 1, categoryId: index + 1, name, price: 65000,
      description: ['Tôm thịt', 'Cơm gà hội an', 'Mô tả mới'][index],
    })).concat({ id: 4, categoryId: 4, name: 'Bánh theo mùa', description: 'Món mới của bếp', price: 65000 }),
  } }))

  const releaseRatings = Promise.withResolvers()
  await menu.route('**/api/v1/menu/ratings', async (route) => {
    await releaseRatings.promise
    await route.fulfill({ json: [{ menuItemId: 2, average: 4.5, count: 2 }] })
  })

  await menu.goto(url('/menu.html'))
  const search = menu.locator('#menu-search')
  await menu.locator('#menu-search-toggle').click()
  assert.deepEqual(await menu.locator('#menu-list .menu-item:visible h3').allTextContents(), ['Cơm gà'])
  await search.fill('goi cuon')
  assert.deepEqual(await menu.locator('.menu-item:visible h3').allTextContents(), ['Gỏi cuốn'])
  await search.clear()
  assert.equal(await menu.locator('.menu-item-rating:visible').count(), 0)
  releaseRatings.resolve()
  await menu.locator('.menu-item-rating .rating-num').waitFor()

  const filters = menu.locator('#menu-filters button')
  const stage = menu.locator('#menu-stage')
  const webglCanvas = stage.locator('.menu-transition')
  assert.match(await stage.locator('.menu-scene img').getAttribute('src'), /main-courses[^/]*\.webp/)
  const masks = await stage.evaluate((element) => ({
    stickyMask: getComputedStyle(element).maskImage,
    visualMask: getComputedStyle(element.querySelector('.menu-stage-visual')).maskImage,
    backdrop: getComputedStyle(element).backgroundColor,
  }))
  assert.equal(masks.stickyMask, 'none')
  assert.notEqual(masks.backdrop, 'rgba(0, 0, 0, 0)')
  assert.notEqual(masks.visualMask, 'none')
  await filters.nth(1).press('Enter')
  await webglCanvas.waitFor()
  await stage.locator('[data-scene="1"] img').waitFor()
  assert.match(await stage.locator('[data-scene="1"] img').getAttribute('src'), /starters[^/]*\.webp/)
  await filters.nth(1).press('ArrowRight')
  await menu.waitForFunction(() => document.querySelector('#menu-filters button:focus')?.ariaPressed === 'true')
  assert.equal(await menu.locator('#menu-filters button:focus').getAttribute('aria-pressed'), 'true')
  await menu.evaluate(() => {
    const buttons = document.querySelectorAll('#menu-filters button')
    buttons[1].click()
    buttons[0].click()
    buttons[2].click()
  })
  await menu.waitForFunction(() => document.querySelector('#menu-filters button:last-child').ariaPressed === 'true')
  await menu.waitForFunction(() => document.querySelectorAll('#menu-stage .menu-scene').length === 1)
  assert.match(await stage.locator('[data-scene="2"] img').getAttribute('src'), /beverages[^/]*\.webp/)
  assert.equal(await filters.nth(2).getAttribute('aria-pressed'), 'true')
  assert.deepEqual(await menu.locator('#menu-list .is-current .menu-item h3').allTextContents(), ['Món mới'])
  await menu.evaluate(() => document.querySelector('#menu-category-1').scrollIntoView({ block: 'start', behavior: 'instant' }))
  await menu.waitForFunction(() => document.querySelector('#menu-filters button:first-child').ariaPressed === 'true')
  assert.equal(await stage.locator('.menu-scene').last().getAttribute('data-scene'), '0')

  await filters.nth(1).click()
  await menu.waitForFunction(() => {
    const section = document.querySelector('#menu-category-2')
    return Math.abs(section.getBoundingClientRect().top - parseFloat(getComputedStyle(section).scrollMarginTop)) <= 2
  })
  await stage.scrollIntoViewIfNeeded()
  const stageBox = await stage.boundingBox()
  const middle = Math.round(stageBox.y + stageBox.height / 2)
  const cdp = await menu.context().newCDPSession(menu)
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: x == null ? [] : [{ x, y: middle }],
  })
  await touch('touchStart', Math.round(stageBox.x + stageBox.width - 20))
  for (const dx of [65, 110, 155]) await touch('touchMove', Math.round(stageBox.x + stageBox.width - dx))
  await touch('touchEnd')
  await menu.waitForFunction(() => document.querySelector('#menu-filters button:last-child').ariaPressed === 'true')
  assert.equal(await menu.evaluate(() => document.documentElement.scrollWidth), 320)

  await menu.emulateMedia({ reducedMotion: 'reduce' })
  await filters.first().click()
  await menu.locator('#menu-category-1.is-current').waitFor()
  assert.equal(await stage.locator('.menu-scene').count(), 1)
  assert.equal(await webglCanvas.isVisible(), false)
  await menu.locator('[data-language="en"]').click()
  assert.deepEqual(await filters.allTextContents(), ['Main Courses', 'Starters', 'Beverages'])
  assert.equal(await filters.first().getAttribute('title'), 'Main Courses')
  assert.deepEqual(await menu.locator('#menu-list h2').allTextContents(), ['Main Courses', 'Starters', 'Beverages'])
  assert.deepEqual(await menu.locator('#menu-list h3').allTextContents(), ['Chicken Rice', 'Fresh Spring Rolls', 'Món mới'])
  assert.equal(await menu.locator('#menu-list .price').count(), 0)
  await search.fill('banh theo mua')
  assert.deepEqual(await menu.locator('.menu-item:visible h3').allTextContents(), ['Bánh theo mùa'])
  await search.fill('chicken rice')
  assert.deepEqual(await menu.locator('.menu-item:visible h3').allTextContents(), ['Chicken Rice'])
  await menu.locator('#menu-results [data-detail="2"]').click()
  const detail = menu.locator('#menu-results .dish-detail.is-open')
  await detail.locator('.dish-price').waitFor()
  assert.match(await detail.locator('.dish-price').innerText(), /65,000/)
  await detail.getByRole('heading', { name: 'Guest reviews' }).waitFor()
  await detail.locator('[data-cart]').click()
  await menu.getByRole('status').filter({ hasText: 'Added “Chicken Rice”' }).waitFor()
  assert.equal(await menu.evaluate(() => JSON.parse(localStorage.getItem('rmsCart'))[0].name), 'Cơm gà')
  await detail.locator('[data-order]').click()
  await menu.getByRole('status').filter({ hasText: 'MOTION-QA' }).waitFor()
  assert.deepEqual(orderRequests, [[{ menuItemId: 2, quantity: 1 }]])
  await menu.keyboard.press('Escape')
  await menu.locator('#app-nav-cart').click()
  await menu.waitForURL(url('/cart.html'))
  await menu.getByText('Chicken Rice', { exact: true }).waitFor()
  await menu.getByRole('button', { name: 'Increase quantity of Chicken Rice' }).waitFor()
  await menu.locator('[data-language="vi"]').click()
  await menu.getByRole('button', { name: 'Tăng số lượng Cơm gà' }).waitFor()
  await menu.route('**/api/v1/orders/my', (route) => route.fulfill({ json: [{
    id: 1, orderNumber: 'MOTION-QA', status: 'PENDING', tableCode: 'A1',
    createdAt: '2025-01-02T12:00:00Z', totalAmount: 65000,
    items: [{ itemName: 'Cơm gà', quantity: 1, unitPrice: 65000 }],
  }] }))
  await menu.goto(url('/my-orders.html'))
  await menu.getByText('Cơm gà', { exact: true }).waitFor()
  await menu.locator('[data-language="en"]').click()
  await menu.getByText('Chicken Rice', { exact: true }).waitFor()
  await menu.close()
  console.log('320px: synchronized menu scenes, WebGL, swipe, keyboard, and bilingual menu, cart and order passed')

  const customer = await openPage(390)
  await customer.addInitScript(() => localStorage.setItem('accessToken', 'motion-test'))
  const accountRequested = Promise.withResolvers()
  const releaseAccount = Promise.withResolvers()
  await customer.route('**/api/v1/auth/me', async (route) => {
    accountRequested.resolve()
    await releaseAccount.promise
    await route.fulfill({ json: { fullName: 'Motion test', roles: ['CUSTOMER'] } })
  })
  await customer.route('**/api/v1/reservations/my', (route) => route.fulfill({ json: [] }))
  try {
    await customer.goto(url('/home.html'), { waitUntil: 'domcontentloaded' })
    await accountRequested.promise
    await assertHeading(customer, '#home-title.is-in')
  } finally {
    releaseAccount.resolve()
  }
  await customer.locator('#home-cta a[href="/reservations.html"]').click()
  await customer.waitForURL(url('/reservations.html'))
  await customer.waitForFunction(() => window.diningAnimations.some((name) => name.includes('dining-curtain-in')))
  await assertHeading(customer, 'h1.is-in')
  console.log('The home heading animates during a pending account check, and booking keeps its arrival motion')
  await customer.close()

  const narrow = await openPage(320)
  await narrow.goto(url('/home.html'))
  const question = narrow.locator('.home-details').first()
  await question.locator('summary').scrollIntoViewIfNeeded()
  await question.locator('summary').focus()
  await narrow.keyboard.press('Enter')
  assert.equal(await question.evaluate((item) => item.open), true)
  await narrow.locator('[data-language="en"]').evaluate((button) => {
    button.click()
    document.querySelector('[data-language="vi"]').click()
    button.click()
  })
  await narrow.waitForFunction(() => document.documentElement.lang === 'en')
  assert.equal(await question.evaluate((item) => item.open), true)
  const notes = narrow.locator('#contact-notes')
  await narrow.locator('#contact').evaluate((section) => section.scrollIntoView())
  await narrow.waitForFunction(() => document.querySelector('#contact').classList.contains('is-in'))
  assert.deepEqual(await narrow.locator('.home-contact-form').evaluate((form) => {
    const style = getComputedStyle(form)
    return [style.animationName, style.animationDuration, style.animationDelay]
  }), ['contact-rise', '0.7s', '0.7s'])
  await notes.focus()
  assert.equal(await notes.locator('+ .home-field-border').evaluate((border) =>
    getComputedStyle(border).animationName), 'trace-field')
  const initialHeight = (await notes.boundingBox()).height
  await notes.fill('Vui lòng cho tôi gửi lời nhắn.\n'.repeat(12))
  assert((await notes.boundingBox()).height > initialHeight)
  await narrow.locator('[data-language="vi"]').click()
  await narrow.waitForFunction(() => document.documentElement.lang === 'vi')
  assert.equal(await notes.evaluate((item) => item === document.activeElement), true)
  assert.equal(await notes.inputValue(), 'Vui lòng cho tôi gửi lời nhắn.\n'.repeat(12))
  assert.equal(await narrow.evaluate(() => document.documentElement.scrollWidth), 320)
  await narrow.keyboard.press('Tab')
  const submit = narrow.getByRole('button', { name: 'Tìm bàn trống' })
  assert.equal(await submit.evaluate((item) => item === document.activeElement), true)
  assert.equal(await submit.locator('.home-contact-button-letters span').nth(1).evaluate((letter) =>
    getComputedStyle(letter).transitionDelay), '0.045s')
  await narrow.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await narrow.locator('.home-contact-form').evaluate((item) => getComputedStyle(item).opacity), '1')
  await narrow.close()
  console.log('320px: FAQ, rapid language changes, textarea sizing, focus and reduced motion passed')

  const slowAccount = await openPage(390)
  const accountResponse = Promise.withResolvers()
  await slowAccount.addInitScript(() => localStorage.setItem('accessToken', 'motion-test'))
  await slowAccount.route('**/api/v1/auth/me', async (route) => {
    await accountResponse.promise
    await route.fulfill({ json: { fullName: 'Motion test', roles: ['CUSTOMER'] } })
  })
  let catalogRequests = 0
  await slowAccount.route('**/api/v1/menu', (route) => {
    assert.equal(route.request().headers().authorization, undefined)
    if (++catalogRequests === 1) return route.fulfill({ status: 503, json: {} })
    return route.fulfill({ json: catalog })
  })
  try {
    await slowAccount.goto(url('/menu.html'))
    await slowAccount.locator('#menu-retry').click()
    await slowAccount.locator('#menu-filters button').last().waitFor()
    assert.equal(await slowAccount.locator('.app-nav-brand').count(), 0)
    assert.equal(await slowAccount.locator('#menu-stage').evaluate((stage) => getComputedStyle(stage).position), 'sticky')
  } finally {
    accountResponse.resolve()
  }
  await slowAccount.locator('.app-nav-brand').waitFor()
  await slowAccount.close()

  for (const signedIn of [false, true]) {
    const page = await openPage(390, { timezoneId: 'Europe/London' })
    if (signedIn) await page.addInitScript(() => localStorage.setItem('accessToken', 'motion-test'))
    await page.route('**/api/v1/auth/me', (route) =>
      route.fulfill({ json: { fullName: 'Motion test', roles: ['CUSTOMER'] } }))
    await page.route('**/api/v1/auth/login', (route) =>
      route.fulfill({ json: { accessToken: 'motion-test', refreshToken: 'refresh-test' } }))
    await page.route('**/api/v1/reservations/my', (route) => route.fulfill({ json: [] }))
    const lookups = []
    await page.route('**/api/v1/tables/availability?**', (route) => {
      lookups.push(new URL(route.request().url()).searchParams)
      return route.fulfill({ json: lookups.length === 1 ? [] : [{ tableId: 7, tableCode: 'QA-7', capacity: 4 }] })
    })
    await page.route('**/api/v1/auth/register', (route) => route.fulfill({ status: 201, json: {} }))
    const bookings = []
    await page.route('**/api/v1/reservations', (route) => {
      bookings.push(route.request().postDataJSON())
      return route.fulfill({ status: 409, json: { code: 'RESERVATION_CONFLICT' } })
    })
    await page.goto(url('/home.html#contact'))
    await page.locator('#contact-date').fill('2098-02-03')
    await page.locator('#contact-start').fill('19:00')
    await page.locator('#contact-end').fill('18:00')
    await page.locator('#contact-guests').fill('4')
    await page.locator('#contact-notes').fill('Bàn yên tĩnh')
    await page.locator('#home-contact-form button[type=submit]').click()
    await page.locator('#home-contact-error').waitFor()
    await page.locator('#contact-end').fill('20:30')
    await page.locator('#home-contact-form button[type=submit]').click()
    await page.waitForURL(url('/reservations.html?from=home'))
    await page.getByText('Không còn bàn phù hợp.', { exact: false }).waitFor()
    assert.deepEqual(await page.locator('#search-form input, #search-form textarea').evaluateAll(
      (elements) => elements.map((element) => element.value),
    ), ['2098-02-03T19:00', '2098-02-03T20:30', '4', 'Bàn yên tĩnh'])
    assert.equal(lookups.length, 1)
    assert.equal(lookups[0].get('guestCount'), '4')
    assert.equal(lookups[0].get('start'), '2098-02-03T12:00:00.000Z')
    assert.equal(lookups[0].has('specialRequest'), false)
    await page.locator('#end').fill('2098-02-03T21:00')
    await page.locator('#availability').waitFor({ state: 'hidden' })
    await page.locator('#search-form button').click()
    await page.getByText('QA-7').waitFor()
    assert.equal(lookups.length, 2)
    if (!signedIn) {
      await page.locator('[data-book="7"]').click()
      await page.waitForURL(url('/login.html?next=reservations'))
      await page.locator('#login-register-link').click()
      await page.waitForURL(url('/register.html?next=reservations'))
      await page.locator('#fullName').fill('Motion test')
      await page.locator('#email').fill('test@example.com')
      await page.locator('#password').fill('test-password')
      await page.locator('#register-form button[type=submit]').click()
      await page.waitForURL(url('/login.html?next=reservations'))
      await page.locator('#email').fill('test@example.com')
      await page.locator('#password').fill('test-password')
      await page.locator('#login-form button[type=submit]').click()
      await page.waitForURL(url('/reservations.html?from=signin'))
      await page.locator('.avail-preferred button').waitFor()
      assert.equal(await page.locator('#specialRequest').inputValue(), 'Bàn yên tĩnh')
      assert.equal(bookings.length, 0)
    }
    await page.locator('[data-book="7"]').click()
    await page.waitForFunction(() => document.querySelector('#error').hidden === false)
    await page.waitForFunction(() => document.querySelector('#search-form button').disabled === false)
    assert.equal(lookups.length, signedIn ? 3 : 4)
    assert.equal(bookings[0].tableId, 7)
    await page.close()
    console.log(`Home reservation lookup passed (${signedIn ? 'signed in' : 'sign-in handoff'})`)
  }
} finally {
  await browser.close()
}
