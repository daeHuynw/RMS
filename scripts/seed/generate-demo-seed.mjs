// Sinh file Flyway V18__demo_data.sql: dữ liệu mẫu "kể được câu chuyện" cho 30 ngày gần nhất.
//
// Chạy lại:  node scripts/seed/generate-demo-seed.mjs
// Kết quả luôn giống nhau (PRNG có seed cố định). File SQL dùng thời gian TƯƠNG ĐỐI theo lúc migration chạy
// (UTC_DATE()), nên deploy hôm nào thì biểu đồ doanh thu cũng có đủ 30 ngày trước đó.
//
// Quy ước an toàn:
// - Mọi INSERT theo khoá tự nhiên đều có NOT EXISTS: chạy trên DB đã có dữ liệu thật (Railway) không bị trùng.
// - Tài khoản mẫu có password_hash không phải BCrypt → không ai đăng nhập được bằng chúng.
// - Không có mật khẩu hay secret nào trong file sinh ra.
import { writeFileSync } from 'node:fs'
import { menuCourses } from '../../frontend/src/menu-catalog.js'

const OUT = new URL('../../backend/src/main/resources/db/migration/V18__demo_data.sql', import.meta.url)
const NO_LOGIN_HASH = 'SEED-ACCOUNT-LOGIN-DISABLED'
const TAX_RATE = 0.08
const DAYS = 30

// ---------- tiện ích ----------
let state = 20261212
function rand() { // mulberry32
  state |= 0; state = (state + 0x6d2b79f5) | 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const int = (min, max) => min + Math.floor(rand() * (max - min + 1))
const pick = (list) => list[Math.floor(rand() * list.length)]
const chance = (p) => rand() < p
const shuffle = (list) => list.map((v) => [rand(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v)
const q = (value) => value == null ? 'NULL' : `'${String(value).replaceAll("'", "''")}'`
const money = (n) => n.toFixed(2)
const round2 = (n) => Math.round(n * 100) / 100
const base36 = (len) => Array.from({ length: len }, () => '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'[int(0, 35)]).join('')
// Giờ nhà hàng (UTC+7) → biểu thức UTC. day < 0 là quá khứ, phút tính từ 00:00 giờ địa phương.
const at = (day, localMinute) => `TIMESTAMP(UTC_DATE()) + INTERVAL ${day * 1440 + localMinute - 420} MINUTE`
const notFuture = (expr) => `LEAST(${expr}, UTC_TIMESTAMP(3) - INTERVAL 1 HOUR)`
const userId = (email) => `(SELECT id FROM users WHERE email = ${q(email)})`
const itemId = (name) => `(SELECT id FROM menu_items WHERE name = ${q(name)} ORDER BY id LIMIT 1)`
const tableId = (code) => `(SELECT id FROM dining_tables WHERE table_code = ${q(code)})`

const out = []
const sql = (line = '') => out.push(line)

// ---------- dữ liệu nền ----------
const tables = [
  ['T01', 2, 'Tầng 1'], ['T02', 4, 'Tầng 1'], ['T03', 4, 'Sân vườn'], ['T04', 6, 'VIP'],
  ['T05', 2, 'Tầng 1'], ['T06', 4, 'Tầng 1'], ['T07', 4, 'Tầng 2'], ['T08', 6, 'Tầng 2'],
  ['T09', 8, 'Tầng 2'], ['T10', 4, 'Sân vườn'], ['T11', 2, 'Sân vườn'], ['T12', 10, 'VIP'],
]

const staff = [
  ['Trần Minh Thư', 'thu.tran.staff@rms-demo.test', 'STAFF'],
  ['Phạm Gia Huy', 'huy.pham.staff@rms-demo.test', 'STAFF'],
  ['Đỗ Thị Mai', 'mai.do.staff@rms-demo.test', 'STAFF'],
  ['Lê Quốc Bảo', 'bao.le.kitchen@rms-demo.test', 'KITCHEN'],
  ['Võ Thanh Tâm', 'tam.vo.kitchen@rms-demo.test', 'KITCHEN'],
]
const waiters = staff.filter(([, , role]) => role === 'STAFF').map(([, email]) => email)

const lastNames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương']
const middle = ['Văn', 'Thị', 'Minh', 'Ngọc', 'Gia', 'Thanh', 'Hoài', 'Quốc', 'Bảo', 'Khánh']
const firstNames = ['An', 'Bình', 'Châu', 'Dũng', 'Giang', 'Hà', 'Hải', 'Hạnh', 'Hiếu', 'Hoa', 'Hùng', 'Khoa', 'Lan', 'Linh',
  'Long', 'Mai', 'Nam', 'Nga', 'Nhung', 'Phong', 'Phúc', 'Quân', 'Quỳnh', 'Sơn', 'Tâm', 'Thảo', 'Trang', 'Trí', 'Tú', 'Vy']
const ascii = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D').toLowerCase()

const customers = []
const usedEmails = new Set()
while (customers.length < 40) {
  const last = pick(lastNames); const mid = pick(middle); const first = pick(firstNames)
  const email = `${ascii(first)}.${ascii(last)}${int(80, 99)}@rms-demo.test`
  if (usedEmails.has(email)) continue
  usedEmails.add(email)
  customers.push({
    name: `${last} ${mid} ${first}`,
    email,
    phone: `09${int(10000000, 99999999)}`,
    active: customers.length < 37, // 3 tài khoản bị khoá: minh hoạ soft delete / khoá tài khoản
    joinedDaysAgo: int(32, 120),
  })
}
const activeCustomers = customers.filter((c) => c.active)

const dishes = menuCourses.flatMap((course, courseIndex) =>
  course.dishes.map((d) => ({ name: d.names[0], price: d.price, description: d.storedDescription, course: course.names[0], courseIndex })))
const mains = dishes.filter((d) => d.courseIndex === 0)
const starters = dishes.filter((d) => d.courseIndex === 1)
const drinks = dishes.filter((d) => d.courseIndex === 2)
const popular = new Set(['Phở bò', 'Cơm gà', 'Gỏi cuốn', 'Cà phê sữa đá', 'Trà đào', 'Bò kho sả, bánh mì', 'Chả giò nấm', 'Tôm nướng muối ớt'])
const weighted = (list) => list.flatMap((d) => popular.has(d.name) ? [d, d, d] : [d])

const discounts = [
  // code, mô tả, loại, giá trị, tối thiểu, tối đa, giới hạn, bắt đầu (ngày), kết thúc (ngày), active
  ['CHAOBAN10', 'Giảm 10% cho khách mới, tối đa 50.000đ', 'PERCENTAGE', 10, 200000, 50000, 200, -45, 60, true],
  ['GIAM50K', 'Giảm 50.000đ cho hoá đơn từ 500.000đ', 'FIXED_AMOUNT', 50000, 500000, null, 100, -30, 30, true],
  ['TRUA15', 'Giảm 15% bữa trưa tháng trước (đã hết hạn)', 'PERCENTAGE', 15, 150000, 60000, 50, -40, -12, true],
  ['NHOM8', 'Giảm 8% cho nhóm đông, tối đa 120.000đ', 'PERCENTAGE', 8, 800000, 120000, null, -30, 90, true],
  ['VIP20', 'Mã nội bộ cho khách VIP (đang tạm ngưng)', 'PERCENTAGE', 20, 300000, 200000, 20, -60, 120, false],
]
const discountUses = new Map(discounts.map(([code]) => [code, 0]))
const usedByUser = new Set()

const notes = ['Ít cay', 'Không hành', 'Thêm đá riêng', 'Mang đồ uống ra trước', 'Một phần cho trẻ em', null, null, null, null, null]
const requests = ['Bàn gần cửa sổ', 'Có ghế trẻ em', 'Sinh nhật, xin chuẩn bị nến', 'Khách lớn tuổi, bàn tầng 1', 'Yên tĩnh để tiếp khách', null, null, null]
const cancelReasons = ['Khách đổi món', 'Khách gọi nhầm bàn', 'Hết nguyên liệu, đã báo khách', 'Khách huỷ vì chờ lâu']
const comments = {
  5: ['Rất ngon, sẽ quay lại!', 'Nước dùng đậm đà, phục vụ nhanh.', 'Món trình bày đẹp, vị vừa miệng.', 'Đúng vị truyền thống, cả nhà đều thích.', 'Tuyệt vời, giá hợp lý.'],
  4: ['Ngon, chỉ hơi lâu một chút.', 'Vị ổn, phần ăn vừa đủ.', 'Khá ngon, nhân viên thân thiện.', 'Sẽ thử thêm món khác lần sau.'],
  3: ['Bình thường, chưa thật sự ấn tượng.', 'Hơi mặn so với khẩu vị của mình.', 'Tạm ổn, cần nóng hơn khi mang ra.'],
  2: ['Món ra nguội, hơi thất vọng.', 'Phần ăn nhỏ so với giá.'],
  1: ['Chờ quá lâu và món không đúng như mô tả.'],
}
const replies = ['Cảm ơn bạn đã ủng hộ nhà hàng!', 'Nhà hàng đã ghi nhận góp ý và báo lại bếp. Cảm ơn bạn!',
  'Rất xin lỗi vì trải nghiệm chưa tốt, lần tới nhà hàng sẽ phục vụ chu đáo hơn.', 'Hẹn gặp lại bạn sớm nhé!']

// ---------- phần đầu file ----------
sql('-- Dữ liệu mẫu cho demo và báo cáo: khách, nhân viên, bàn, thực đơn RMS (36 món), đặt bàn, phiên bàn,')
sql('-- đơn hàng, món trong đơn, thanh toán, hoá đơn, mã giảm giá, đánh giá món, thông báo, nhật ký audit.')
sql('-- FILE SINH TỰ ĐỘNG bởi scripts/seed/generate-demo-seed.mjs — sửa script rồi sinh lại, đừng sửa tay.')
sql('--')
sql('-- Thời gian tính tương đối theo lúc migration chạy (UTC_DATE()), nên dữ liệu luôn phủ 30 ngày gần nhất.')
sql('-- Mọi INSERT theo khoá tự nhiên có NOT EXISTS: chạy an toàn trên DB đã có dữ liệu thật.')
sql(`-- Tài khoản mẫu (@rms-demo.test) có password_hash '${NO_LOGIN_HASH}' (không phải BCrypt) → không đăng nhập được.`)
sql()

// ---------- bàn ----------
sql('-- Bàn: thêm T05–T12 (T01–T04 có từ V7)')
for (const [code, capacity, area] of tables) {
  sql(`INSERT INTO dining_tables (table_code, capacity, area, status) SELECT ${q(code)}, ${capacity}, ${q(area)}, 'AVAILABLE' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM dining_tables WHERE table_code = ${q(code)});`)
}
sql()

// ---------- thực đơn ----------
sql('-- Thực đơn RMS: 3 nhóm món như frontend/src/menu-catalog.js (trước đây chỉ nhập được bằng nút admin)')
for (const course of menuCourses) {
  sql(`INSERT INTO categories (name, description, is_active) SELECT ${q(course.names[0])}, ${q(course.intro[0].slice(0, 500))}, TRUE FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = ${q(course.names[0])});`)
}
for (const d of dishes) {
  sql(`INSERT INTO menu_items (category_id, name, description, price, status) SELECT (SELECT id FROM categories WHERE name = ${q(d.course)} ORDER BY id LIMIT 1), ${q(d.name)}, ${q(d.description)}, ${money(d.price)}, 'AVAILABLE' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = ${q(d.name)});`)
}
sql()

// ---------- người dùng ----------
sql('-- Nhân viên và khách mẫu (không đăng nhập được)')
const addUser = (name, email, phone, active, role, daysAgo) => {
  sql(`INSERT INTO users (full_name, email, password_hash, phone, is_active, created_at) SELECT ${q(name)}, ${q(email)}, ${q(NO_LOGIN_HASH)}, ${q(phone)}, ${active ? 'TRUE' : 'FALSE'}, ${at(-daysAgo, 600)} FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = ${q(email)});`)
  sql(`INSERT IGNORE INTO user_roles (user_id, role_id) SELECT u.id, r.id FROM users u JOIN roles r ON r.name = ${q(role)} WHERE u.email = ${q(email)};`)
}
for (const [name, email, role] of staff) addUser(name, email, `09${int(10000000, 99999999)}`, true, role, int(150, 200))
for (const c of customers) addUser(c.name, c.email, c.phone, c.active, 'CUSTOMER', c.joinedDaysAgo)
sql()

// ---------- mã giảm giá ----------
sql('-- Mã giảm giá (used_count cập nhật ở cuối file theo số đơn thực dùng)')
for (const [code, desc, type, value, min, max, limit, start, end, active] of discounts) {
  sql(`INSERT INTO discounts (code, description, discount_type, value, minimum_order_amount, maximum_discount_amount, usage_limit, used_count, start_at, end_at, is_active) SELECT ${q(code)}, ${q(desc)}, ${q(type)}, ${money(value)}, ${min == null ? 'NULL' : money(min)}, ${max == null ? 'NULL' : money(max)}, ${limit ?? 'NULL'}, 0, ${at(start, 420)}, ${at(end, 420)}, ${active ? 'TRUE' : 'FALSE'} FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM discounts WHERE code = ${q(code)});`)
}
sql()

// ---------- lịch sử 30 ngày ----------
const counts = { reservations: 0, sessions: 0, orders: 0, items: 0, payments: 0, reviews: 0, notifications: 0, audit: 0 }
const reviewed = new Set()

function discountFor(email, subtotal, day) {
  if (!email || !chance(0.22)) return null
  const usable = discounts.filter(([code, , , , min, , limit, start, end, active]) =>
    active && day >= start && day < end && subtotal >= min && !usedByUser.has(`${email}|${code}`)
    && (limit == null || discountUses.get(code) < limit))
  if (!usable.length) return null
  const [code, , type, value, , max] = pick(usable)
  let amount = type === 'FIXED_AMOUNT' ? value : round2(subtotal * value / 100)
  if (max != null) amount = Math.min(amount, max)
  amount = Math.min(amount, subtotal)
  usedByUser.add(`${email}|${code}`)
  discountUses.set(code, discountUses.get(code) + 1)
  return { code, amount }
}

function orderLines(guests) {
  const lines = new Map()
  const add = (dish, qty) => lines.set(dish.name, { dish, qty: (lines.get(dish.name)?.qty ?? 0) + qty })
  const mainCount = Math.max(1, Math.round(guests * (0.6 + rand() * 0.5)))
  for (let i = 0; i < mainCount; i++) add(pick(weighted(mains)), 1)
  if (chance(0.7)) add(pick(weighted(starters)), int(1, Math.max(1, Math.ceil(guests / 2))))
  for (let i = 0; i < guests; i++) if (chance(0.8)) add(pick(weighted(drinks)), 1)
  return [...lines.values()]
}

function writeOrder({ day, minute, email, guests, cancelled, paidMinute, tableCode, waiter }) {
  const lines = orderLines(guests)
  const subtotal = lines.reduce((s, { dish, qty }) => s + dish.price * qty, 0)
  const discount = cancelled ? null : discountFor(email, subtotal, day)
  const discountAmount = discount?.amount ?? 0
  const tax = round2((subtotal - discountAmount) * TAX_RATE)
  const total = round2(subtotal - discountAmount + tax)
  const orderNumber = `ORD-${base36(11)}`
  const created = at(day, minute)
  const closed = at(day, paidMinute)
  const status = cancelled ? 'CANCELLED' : 'COMPLETED'
  const note = pick(notes)

  sql(`INSERT INTO orders (order_number, user_id, table_session_id, created_by, order_type, status, subtotal, discount_amount, tax_amount, total_amount, customer_note, cancel_reason, created_at, updated_at) VALUES (${q(orderNumber)}, ${email ? userId(email) : 'NULL'}, @s, ${email ? 'NULL' : userId(waiter)}, 'DINE_IN', '${status}', ${money(subtotal)}, ${money(discountAmount)}, ${money(tax)}, ${money(total)}, ${q(note)}, ${cancelled ? q(pick(cancelReasons)) : 'NULL'}, ${created}, ${closed});`)
  sql('SET @o = LAST_INSERT_ID();')
  counts.orders++
  const values = lines.map(({ dish, qty }) =>
    `(@o, ${itemId(dish.name)}, ${q(dish.name)}, ${money(dish.price)}, ${qty}, '${cancelled ? 'CANCELLED' : 'READY'}', ${created}, ${closed})`)
  sql(`INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, quantity, status, created_at, updated_at) VALUES ${values.join(', ')};`)
  counts.items += lines.length
  if (cancelled) return

  if (discount) {
    sql(`INSERT INTO order_discounts (order_id, discount_id, discount_amount) VALUES (@o, (SELECT id FROM discounts WHERE code = ${q(discount.code)}), ${money(discount.amount)});`)
  }
  const cash = chance(0.55)
  sql(`INSERT INTO payments (order_id, amount, method, status, transaction_reference, paid_at, created_at) VALUES (@o, ${money(total)}, '${cash ? 'CASH' : 'BANK_TRANSFER'}', 'SUCCESS', ${cash ? 'NULL' : q(`FT${int(10000000, 99999999)}${int(1000, 9999)}`)}, ${closed}, ${closed});`)
  sql(`INSERT INTO invoices (order_id, invoice_number, subtotal, discount_amount, tax_amount, total_amount, issued_at) VALUES (@o, ${q(`INV-${base36(11)}`)}, ${money(subtotal)}, ${money(discountAmount)}, ${money(tax)}, ${money(total)}, ${closed});`)
  counts.payments++

  if (email && day >= -5 && chance(0.6)) {
    sql(`INSERT INTO notifications (user_id, title, content, type, is_read, created_at) VALUES (${userId(email)}, 'Đã thanh toán', ${q(`Đơn ${orderNumber}`)}, 'PAYMENT', ${chance(0.6) ? 'TRUE' : 'FALSE'}, ${closed});`)
    counts.notifications++
  }

  if (email && chance(0.5)) {
    for (const { dish } of shuffle(lines).slice(0, int(1, 2))) {
      const key = `${email}|${orderNumber}|${dish.name}`
      if (reviewed.has(key)) continue
      reviewed.add(key)
      const r = rand()
      const rating = r < 0.5 ? 5 : r < 0.8 ? 4 : r < 0.92 ? 3 : r < 0.98 ? 2 : 1
      const reviewedAt = notFuture(`${closed} + INTERVAL ${int(60, 2880)} MINUTE`)
      const reply = rating <= 3 || chance(0.15) ? pick(rating <= 3 ? replies.slice(1, 3) : [replies[0], replies[3]]) : null
      const hidden = rating === 1
      sql(`INSERT INTO dish_reviews (menu_item_id, user_id, order_id, rating, comment, admin_reply, replied_at, is_hidden, created_at, updated_at) VALUES (${itemId(dish.name)}, ${userId(email)}, @o, ${rating}, ${q(chance(0.85) ? pick(comments[rating]) : null)}, ${q(reply)}, ${reply ? notFuture(`${reviewedAt} + INTERVAL 3 HOUR`) : 'NULL'}, ${hidden ? 'TRUE' : 'FALSE'}, ${reviewedAt}, ${reviewedAt});`)
      counts.reviews++
      if (hidden) {
        sql(`INSERT INTO audit_logs (actor_id, action, target_type, target_id, detail, created_at) VALUES (NULL, 'REVIEW_HIDDEN', 'DISH_REVIEW', LAST_INSERT_ID(), ${q(dish.name)}, ${notFuture(`${reviewedAt} + INTERVAL 2 HOUR`)});`)
        counts.audit++
      }
    }
  }
}

sql('-- Lịch sử 30 ngày: mỗi phiên bàn = (lượt đặt) → phiên → đơn → món → thanh toán → hoá đơn → (đánh giá)')
for (let day = -DAYS; day <= -1; day++) {
  const weekend = ((day % 7) + 7) % 7 < 2 // 2 ngày đông khách mỗi tuần
  for (const [slotStart, slotEnd, base] of [[660, 750, 2], [1050, 1200, 3]]) {
    const freeTables = shuffle(tables)
    const sessionsInSlot = Math.min(freeTables.length, base + int(0, 2) + (weekend ? 2 : 0))
    for (let i = 0; i < sessionsInSlot; i++) {
      const [code, capacity] = freeTables[i]
      const guests = int(Math.max(1, Math.ceil(capacity / 2)), capacity)
      const start = int(slotStart, slotEnd)
      const waiter = pick(waiters)
      const customer = chance(0.6) ? pick(activeCustomers) : null
      sql(`-- ${code}, ngày ${day}, ${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}, ${guests} khách`)
      if (customer) {
        sql(`INSERT INTO reservations (user_id, table_id, guest_name, guest_phone, reservation_start, reservation_end, guest_count, status, special_request, created_at, updated_at) VALUES (${userId(customer.email)}, ${tableId(code)}, ${q(customer.name)}, ${q(customer.phone)}, ${at(day, start)}, ${at(day, start + 120)}, ${guests}, 'COMPLETED', ${q(pick(requests))}, ${at(day - int(1, 6), int(480, 1320))}, ${at(day, start + 110)});`)
        sql('SET @r = LAST_INSERT_ID();')
        counts.reservations++
      }
      const orderCount = chance(0.25) ? 2 : 1
      const end = start + int(70, 110)
      sql(`INSERT INTO table_sessions (table_id, opened_by, reservation_id, opened_at, closed_at, status, created_at) VALUES (${tableId(code)}, ${userId(waiter)}, ${customer ? '@r' : 'NULL'}, ${at(day, start)}, ${at(day, end + 5)}, 'CLOSED', ${at(day, start)});`)
      sql('SET @s = LAST_INSERT_ID();')
      sql(`INSERT INTO audit_logs (actor_id, action, target_type, target_id, detail, created_at) VALUES (${userId(waiter)}, 'SESSION_OPENED', 'TABLE_SESSION', @s, ${q(code)}, ${at(day, start)}), (${userId(waiter)}, 'SESSION_CLOSED', 'TABLE_SESSION', @s, ${q(code)}, ${at(day, end + 5)});`)
      counts.sessions++
      counts.audit += 2
      for (let k = 0; k < orderCount; k++) {
        writeOrder({
          day, minute: start + (k === 0 ? int(5, 20) : int(40, 60)), email: customer?.email ?? null,
          guests: k === 0 ? guests : Math.max(1, Math.ceil(guests / 3)), cancelled: chance(0.06),
          paidMinute: end, tableCode: code, waiter,
        })
      }
    }
  }
  // Lượt đặt không thành phiên: huỷ, từ chối, không đến (bàn không trùng giờ với phiên ở trên vì ở khung 14–16h)
  if (chance(0.55)) {
    const customer = pick(activeCustomers)
    const [code, capacity] = pick(tables)
    const status = pick(['CANCELLED', 'CANCELLED', 'NO_SHOW', 'REJECTED'])
    const start = int(840, 900)
    sql(`INSERT INTO reservations (user_id, table_id, guest_name, guest_phone, reservation_start, reservation_end, guest_count, status, special_request, created_at, updated_at) VALUES (${userId(customer.email)}, ${tableId(code)}, ${q(customer.name)}, ${q(customer.phone)}, ${at(day, start)}, ${at(day, start + 120)}, ${int(1, capacity)}, '${status}', ${q(pick(requests))}, ${at(day - int(1, 4), int(480, 1320))}, ${at(day, start - (status === 'NO_SHOW' ? -30 : 240))});`)
    counts.reservations++
  }
}
sql()

// ---------- lượt đặt sắp tới ----------
sql('-- Lượt đặt 7 ngày tới (chờ xác nhận / đã xác nhận), mỗi bàn tối đa một lượt mỗi khung giờ')
for (let day = 1; day <= 7; day++) {
  for (const [slotStart, slotEnd] of [[660, 720], [1080, 1170]]) {
    for (const [code, capacity] of shuffle(tables).slice(0, int(1, 3))) {
      const customer = pick(activeCustomers)
      const start = Math.round(int(slotStart, slotEnd) / 15) * 15
      sql(`INSERT INTO reservations (user_id, table_id, guest_name, guest_phone, reservation_start, reservation_end, guest_count, status, special_request, created_at, updated_at) VALUES (${userId(customer.email)}, ${tableId(code)}, ${q(customer.name)}, ${q(customer.phone)}, ${at(day, start)}, ${at(day, start + 120)}, ${int(Math.max(1, Math.ceil(capacity / 2)), capacity)}, '${day <= 2 && chance(0.5) ? 'PENDING' : pick(['PENDING', 'CONFIRMED', 'CONFIRMED'])}', ${q(pick(requests))}, ${notFuture(at(-int(0, 3), int(480, 1320)))}, ${notFuture(at(-int(0, 1), int(480, 1320)))});`)
      counts.reservations++
    }
  }
}
sql()

sql('-- Số lượt đã dùng của từng mã = số đơn mẫu đã áp mã đó')
for (const [code] of discounts) {
  sql(`UPDATE discounts SET used_count = used_count + ${discountUses.get(code)} WHERE code = ${q(code)} AND ${discountUses.get(code)} > 0;`)
}

const summary = `-- Tổng: ${customers.length} khách + ${staff.length} nhân viên, ${tables.length} bàn, ${dishes.length} món, ${discounts.length} mã giảm giá, `
  + `${counts.reservations} lượt đặt, ${counts.sessions} phiên bàn, ${counts.orders} đơn, ${counts.items} dòng món, `
  + `${counts.payments} thanh toán + hoá đơn, ${counts.reviews} đánh giá, ${counts.notifications} thông báo, ${counts.audit} dòng audit.`
out.splice(7, 0, summary)
writeFileSync(OUT, `${out.join('\n')}\n`)
console.log(summary.slice(3))
