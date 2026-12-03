import { apiFeedback } from '../../feedback.js'
import { statusCopy } from '../../status.js'
import { setCopy, showCopy } from '../../localize.js'
import { Client } from '@stomp/stompjs'
import { api, accessToken } from '../../api.js'
import { requireKitchen } from './requireKitchen.js'
import { mountAppNav } from '../../nav.js'
import { escapeHtml, timeCopy } from '../../utils.js'

await mountAppNav()

const errorEl = document.querySelector('#error')
const queueErrorEl = document.querySelector('#queue-error')
const gridEl = document.querySelector('#ticket-grid')
const wsStatusEl = document.querySelector('#ws-status')

const NEXT = {
  PENDING: 'PREPARING',
  PREPARING: 'READY',
}

let latestQueueRequest = 0

function render(tickets) {
  gridEl.innerHTML = ''
  if (!tickets.length) {
    gridEl.innerHTML = '<p class="muted" data-en="No open kitchen tickets.">Không có ticket đang mở.</p>'
    return
  }
  for (const ticket of tickets) {
    const card = document.createElement('article')
    card.className = 'ticket-card'
    const items = (ticket.items || [])
      .map((item) => {
        const next = NEXT[item.status]
        return `
          <li class="ticket-item status-${escapeHtml(item.status)}">
            <div>
              <strong>${escapeHtml(item.name)}</strong> × ${item.quantity}
              ${item.note ? `<p class="muted">${escapeHtml(item.note)}</p>` : ''}
              <span class="badge">${statusCopy(item.status)}</span>
            </div>
            ${
              next
                ? `<button type="button" data-item="${item.id}" data-next="${next}">${statusCopy(next)}</button>`
                : '<span class="muted" data-en="Done">xong</span>'
            }
          </li>
        `
      })
      .join('')
    card.innerHTML = `
      <header>
        <strong>${escapeHtml(ticket.orderNumber)}</strong>
        <span class="muted">${escapeHtml(ticket.tableCode || '—')} · ${timeCopy(ticket.createdAt)}</span>
      </header>
      <ul>${items}</ul>
    `
    gridEl.append(card)
  }
}

async function refreshQueue() {
  const request = ++latestQueueRequest
  try {
    const tickets = await api('/kitchen/orders')
    if (request !== latestQueueRequest) return
    render(tickets)
    queueErrorEl.hidden = true
  } catch (err) {
    if (request !== latestQueueRequest) return
    showCopy(queueErrorEl, apiFeedback(err, ['Không tải được hàng đợi bếp', 'Could not load the kitchen queue']))
    queueErrorEl.hidden = false
  }
}

gridEl.addEventListener('click', async (event) => {
  const action = event.target.closest?.('button[data-item]')
  const itemId = action?.dataset.item
  const next = action?.dataset.next
  if (!itemId || !next) return
  errorEl.hidden = true
  try {
    await api(`/kitchen/order-items/${itemId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    })
    await refreshQueue()
  } catch (err) {
    showCopy(errorEl, apiFeedback(err, ['Cập nhật món thất bại', 'Could not update the dish']))
    errorEl.hidden = false
  }
})

function connectRealtime() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const client = new Client({
    brokerURL: `${protocol}//${window.location.host}/ws`,
    // Access token chỉ sống 30 phút. Trước MỖI lần (re)connect: gọi api() để nó tự refresh
    // nếu token đã hết hạn, rồi mới đọc token mới nhất — không chốt cứng header lúc tạo client.
    beforeConnect: async () => {
      try {
        await api('/auth/me')
      } catch {
        // Backend chưa lên / mất mạng: vẫn thử bằng token đang có, lần reconnect sau thử lại.
      }
      client.connectHeaders = { Authorization: `Bearer ${accessToken()}` }
    },
    reconnectDelay: 3000,
    onConnect: () => {
      setCopy(wsStatusEl, "Realtime: đã kết nối (/topic/kitchen/orders)", "Live updates connected")
      client.subscribe('/topic/kitchen/orders', refreshQueue)
      void refreshQueue()
    },
    onStompError: () => {
      setCopy(wsStatusEl, "Realtime lỗi — đang thử lại…", "Live updates unavailable. Reconnecting…")
    },
    onWebSocketClose: () => {
      setCopy(wsStatusEl, "Realtime mất kết nối — đang thử lại…", "Live connection lost. Reconnecting…")
    },
  })
  client.activate()
}

await requireKitchen()
void refreshQueue()
connectRealtime()
