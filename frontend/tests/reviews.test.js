import assert from 'node:assert/strict'
import test from 'node:test'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }

const { starsText, ratingBadge, distributionHtml, reviewHtml } = await import('../src/pages/menu/reviews.js')
const { reviewSlot, slotHtml } = await import('../src/pages/orders/review-form.js')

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

test('only completed, non-cancelled dishes get a review slot', () => {
  const paid = { id: 7, status: 'COMPLETED' }
  const item = { menuItemId: 3, itemName: 'Phở bò', status: 'READY' }
  assert.match(reviewSlot(paid, item), /data-key="7:3"/)
  assert.equal(reviewSlot({ id: 7, status: 'SERVED' }, item), '')
  assert.equal(reviewSlot(paid, { ...item, status: 'CANCELLED' }), '')
})

test('a slot offers Review before reviewing and Edit/Delete after', () => {
  const state = { canReview: new Set(['7:3']), mine: new Map() }
  assert.match(slotHtml('7:3', state), /data-review/)
  assert.equal(slotHtml('7:9', state), '')

  state.mine.set('7:3', { id: 1, rating: 4, hidden: false, adminReply: 'Cảm ơn bạn' })
  const html = slotHtml('7:3', state)
  assert.match(html, /data-edit/)
  assert.match(html, /data-delete/)
  assert.match(html, /Cảm ơn bạn/)
  assert.doesNotMatch(html, /data-review/)
})

test('distribution bars scale to the most common star level', () => {
  const html = distributionHtml({ average: 4.3, count: 3, stars: [0, 0, 1, 0, 2] })
  assert.match(html, /4\.3/)
  assert.match(html, /width:100%/)
  assert.match(html, /width:50%/)
})

test('restaurant replies render under the review and escape HTML', () => {
  const html = reviewHtml({
    reviewerName: '<b>Phong</b>', rating: 2, comment: 'Nguội',
    adminReply: 'Xin lỗi <script>', repliedAt: null, createdAt: '2026-12-05T03:00:00Z',
  })
  assert.match(html, /review-reply/)
  assert.match(html, /&lt;script&gt;/)
  assert.match(html, /&lt;b&gt;Phong/)
})
