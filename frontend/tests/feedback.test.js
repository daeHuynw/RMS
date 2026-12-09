import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const { apiFeedback, hasBusinessMessage } = await import('../src/feedback.js')

const backend = fileURLToPath(new URL('../../backend/src/main/java/', import.meta.url))
// Mã do GlobalExceptionHandler/SecurityConfig sinh ra, hoặc lỗi 5xx: dùng câu chung theo mã HTTP là đúng.
const GENERIC = new Set([
  'VALIDATION_ERROR', 'MALFORMED_REQUEST', 'INVALID_PARAMETER', 'CONFLICT', 'DATA_ACCESS',
  'INTERNAL_ERROR', 'NOT_FOUND', 'UNAUTHORIZED', 'FORBIDDEN', 'IMAGE_STORE_FAILED',
])

function javaFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? javaFiles(path) : path.endsWith('.java') ? [path] : []
  })
}

function backendErrorCodes() {
  const codes = new Set()
  for (const file of javaFiles(backend)) {
    const source = readFileSync(file, 'utf8')
    for (const [, code] of source.matchAll(/ApiException\.(?:badRequest|conflict|tooManyRequests)\(\s*"([A-Z_]+)"/g)) codes.add(code)
    for (const [, code] of source.matchAll(/new ApiException\(\s*HttpStatus\.[A-Z_]+,\s*"([A-Z_]+)"/g)) codes.add(code)
  }
  return [...codes].filter((code) => !GENERIC.has(code)).sort()
}

const vi = (status, code, extra = {}) => apiFeedback({ status, code, message: 'Backend English message', ...extra })[0]

test('every backend business error code has its own Vietnamese message', () => {
  const codes = backendErrorCodes()
  assert.ok(codes.length > 40, `expected to find the backend error codes, found ${codes.length}`)
  const missing = codes.filter((code) => !hasBusinessMessage(code))
  assert.deepEqual(missing, [], `add Vietnamese and English messages for: ${missing.join(', ')}`)
})

test('the failures customers actually hit explain what went wrong', () => {
  assert.match(vi(409, 'EMAIL_EXISTS'), /email.*đã (được )?đăng ký/i)
  assert.match(vi(409, 'RESERVATION_OVERLAP'), /đã có (một )?lượt đặt/i)
  assert.match(vi(400, 'INVALID_PASSWORD'), /mật khẩu hiện tại/i)
  assert.match(vi(409, 'SESSION_HAS_OPEN_ORDERS'), /đơn/i)
  assert.match(vi(400, 'INVALID_DISCOUNT'), /mã giảm giá/i)
  assert.match(vi(409, 'DISCOUNT_ALREADY_USED'), /đã dùng/i)
  for (const code of ['EMAIL_EXISTS', 'RESERVATION_OVERLAP', 'SESSION_HAS_OPEN_ORDERS']) {
    assert.doesNotMatch(vi(409, code), /Dữ liệu đã thay đổi/, `${code} must not use the generic conflict message`)
  }
})

test('both languages come back for a business error', () => {
  const [viText, enText] = apiFeedback({ status: 409, code: 'EMAIL_EXISTS', message: 'Email already registered' })
  assert.ok(viText && enText && viText !== enText)
})

test('field validation still names the fields, and generic cases keep working', () => {
  const text = vi(400, 'VALIDATION_ERROR', { errors: [{ field: 'email', message: 'must be a well-formed email address' }] })
  assert.match(text, /Kiểm tra Email/)
  const [viText, enText] = apiFeedback({
    status: 400,
    code: 'VALIDATION_ERROR',
    message: 'Dữ liệu chưa hợp lệ.',
    errors: [{ field: 'items[0].quantity' }],
  })
  assert.match(viText, /Kiểm tra Số lượng/)
  assert.match(enText, /Check Quantity/)
  assert.match(apiFeedback({})[0], /Không kết nối được máy chủ/)
  assert.match(vi(500, 'INTERNAL_ERROR'), /Máy chủ đang gặp lỗi/)
  assert.match(vi(403, 'FORBIDDEN'), /không có quyền/)
  // Mã lạ, trạng thái lạ: dùng câu dự phòng của trang gọi
  assert.equal(apiFeedback({ status: 418, code: 'SOMETHING_NEW' }, ['Dự phòng', 'Fallback'])[0], 'Dự phòng')
})
