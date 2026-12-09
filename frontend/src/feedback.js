const messages = {
  400: ['Yêu cầu không hợp lệ.', 'The request is invalid.'],
  401: ['Không xác thực được. Vui lòng kiểm tra thông tin đăng nhập.', 'Authentication failed. Check your sign-in details.'],
  403: ['Tài khoản không có quyền thực hiện thao tác này.', 'Your account cannot perform this action.'],
  404: ['Không tìm thấy dữ liệu yêu cầu.', 'The requested data was not found.'],
  409: ['Dữ liệu đã thay đổi hoặc không còn khả dụng. Vui lòng kiểm tra lại.', 'The data changed or is no longer available. Please check again.'],
  429: ['Quá nhiều yêu cầu. Vui lòng thử lại sau.', 'Too many requests. Try again shortly.'],
}

const validation = {
  email: ['Email', 'Email'],
  password: ['Mật khẩu', 'Password'],
  fullName: ['Họ tên', 'Full name'],
  phone: ['Số điện thoại', 'Phone number'],
  start: ['Giờ bắt đầu', 'Start time'],
  end: ['Giờ kết thúc', 'End time'],
  guestCount: ['Số khách', 'Party size'],
  tableId: ['Bàn', 'Table'],
  quantity: ['Số lượng', 'Quantity'],
  name: ['Tên', 'Name'],
  description: ['Mô tả', 'Description'],
  price: ['Giá', 'Price'],
  code: ['Mã', 'Code'],
}

// Một câu Việt + Anh cho mỗi mã lỗi nghiệp vụ của backend (ApiException). Thêm mã mới ở backend thì
// thêm câu ở đây: tests/feedback.test.js quét code backend và đỏ nếu thiếu.
const businessErrors = {
  // Tài khoản
  EMAIL_EXISTS: ['Email này đã được đăng ký. Hãy đăng nhập hoặc dùng email khác.', 'This email is already registered. Sign in or use another email.'],
  INVALID_PASSWORD: ['Mật khẩu hiện tại không đúng.', 'The current password is incorrect.'],
  TOO_MANY_LOGIN_ATTEMPTS: ['Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.', 'Too many failed sign-in attempts. Try again in a few minutes.'],
  ROLE_NOT_ALLOWED: ['Chỉ tạo được tài khoản Nhân viên hoặc Bếp.', 'You can only create Staff or Kitchen accounts.'],
  INVALID_ROLE: ['Vai trò không hợp lệ.', 'The role is not valid.'],
  LAST_ADMIN: ['Không thể gỡ quyền hoặc khoá quản trị viên cuối cùng.', 'You cannot remove or lock the last administrator.'],

  // Đặt bàn
  RESERVATION_OVERLAP: ['Bạn đã có một lượt đặt bàn trùng khung giờ này.', 'You already have a reservation at this time.'],
  RESERVATION_CONFLICT: ['Bàn đã được giữ trong khung giờ này. Hãy chọn bàn hoặc giờ khác.', 'The table is booked for this time. Choose another table or time.'],
  TABLE_UNAVAILABLE: ['Bàn đang không khả dụng. Hãy kiểm tra lại danh sách bàn.', 'The table is unavailable. Check the table list again.'],
  CAPACITY_EXCEEDED: ['Số khách vượt sức chứa của bàn.', 'The party exceeds the table capacity.'],
  INVALID_INTERVAL: ['Khung giờ không hợp lệ: giờ kết thúc phải sau giờ bắt đầu, bắt đầu ở tương lai và không quá thời lượng cho phép.', 'The time is invalid: the end must be after the start, the start in the future, and within the allowed length.'],
  INVALID_PARTY_SIZE: ['Số khách phải từ 1 trở lên.', 'The number of guests must be at least 1.'],
  INVALID_RESERVATION_TRANSITION: ['Lượt đặt này không thể chuyển sang trạng thái đó. Hãy tải lại trang.', 'This reservation cannot move to that status. Reload the page.'],
  INVALID_ACTION: ['Thao tác với lượt đặt không hợp lệ.', 'That reservation action is not valid.'],
  TABLE_OCCUPIED: ['Bàn đang có khách. Hãy đóng phiên của bàn trước khi check-in.', 'The table is still occupied. Close its session before checking in.'],

  // Bàn và phiên
  SESSION_NOT_OPEN: ['Phiên phục vụ đã đóng. Vui lòng liên hệ nhân viên.', 'The table session has closed. Ask a member of staff for help.'],
  SESSION_ALREADY_OPEN: ['Bàn này đang có phiên mở.', 'This table already has an open session.'],
  SESSION_HAS_OPEN_ORDERS: ['Bàn còn đơn chưa thanh toán hoặc chưa huỷ. Hãy xử lý hết các đơn trước khi đóng bàn.', 'The table still has unpaid or active orders. Settle or cancel them before closing.'],
  TABLE_CODE_EXISTS: ['Mã bàn đã tồn tại.', 'This table code already exists.'],
  INVALID_TABLE_STATUS_TRANSITION: ['Không thể đổi bàn sang trạng thái này.', 'The table cannot change to this status.'],

  // Đơn hàng và bếp
  MENU_ITEM_UNAVAILABLE: ['Một món đã ngừng bán. Hãy cập nhật đơn trước khi gửi lại.', 'A dish is no longer available. Update the order before retrying.'],
  ORDER_NOT_EDITABLE: ['Đơn đã được bếp bắt đầu làm nên không sửa được nữa.', 'The kitchen has started this order, so it can no longer be changed.'],
  ITEM_NOT_EDITABLE: ['Món này đã được bếp bắt đầu làm nên không sửa được.', 'The kitchen has started this dish, so it cannot be changed.'],
  ORDER_ITEM_REQUIRED: ['Đơn phải còn ít nhất một món. Muốn bỏ cả đơn thì hãy huỷ đơn.', 'An order needs at least one dish. Cancel the order instead.'],
  INVALID_ORDER_TRANSITION: ['Đơn không thể chuyển sang trạng thái này. Hãy tải lại danh sách đơn.', 'The order cannot move to this status. Reload the orders.'],
  KITCHEN_DRIVEN_STATUS: ['Trạng thái "Đang làm" và "Sẵn sàng" do bếp cập nhật theo từng món.', '"In progress" and "Ready" are set by the kitchen as dishes are prepared.'],
  ITEMS_NOT_READY: ['Bếp chưa chuẩn bị xong tất cả các món.', 'The kitchen has not finished preparing all dishes.'],
  PAYMENT_REQUIRED: ['Hãy ghi nhận thanh toán để hoàn tất đơn.', 'Record a payment to complete the order.'],
  ORDER_NOT_IN_KITCHEN: ['Đơn chưa được xác nhận hoặc đã phục vụ xong, bếp không cập nhật được.', 'The order is not in the kitchen queue, so it cannot be updated.'],
  INVALID_ITEM_TRANSITION: ['Món không thể chuyển sang trạng thái này. Hãy tải lại màn hình bếp.', 'The dish cannot move to this status. Reload the kitchen screen.'],
  INVALID_ITEM_STATUS: ['Trạng thái món không hợp lệ.', 'The dish status is not valid.'],
  IDEMPOTENCY_KEY_REQUIRED: ['Yêu cầu thiếu mã chống gửi trùng. Hãy tải lại trang rồi thử lại.', 'The request is missing its duplicate-protection key. Reload and try again.'],
  IDEMPOTENCY_KEY_REUSED: ['Yêu cầu này đã được gửi trước đó. Hãy tải lại trang để xem kết quả.', 'This request was already sent. Reload the page to see the result.'],

  // Thanh toán
  ORDER_ALREADY_PAID: ['Đơn này đã được thanh toán.', 'This order has already been paid.'],
  ORDER_NOT_PAYABLE: ['Chỉ thanh toán được đơn đã phục vụ.', 'Only served orders can be paid.'],
  PAYMENT_AMOUNT_MISMATCH: ['Số tiền không khớp với tổng đơn. Hãy tải lại đơn hàng.', 'The amount does not match the order total. Reload the order.'],

  // Mã giảm giá
  INVALID_DISCOUNT: ['Mã giảm giá không hợp lệ, đã hết hạn, hết lượt hoặc đơn chưa đạt giá trị tối thiểu.', 'The discount code is invalid, expired, used up, or the order is below its minimum.'],
  DISCOUNT_ALREADY_USED: ['Bạn đã dùng mã giảm giá này rồi.', 'You have already used this discount code.'],
  DISCOUNT_CODE_EXISTS: ['Mã giảm giá này đã tồn tại.', 'This discount code already exists.'],
  INVALID_DISCOUNT_DATES: ['Ngày kết thúc phải sau ngày bắt đầu.', 'The end date must be after the start date.'],
  INVALID_DISCOUNT_VALUE: ['Giá trị giảm không hợp lệ (phần trăm tối đa 100).', 'The discount value is invalid (percentage at most 100).'],
  INVALID_USAGE_LIMIT: ['Số lượt dùng phải từ 1 trở lên.', 'The usage limit must be at least 1.'],

  // Thực đơn
  CATEGORY_EXISTS: ['Tên danh mục đã tồn tại.', 'This category name already exists.'],
  INVALID_STATUS: ['Trạng thái không hợp lệ.', 'The status is not valid.'],
  IMAGE_REQUIRED: ['Hãy chọn một ảnh.', 'Choose an image.'],
  IMAGE_TOO_LARGE: ['Ảnh phải nhỏ hơn hoặc bằng 2 MB.', 'The image must be 2 MB or smaller.'],
  UNSUPPORTED_IMAGE: ['Chỉ nhận ảnh JPG, PNG hoặc WEBP.', 'Use a JPG, PNG or WEBP image.'],

  // Đánh giá món
  ALREADY_REVIEWED: ['Bạn đã đánh giá món này trong đơn này rồi.', 'You have already reviewed this dish for this order.'],
  REVIEW_NOT_ALLOWED: ['Chỉ đánh giá được món trong đơn đã thanh toán của bạn.', 'You can only review dishes from your own paid orders.'],
  INVALID_PAGE: ['Số trang hoặc số dòng mỗi trang không hợp lệ (chỉ 10, 20, 50 hoặc 100).', 'The page or page size is not valid (10, 20, 50 or 100 only).'],
  INVALID_SORT: ['Cách sắp xếp không hợp lệ.', 'The sort option is not valid.'],

  // Báo cáo và bộ lọc danh sách
  INVALID_RANGE: ['Khoảng lọc không hợp lệ: giá trị "Đến" không được nhỏ hơn "Từ" (báo cáo cần chọn đủ hai ngày).', 'The range is invalid: "to" must not be below "from" (reports need both dates).'],
  INVALID_LIMIT: ['Số dòng hiển thị phải từ 1 đến 100.', 'The number of rows must be between 1 and 100.'],
}

export function hasBusinessMessage(code) {
  return Object.hasOwn(businessErrors, code)
}

export function apiFeedback(error, fallback) {
  if (!error?.status) return ['Không kết nối được máy chủ. Vui lòng thử lại.', 'Could not reach the server. Try again.']
  if (error.status >= 500) return ['Máy chủ đang gặp lỗi. Vui lòng thử lại.', 'The server encountered an error. Try again.']
  if (Object.hasOwn(businessErrors, error.code)) return businessErrors[error.code]
  const [vi, en] = messages[error.status] ?? (Array.isArray(fallback) ? fallback : [fallback, fallback])
  const fields = Array.isArray(error.errors) ? error.errors
    .map(({ field }) => validation[field?.split('.').at(-1)])
    .filter(Array.isArray) : []
  if (!fields.length) return [vi, en]
  return [
    `${vi} Kiểm tra ${fields.map(([name]) => name).join(', ')}.`,
    `${en} Check ${fields.map(([, name]) => name).join(', ')}.`,
  ]
}
