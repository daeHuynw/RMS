import { statusCopy } from '../../status.js'
import { apiFeedback } from '../../feedback.js'
import { copy, setCopy, showCopy } from '../../localize.js'
import { api } from '../../api.js'
import { requireAdmin } from './requireAdmin.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml } from '../../utils.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const okEl = document.querySelector('#ok')
const loadingEl = document.querySelector('#loading')
const tableEl = document.querySelector('#category-table')
const bodyEl = document.querySelector('#category-body')
const form = document.querySelector('#category-form')
const formTitle = document.querySelector('#form-title')
const resetBtn = document.querySelector('#reset-btn')

let categories = []

function flash(message, isError) {
  errorEl.hidden = !isError
  okEl.hidden = isError
  showCopy(isError ? errorEl : okEl, message)
}

function resetForm() {
  form.categoryId.value = ''
  form.name.value = ''
  form.description.value = ''
  setCopy(formTitle, "Thêm danh mục", "Add category")
}

function render() {
  bodyEl.innerHTML = ''
  for (const cat of categories) {
    const tr = document.createElement('tr')
    tr.innerHTML = `
      <td>${escapeHtml(cat.name)}</td>
      <td class="muted">${escapeHtml(cat.description || '')}</td>
      <td><span class="badge ${cat.active ? 'badge-on' : 'badge-off'}">${statusCopy(cat.active ? 'ACTIVE' : 'INACTIVE')}</span></td>
      <td>
        <div class="admin-actions">
          <button type="button" data-edit="${cat.id}" class="btn-secondary" data-en="Edit">Sửa</button>
          <button type="button" data-toggle="${cat.id}" class="${cat.active ? 'btn-danger' : ''}">
            ${cat.active ? copy('Tắt', 'Disable') : copy('Bật', 'Enable')}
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
  categories = await api('/admin/categories')
  render()
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const id = form.categoryId.value
  const payload = {
    name: form.name.value.trim(),
    description: form.description.value.trim() || null,
  }
  try {
    if (id) {
      await api(`/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
      flash(["Đã cập nhật danh mục", "Category updated"], false)
    } else {
      await api('/admin/categories', { method: 'POST', body: JSON.stringify(payload) })
      flash(["Đã thêm danh mục", "Category added"], false)
    }
    resetForm()
    await load()
  } catch (err) {
    flash(apiFeedback(err, ["Lưu thất bại", "Could not save your changes"]), true)
  }
})

resetBtn.addEventListener('click', resetForm)

bodyEl.addEventListener('click', async (event) => {
  const action = event.target.closest?.('button')
  if (!action) return
  const editId = action.getAttribute('data-edit')
  const toggleId = action.getAttribute('data-toggle')
  if (editId) {
    const cat = categories.find((c) => String(c.id) === editId)
    if (!cat) return
    form.categoryId.value = cat.id
    form.name.value = cat.name
    form.description.value = cat.description || ''
    setCopy(formTitle, `Sửa #${cat.id}`, `Edit #${cat.id}`)
    return
  }
  if (toggleId) {
    const cat = categories.find((c) => String(c.id) === toggleId)
    if (!cat) return
    try {
      await api(`/admin/categories/${cat.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !cat.active }),
      })
      flash(cat.active ? ['Đã tắt danh mục', 'Category disabled'] : ['Đã bật danh mục', 'Category enabled'], false)
      await load()
    } catch (err) {
      flash(apiFeedback(err, ["Đổi trạng thái thất bại", "Could not update the status"]), true)
    }
  }
})

await requireAdmin()
await load()
