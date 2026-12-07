import { apiFeedback } from '../../feedback.js'
import { statusCopy, statusNames } from '../../status.js'
import { copy, setCopy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireAdmin } from './requireAdmin.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, moneyCopy } from '../../utils.js'
import { importDiningMenu } from './import-menu.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const loadingEl = document.querySelector('#loading')
const tableEl = document.querySelector('#item-table')
const bodyEl = document.querySelector('#item-body')
const form = document.querySelector('#item-form')
const imageForm = document.querySelector('#image-form')
const imageHint = document.querySelector('#image-hint')
const categorySelect = document.querySelector('#categoryId')
const formTitle = document.querySelector('#form-title')
const resetBtn = document.querySelector('#reset-btn')
const importBtn = document.querySelector('#import-menu')
const importStatus = document.querySelector('#import-status')

let categories = []
let items = []

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

function resetForm() {
  form.itemId.value = ''
  form.name.value = ''
  form.description.value = ''
  form.price.value = ''
  form.status.value = 'AVAILABLE'
  if (categories[0]) form.categoryId.value = categories[0].id
  setCopy(formTitle, "Thêm món", "Add dish")
  imageForm.hidden = true
  imageForm.file.value = ''
}

function fillCategories() {
  categorySelect.innerHTML = ''
  for (const cat of categories) {
    const opt = document.createElement('option')
    opt.value = cat.id
    setCopy(opt, cat.active ? cat.name : `${cat.name} (đã tắt)`, cat.active ? cat.name : `${cat.name} (disabled)`)
    categorySelect.append(opt)
  }
}

function thumbHtml(url) {
  if (!url) return '<span class="thumb-empty">No img</span>'
  return `<img class="thumb" src="${escapeHtml(url)}" alt="" />`
}

function render() {
  bodyEl.innerHTML = ''
  for (const item of items) {
    const tr = document.createElement('tr')
    tr.innerHTML = `
      <td>${thumbHtml(item.imageUrl)}</td>
      <td>
        <strong>${escapeHtml(item.name)}</strong><br />
        <span class="muted">${escapeHtml(item.categoryName || '')}</span><br />
        <span class="muted">${escapeHtml(item.description || '')}</span>
      </td>
      <td>${moneyCopy(item.price)}</td>
      <td><span class="badge ${item.status === 'AVAILABLE' ? 'badge-on' : 'badge-off'}">${statusCopy(item.status)}</span></td>
      <td>
        <div class="admin-actions">
          <button type="button" class="btn-secondary" data-edit="${item.id}" data-en="Edit">Sửa</button>
          <button type="button" data-toggle="${item.id}" class="${item.status === 'AVAILABLE' ? 'btn-danger' : ''}">
            ${item.status === 'AVAILABLE' ? copy('Ẩn', 'Hide') : copy('Hiện', 'Show')}
          </button>
        </div>
      </td>
    `
    bodyEl.append(tr)
  }
  tableEl.hidden = false
  loadingEl.hidden = true
}

async function load() {
  const selectedCategory = categorySelect.value
  ;[categories, items] = await Promise.all([api('/admin/categories'), api('/admin/menu')])
  fillCategories()
  if (categories.some(({ id }) => String(id) === selectedCategory)) categorySelect.value = selectedCategory
  render()
}

importBtn.addEventListener('click', async () => {
  importBtn.disabled = true
  errorEl.hidden = okEl.hidden = true
  setCopy(importStatus, 'Đang bổ sung món vào thực đơn…', 'Adding dishes to the menu…')
  try {
    const added = await importDiningMenu()
    await load()
    setCopy(importStatus,
      added ? `Đã thêm ${added} món vào thực đơn.` : 'Bộ thực đơn RMS đã có đủ món.',
      added ? `Added ${added} ${added === 1 ? 'dish' : 'dishes'} to the menu.` : 'The RMS menu is already complete.')
  } catch (err) {
    await load().catch(() => {})
    setCopy(importStatus, 'Bấm nhập lại để bổ sung các món còn thiếu.', 'Import again to add any remaining dishes.')
    flash(apiFeedback(err, ['Chưa nhập xong thực đơn', 'The menu import did not finish']), true)
  } finally {
    importBtn.disabled = false
  }
})

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const id = form.itemId.value
  const payload = {
    categoryId: Number(form.categoryId.value),
    name: form.name.value.trim(),
    description: form.description.value.trim() || null,
    price: Number(form.price.value),
    imageUrl: null,
    status: form.status.value,
  }
  try {
    if (id) {
      const current = items.find((i) => String(i.id) === id)
      payload.imageUrl = current?.imageUrl || null
      await api(`/admin/menu/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
      flash(["Đã cập nhật món", "Dish updated"], false)
    } else {
      const created = await api('/admin/menu', { method: 'POST', body: JSON.stringify(payload) })
      flash(["Đã thêm món", "Dish added"], false)
      form.itemId.value = created.id
      setCopy(formTitle, `Sửa #${created.id}`, `Edit #${created.id}`)
      imageForm.hidden = false
      setCopy(imageHint, `Tải ảnh cho món #${created.id}`, `Upload an image for dish #${created.id}`)
    }
    await load()
    if (!id) {
      const createdId = form.itemId.value
      const created = items.find((i) => String(i.id) === createdId)
      if (created) {
        form.itemId.value = created.id
        form.categoryId.value = created.categoryId
        form.name.value = created.name
        form.description.value = created.description || ''
        form.price.value = created.price
        form.status.value = created.status
        setCopy(formTitle, `Sửa #${created.id}`, `Edit #${created.id}`)
        imageForm.hidden = false
        setCopy(imageHint, `Tải ảnh cho món #${created.id}`, `Upload an image for dish #${created.id}`)
      }
    } else {
      resetForm()
    }
  } catch (err) {
    flash(apiFeedback(err, ["Lưu thất bại", "Could not save your changes"]), true)
  }
})

imageForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  const id = form.itemId.value
  const file = imageForm.file.files[0]
  if (!id || !file) {
    flash(["Chọn món và file ảnh trước", "Select a dish and an image first"], true)
    return
  }
  const body = new FormData()
  body.append('file', file)
  try {
    await api(`/admin/menu/${id}/image`, { method: 'POST', body })
    flash(["Đã upload ảnh", "Image uploaded"], false)
    imageForm.file.value = ''
    await load()
  } catch (err) {
    flash(apiFeedback(err, ["Upload thất bại", "Could not upload the image"]), true)
  }
})

resetBtn.addEventListener('click', resetForm)

bodyEl.addEventListener('click', async (event) => {
  const action = event.target.closest?.('button')
  if (!action) return
  const editId = action.getAttribute('data-edit')
  const toggleId = action.getAttribute('data-toggle')
  if (editId) {
    const item = items.find((i) => String(i.id) === editId)
    if (!item) return
    form.itemId.value = item.id
    form.categoryId.value = item.categoryId
    form.name.value = item.name
    form.description.value = item.description || ''
    form.price.value = item.price
    form.status.value = item.status
    setCopy(formTitle, `Sửa #${item.id}`, `Edit #${item.id}`)
    imageForm.hidden = false
    setCopy(imageHint, item.imageUrl ? `Ảnh hiện tại: ${item.imageUrl}` : 'Chưa có ảnh',
      item.imageUrl ? `Current image: ${item.imageUrl}` : 'No image yet')
    return
  }
  if (toggleId) {
    const item = items.find((i) => String(i.id) === toggleId)
    if (!item) return
    const next = item.status === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE'
    try {
      await api(`/admin/menu/${item.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      })
      const [vi, en] = statusNames(next)
      flash([`Đã đổi sang ${vi}`, `Changed to ${en}`], false)
      await load()
    } catch (err) {
      flash(apiFeedback(err, ["Đổi trạng thái thất bại", "Could not update the status"]), true)
    }
  }
})

await requireAdmin()
await load()
resetForm()
importBtn.disabled = false
