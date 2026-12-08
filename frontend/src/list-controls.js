// Bộ lọc + phân trang dùng chung cho các danh sách quản trị (đơn, đặt bàn, người dùng, audit).
//
// Backend trả PageResponse: { items, page, size, total, totalPages, from, to }.
// Trang chỉ cần một <form> chứa các ô lọc (name = tên tham số API) và một phần tử pager.
// Riêng <select name="order"> có giá trị "field,dir" được tách thành sort + dir.
//
// Bộ lọc được lưu ở URL (gửi link cho người khác được) và localStorage (mở lại trang vẫn còn).
import { copy, setCopy } from './localize.js'
import { escapeHtml } from './utils.js'

export const PAGE_SIZES = [10, 20, 50, 100]
const DEBOUNCE_MS = 350

// Một ký tự → dạng so khớp: chữ thường, bỏ dấu ("Ễ" → "e", "Đ" → "d"). Giữ đúng 1 ký tự để vị trí khớp
// trên chuỗi đã bỏ dấu cũng là vị trí trên chuỗi gốc.
function fold(char) {
  const plain = char.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()
  if (plain.length === 1) return plain
  const lower = char.toLowerCase()
  return lower.length === char.length ? lower : char
}

/**
 * Tô <mark> các đoạn khớp từ khoá, không phân biệt hoa thường và dấu — giống cách MySQL so khớp,
 * nên "nguyen" tô được "Nguyễn". Escape từng đoạn nên an toàn khi gán innerHTML.
 */
export function highlight(text, query) {
  const source = String(text ?? '')
  const needle = [...String(query ?? '').trim()].map(fold)
  if (!needle.length) return escapeHtml(source)
  // So khớp trên mảng ký tự (theo code point) để vị trí luôn trùng với chuỗi gốc.
  const chars = [...source]
  const folded = chars.map(fold)
  const matchesAt = (i) => needle.every((c, k) => folded[i + k] === c)
  let html = ''
  let cursor = 0
  for (let i = 0; i + needle.length <= chars.length;) {
    if (!matchesAt(i)) { i += 1; continue }
    html += escapeHtml(chars.slice(cursor, i).join(''))
    html += `<mark>${escapeHtml(chars.slice(i, i + needle.length).join(''))}</mark>`
    i += needle.length
    cursor = i
  }
  return html + escapeHtml(chars.slice(cursor).join(''))
}

/** Đọc form thành tham số API (bỏ ô trống). */
export function formQuery(form) {
  const params = new URLSearchParams()
  for (const [name, raw] of new FormData(form)) {
    const value = String(raw).trim()
    if (!value) continue
    if (name === 'order') {
      const [sort, dir] = value.split(',')
      params.set('sort', sort)
      params.set('dir', dir)
    } else {
      params.set(name, value)
    }
  }
  return params
}

function fillForm(form, params) {
  for (const field of form.elements) {
    if (!field.name) continue
    const value = field.name === 'order'
      ? (params.has('sort') ? `${params.get('sort')},${params.get('dir') ?? 'desc'}` : '')
      : params.get(field.name) ?? ''
    if (field.name === 'order' && !value) continue
    field.value = value
  }
}

function pagerMarkup() {
  const sizes = PAGE_SIZES.map((n) => `<option value="${n}">${n}</option>`).join('')
  return `
    <p class="list-pager-summary muted" aria-live="polite" data-pager-summary></p>
    <label class="list-pager-size">${copy('Mỗi trang', 'Per page')}
      <select data-pager-size>${sizes}</select>
    </label>
    <div class="list-pager-nav">
      <button type="button" class="btn-secondary" data-pager-prev>${copy('‹ Trước', '‹ Prev')}</button>
      <span data-pager-page></span>
      <button type="button" class="btn-secondary" data-pager-next>${copy('Sau ›', 'Next ›')}</button>
    </div>
  `
}

/**
 * @param {object} options
 * @param {HTMLFormElement} options.form   ô lọc
 * @param {HTMLElement} options.pager      nơi vẽ thanh phân trang
 * @param {string} options.storageKey      khoá localStorage riêng mỗi trang
 * @param {(params: URLSearchParams) => Promise<object>} options.fetchPage  gọi API, trả PageResponse
 * @param {(page: object, query: string) => void} options.render  vẽ danh sách
 * @param {(error: unknown) => void} options.onError
 * @param {number} [options.defaultSize=20]
 */
export function createListControls({ form, pager, storageKey, fetchPage, render, onError, defaultSize = 20 }) {
  pager.innerHTML = pagerMarkup()
  const summaryEl = pager.querySelector('[data-pager-summary]')
  const sizeEl = pager.querySelector('[data-pager-size]')
  const prevEl = pager.querySelector('[data-pager-prev]')
  const nextEl = pager.querySelector('[data-pager-next]')
  const pageEl = pager.querySelector('[data-pager-page]')

  const fromUrl = new URLSearchParams(window.location.search)
  const saved = fromUrl.toString() ? fromUrl : new URLSearchParams(localStorage.getItem(storageKey) ?? '')
  fillForm(form, saved)
  const state = {
    page: Math.max(0, Number(saved.get('page')) || 0),
    size: PAGE_SIZES.includes(Number(saved.get('size'))) ? Number(saved.get('size')) : defaultSize,
    last: null,
  }
  sizeEl.value = String(state.size)

  let requestId = 0
  let timer = null

  async function load() {
    const params = formQuery(form)
    params.set('page', String(state.page))
    params.set('size', String(state.size))
    const query = params.toString()
    history.replaceState(null, '', `${window.location.pathname}?${query}`)
    localStorage.setItem(storageKey, query)

    const mine = ++requestId
    pager.setAttribute('aria-busy', 'true')
    prevEl.disabled = true
    nextEl.disabled = true
    try {
      const page = await fetchPage(params)
      if (mine !== requestId) return // đã có yêu cầu mới hơn; bỏ kết quả cũ
      // Lọc làm số trang giảm (vd đang ở trang 8 mà chỉ còn 3 trang): quay về trang cuối còn dữ liệu.
      if (page.items.length === 0 && page.page > 0 && page.totalPages > 0) {
        state.page = page.totalPages - 1
        return load()
      }
      state.last = page
      render(page, params.get('q') ?? '')
      setCopy(summaryEl,
        () => page.total ? `Hiển thị ${page.from}–${page.to} / ${page.total}` : 'Không có kết quả phù hợp',
        () => page.total ? `Showing ${page.from}–${page.to} of ${page.total}` : 'No matching results')
      setCopy(pageEl,
        () => `Trang ${page.totalPages ? page.page + 1 : 0}/${page.totalPages}`,
        () => `Page ${page.totalPages ? page.page + 1 : 0}/${page.totalPages}`)
      prevEl.disabled = page.page <= 0
      nextEl.disabled = page.page + 1 >= page.totalPages
    } catch (error) {
      if (mine === requestId) onError(error)
    } finally {
      if (mine === requestId) pager.removeAttribute('aria-busy')
    }
  }

  function restart() {
    state.page = 0
    return load()
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    clearTimeout(timer)
    restart()
  })
  // Ô chữ: chờ người dùng ngừng gõ rồi mới gọi API (debounce). Ô chọn / ngày: gọi ngay.
  form.addEventListener('input', (event) => {
    if (!event.target.matches('input[type="search"], input[type="text"], input:not([type])')) return
    clearTimeout(timer)
    timer = setTimeout(restart, DEBOUNCE_MS)
  })
  form.addEventListener('change', (event) => {
    if (event.target.matches('input[type="search"], input[type="text"], input:not([type])')) return
    restart()
  })
  form.addEventListener('reset', () => {
    clearTimeout(timer)
    setTimeout(restart) // chờ trình duyệt xoá xong giá trị các ô
  })
  sizeEl.addEventListener('change', () => {
    state.size = Number(sizeEl.value)
    restart()
  })
  prevEl.addEventListener('click', () => {
    state.page -= 1
    load()
  })
  nextEl.addEventListener('click', () => {
    state.page += 1
    load()
  })

  return { reload: load, restart }
}
