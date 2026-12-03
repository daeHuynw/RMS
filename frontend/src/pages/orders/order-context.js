import { api } from '../../api.js'
import { apiFeedback } from '../../feedback.js'
import { setCopy, showCopy } from '../../localize.js'

export function bindOrderContext(hint, retry, { waiting, onReady }) {
  async function load() {
    retry.disabled = true
    hint.hidden = false
    setCopy(hint, 'Đang kiểm tra trạng thái bàn…', 'Checking table status…')

    let context
    try {
      context = await api('/orders/context')
    } catch (error) {
      const needsCheckIn = error.status === 404
      retry.hidden = needsCheckIn
      showCopy(hint, needsCheckIn ? waiting : apiFeedback(error, [
        'Không kiểm tra được trạng thái bàn.', 'Could not check table status.',
      ]))
      return
    } finally {
      retry.disabled = false
    }

    retry.hidden = true
    showCopy(hint, onReady(context))
  }

  retry.addEventListener('click', load)
  void load()
}
