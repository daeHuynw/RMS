import assert from 'node:assert/strict'
import test from 'node:test'

const storage = new Map()
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
}

const { highlight, formQuery, PAGE_SIZES } = await import('../src/list-controls.js')

test('search highlights ignore case and Vietnamese accents, like the database does', () => {
  assert.equal(highlight('Nguyễn Văn An', 'nguyen'), '<mark>Nguyễn</mark> Văn An')
  assert.equal(highlight('ĐỖ THỊ MAI', 'do'), '<mark>ĐỖ</mark> THỊ MAI')
  assert.equal(highlight('an.nguyen@rms-demo.test', 'AN'), '<mark>an</mark>.nguyen@rms-demo.test')
})

test('highlighted text is still escaped', () => {
  assert.equal(highlight('<img src=x onerror=alert(1)>', 'img'), '&lt;<mark>img</mark> src=x onerror=alert(1)&gt;')
  assert.equal(highlight('a<b>a', '<b>'), 'a<mark>&lt;b&gt;</mark>a')
  assert.equal(highlight('plain', ''), 'plain')
  assert.equal(highlight(null, 'x'), '')
})

test('the filter form becomes API parameters without empty fields, and "order" splits into sort and dir', () => {
  const entries = [['q', ' nguyen '], ['status', ''], ['from', '2026-12-01'], ['order', 'total,asc']]
  globalThis.FormData = class { constructor() { return entries } }
  const params = formQuery({})
  assert.equal(params.toString(), 'q=nguyen&from=2026-12-01&sort=total&dir=asc')
})

test('page sizes match what the backend accepts', () => {
  assert.deepEqual(PAGE_SIZES, [10, 20, 50, 100])
})
