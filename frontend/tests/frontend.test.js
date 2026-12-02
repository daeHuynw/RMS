import assert from 'node:assert/strict'
import test from 'node:test'

const storage = new Map()
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
}

const { getLanguage, setLanguage, addMessages, translate } = await import('../src/i18n.js')
const { copy, setCopy } = await import('../src/localize.js')
const { money, formatDateTime } = await import('../src/utils.js')
const { api, saveTokens, accessToken, refreshToken } = await import('../src/api.js')
const { addToCart, getCart, removeOrderedItems } = await import('../src/cart.js')

test('language switches both ways and only updates bound display text', () => {
  assert.equal(getLanguage(), 'vi')
  const field = { value: 'Keep this note', textContent: '', setAttribute() {}, hasAttribute: () => false }
  addMessages({ 'test.welcome': { vi: 'Chào {name}', en: 'Hello {name}' } })
  setCopy(field, () => translate('test.welcome', { name: 'RMS' }), () => translate('test.welcome', { name: 'RMS' }))
  assert.equal(field.textContent, 'Chào RMS')

  setLanguage('en')
  setCopy(field, 'Chào RMS', translate('test.welcome', { name: 'RMS' }))
  assert.equal(field.textContent, 'Hello RMS')
  assert.equal(field.value, 'Keep this note')
  assert.equal(storage.get('rms-language'), 'en')
  assert.match(money(125000), /(?:₫|VND)\s?125,000/)

  setLanguage('vi')
  assert.match(money(125000), /125\.000\s₫/)
  assert.notEqual(formatDateTime('2026-12-02T18:00:00Z'), formatDateTime('2026-12-02T18:00:00Z', 'en-US'))
  assert.match(copy('<img>', 'A "quote"'), /data-en="A &quot;quote&quot;">&lt;img&gt;/)
})

test('ordering consumes only the submitted quantities', () => {
  addToCart({ id: 1, name: 'First dish', price: 50000 })
  const submitted = getCart()
  addToCart({ id: 1, name: 'First dish', price: 50000 })
  addToCart({ id: 2, name: 'Second dish', price: 75000 })
  removeOrderedItems(submitted)
  assert.deepEqual(getCart().map(({ id, quantity }) => [id, quantity]), [[1, 1], [2, 1]])
})

test('temporary refresh failures preserve tokens and allow another attempt', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  saveTokens('expired', 'valid-refresh')
  let refreshStatus = 503
  globalThis.fetch = async (url, options) => {
    if (url.endsWith('/auth/refresh')) {
      return refreshStatus === 200
        ? Response.json({ accessToken: 'new-access', refreshToken: 'new-refresh' })
        : Response.json({}, { status: refreshStatus })
    }
    return options.headers.get('Authorization') === 'Bearer new-access'
      ? Response.json({ fullName: 'Test User' })
      : Response.json({}, { status: 401 })
  }

  await assert.rejects(api('/auth/me'), { status: 503 })
  assert.equal(accessToken(), 'expired')
  assert.equal(refreshToken(), 'valid-refresh')
  refreshStatus = 200
  assert.equal((await api('/auth/me')).fullName, 'Test User')
  assert.equal(refreshToken(), 'new-refresh')

  saveTokens('expired', 'revoked')
  refreshStatus = 401
  await assert.rejects(api('/auth/me'), { status: 401 })
  assert.equal(accessToken(), null)
  assert.equal(refreshToken(), null)
})
