import { apiFeedback } from '../../feedback.js'
import { statusCopy } from '../../status.js'
import { getLocale, onLanguageChange } from '../../i18n.js'
import { copy, setCopy, showCopy, translated } from '../../localize.js'
import { api } from '../../api.js'
import { fetchMe } from '../../auth.js'
import { requireAdmin } from './requireAdmin.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, money, moneyCopy } from '../../utils.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const form = document.querySelector('#range-form')
const overviewEl = document.querySelector('#overview')
const revenueChartEl = document.querySelector('#revenue-chart')
const revenueEl = document.querySelector('#revenue-list')
const orderEl = document.querySelector('#order-stats')
const topEl = document.querySelector('#top-list')
const peakChartEl = document.querySelector('#peak-chart')
const peakEl = document.querySelector('#peak-list')
const notifList = document.querySelector('#notif-list')
const notifUnread = document.querySelector('#notif-unread')

function showError(message) {
  errorEl.hidden = false
  showCopy(errorEl, message)
}

/** Chỉ về login khi session thật sự mất — không xóa token vì một API admin lỗi. */
async function explainLoadError(err) {
  if (err.status === 403) {
    showError(["Tài khoản không có quyền ADMIN cho API này (403).", "Administrator access is required (403)."])
    return
  }
  if (err.status === 401) {
    const me = await fetchMe()
    if (!me) {
      showError(["Phiên đăng nhập hết hạn. Hãy đăng nhập lại.", "Your session expired. Sign in again."])
      window.setTimeout(() => {
      window.location.href = '/login.html'
      }, 1200)
      return
    }
    showError(
      apiFeedback(err, ['Không xác thực được yêu cầu bảng điều khiển.', 'Could not authenticate the dashboard request.']),
    )
    return
  }
  showError(apiFeedback(err, ["Tải dashboard thất bại", "Could not load the dashboard"]))
}

function moneyShort(value) {
  const n = Number(value || 0)
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}${translated('tr', 'M')}`
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`
  return String(Math.round(n))
}

function localIsoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function defaultRange() {
  const to = new Date()
  const from = new Date()
  from.setDate(to.getDate() - 7)
  form.from.value = localIsoDate(from)
  form.to.value = localIsoDate(to)
}

function eachDay(fromIso, toIso) {
  const days = []
  const cursor = new Date(`${fromIso}T00:00:00`)
  const end = new Date(`${toIso}T00:00:00`)
  while (cursor <= end) {
    days.push(localIsoDate(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return days
}

function shortDayLabel(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(getLocale(), { month: 'numeric', day: 'numeric' })
}

/**
 * Pure SVG bar chart — no chart library.
 * @param {{ label: string, value: number, title?: string }[]} points
 */
function renderBarChart(container, points, { formatTip, barClass = 'dash-bar' } = {}) {
  if (!points.length) {
    container.innerHTML = '<p class="muted" data-en="No chart data.">Chưa có dữ liệu để vẽ biểu đồ.</p>'
    return
  }

  const max = Math.max(...points.map((p) => Number(p.value) || 0), 1)
  const W = 720
  const H = 220
  const pad = { t: 20, r: 12, b: 40, l: 52 }
  const innerW = W - pad.l - pad.r
  const innerH = H - pad.t - pad.b
  const gap = Math.min(8, innerW / points.length / 4)
  const barW = Math.max(4, (innerW - gap * (points.length - 1)) / points.length)
  const labelEvery = points.length > 16 ? Math.ceil(points.length / 12) : 1

  const gridYs = [0, 0.5, 1].map((t) => {
    const y = pad.t + innerH * (1 - t)
    const val = max * t
    return `<line class="dash-gridline" x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" />
      <text class="dash-axis" x="${pad.l - 8}" y="${y + 4}" text-anchor="end">${escapeHtml(moneyShort(val))}</text>`
  })

  const bars = points
    .map((p, i) => {
      const v = Number(p.value) || 0
      const h = (v / max) * innerH
      const x = pad.l + i * (barW + gap)
      const y = pad.t + innerH - h
      const tip = formatTip ? formatTip(p) : `${p.label}: ${v}`
      const showLabel = i % labelEvery === 0 || i === points.length - 1
      const label = showLabel
        ? `<text class="dash-axis" x="${x + barW / 2}" y="${H - 12}" text-anchor="middle">${escapeHtml(p.label)}</text>`
        : ''
      return `<g>
        <rect class="${barClass}${v === max && v > 0 ? ' is-peak' : ''}" x="${x}" y="${y}" width="${barW}" height="${Math.max(h, v > 0 ? 2 : 0)}" rx="3">
          <title>${escapeHtml(tip)}</title>
        </rect>
        ${label}
      </g>`
    })
    .join('')

  container.innerHTML = `
    <svg class="dash-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      ${gridYs.join('')}
      ${bars}
    </svg>
  `
}

async function loadDashboard() {
  const q = new URLSearchParams({ from: form.from.value, to: form.to.value })
  const [overview, revenue, orders, top, peak] = await Promise.all([
    api(`/admin/dashboard/overview?${q}`),
    api(`/admin/dashboard/revenue?${q}`),
    api(`/admin/dashboard/orders?${q}`),
    api(`/admin/dashboard/top-selling?${q}&limit=8`),
    api(`/admin/dashboard/peak-hours?${q}`),
  ])

  renderDashboard({ overview, revenue, orders, top, peak, from: form.from.value, to: form.to.value })
}

let dashboardData
onLanguageChange(() => { if (dashboardData) renderDashboard(dashboardData) })

function renderDashboard(data) {
  dashboardData = data
  const { overview, revenue, orders, top, peak, from, to } = data
  overviewEl.hidden = false
  overviewEl.innerHTML = `
    <div class="dash-card"><strong>${overview.orderCount}</strong><span data-en="Orders">Đơn</span></div>
    <div class="dash-card"><strong>${overview.customerCount}</strong><span data-en="Signed-in guests">Khách (đã login)</span></div>
    <div class="dash-card"><strong>${moneyCopy(overview.revenue)}</strong><span data-en="Revenue">Doanh thu</span></div>
    <div class="dash-card"><strong>${overview.occupiedTables}/${overview.reservedTables}/${overview.availableTables}</strong><span data-en="Occupied / reserved / available">OCC/RES/AVL</span></div>
  `

  const byDay = new Map((revenue.daily || []).map((r) => [String(r.day).slice(0, 10), Number(r.revenue) || 0]))
  const revenuePoints = eachDay(from, to).map((day) => ({
    label: shortDayLabel(day),
    value: byDay.get(day) || 0,
    title: day,
  }))
  renderBarChart(revenueChartEl, revenuePoints, {
    formatTip: (p) => `${p.title}: ${money(p.value)}`,
    barClass: 'dash-bar dash-bar-revenue',
  })

  revenueEl.innerHTML = (revenue.daily || []).length
    ? `<ul>${revenue.daily.map((r) => `<li>${escapeHtml(String(r.day).slice(0, 10))} · ${moneyCopy(r.revenue)}</li>`).join('')}</ul>
       <p><strong>${copy('Tổng:', 'Total:')} ${moneyCopy(revenue.total)}</strong></p>`
    : '<p class="muted" data-en="No successful payments in this period.">Chưa có thanh toán SUCCESS trong khoảng.</p>'

  orderEl.innerHTML = `
    <p>${copy('Tổng', 'Total')} ${orders.total} · ${copy('Hủy', 'Cancelled')} ${orders.cancelled} · ${copy('tỉ lệ', 'rate')} ${(Number(orders.cancellationRate) * 100).toFixed(1)}%</p>
    <ul>${(orders.byStatus || []).map((s) => `<li>${statusCopy(s.status)} · ${s.total}</li>`).join('')}</ul>
  `

  topEl.innerHTML = (top || []).length
    ? `<ul>${top.map((t) => `<li>${escapeHtml(t.itemName)} × ${t.quantitySold} · ${moneyCopy(t.revenue)}</li>`).join('')}</ul>`
    : '<p class="muted" data-en="No completed dishes.">Chưa có món COMPLETED.</p>'

  const byHour = new Map((peak || []).map((p) => [Number(p.hour), Number(p.total) || 0]))
  const peakPoints = Array.from({ length: 24 }, (_, hour) => ({
    label: String(hour).padStart(2, '0'),
    value: byHour.get(hour) || 0,
  }))
  renderBarChart(peakChartEl, peakPoints, {
    formatTip: (p) => `${p.label}:00 · ${p.value} ${translated('đơn', 'orders')}`,
    barClass: 'dash-bar dash-bar-peak',
  })

  const peakSorted = [...(peak || [])].sort((a, b) => Number(b.total) - Number(a.total)).slice(0, 5)
  peakEl.innerHTML = peakSorted.length
    ? `<p class="muted" data-en="Peak hours:">Top giờ:</p><ul>${peakSorted
        .map((p) => `<li>${String(p.hour).padStart(2, '0')}:00 · ${p.total} ${copy('đơn', 'orders')}</li>`)
        .join('')}</ul>`
    : '<p class="muted" data-en="No hourly data.">Chưa có dữ liệu giờ.</p>'
}

async function loadNotifications() {
  const [count, rows] = await Promise.all([
    api('/notifications/unread-count'),
    api('/notifications'),
  ])
  setCopy(notifUnread, `Chưa đọc: ${count.unread}`, `Unread: ${count.unread}`)
  notifList.innerHTML = rows.length
    ? `<ul>${rows.map((n) => `<li class="${n.read ? 'muted' : ''}"><strong>${escapeHtml(n.title)}</strong> · ${escapeHtml(n.content || '')}</li>`).join('')}</ul>`
    : '<p class="muted" data-en="No notifications.">Không có thông báo.</p>'
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  errorEl.hidden = true
  try {
    await loadDashboard()
  } catch (err) {
    await explainLoadError(err)
  }
})

document.querySelector('#notif-read-all').addEventListener('click', async () => {
  try {
    await api('/notifications/read-all', { method: 'PATCH' })
    await loadNotifications()
  } catch (err) {
    await explainLoadError(err)
  }
})

await requireAdmin()
defaultRange()
try {
  await loadDashboard()
  await loadNotifications()
} catch (err) {
  await explainLoadError(err)
}
