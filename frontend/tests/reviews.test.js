import assert from 'node:assert/strict'
import test from 'node:test'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }

const { starsText, ratingBadge } = await import('../src/pages/menu/reviews.js')
const { reviewControl } = await import('../src/pages/orders/review-form.js')

test('stars never round an average up past what guests gave', () => {
  assert.equal(starsText(5), '★★★★★')
  assert.equal(starsText(4.6), '★★★★★')
  assert.equal(starsText(4.5), '★★★★☆')
  assert.equal(starsText(1), '★☆☆☆☆')
  assert.equal(starsText(0), '☆☆☆☆☆')
  assert.equal(starsText(9), '★★★★★')
})

test('a dish without reviews says so instead of showing zero stars', () => {
  assert.match(ratingBadge(undefined), /Chưa có đánh giá/)
  assert.match(ratingBadge({ average: 4.3, count: 12 }), /4\.3[\s\S]*\(12\)/)
})

test('only paid orders offer a review button, once per dish', () => {
  const paid = { id: 7, status: 'COMPLETED' }
  const item = { menuItemId: 3, itemName: 'Phở bò', status: 'READY' }
  assert.match(reviewControl(paid, item, new Set(['7:3'])), /data-review="7:3"/)
  assert.match(reviewControl(paid, item, new Set()), /Đã đánh giá/)
  assert.equal(reviewControl({ id: 7, status: 'SERVED' }, item, new Set(['7:3'])), '')
  assert.equal(reviewControl(paid, { ...item, status: 'CANCELLED' }, new Set(['7:3'])), '')
})
