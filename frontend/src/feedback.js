const messages = {
  400: ['Yêu cầu không hợp lệ.', 'The request is invalid.'],
  401: ['Không xác thực được. Vui lòng kiểm tra thông tin đăng nhập.', 'Authentication failed. Check your sign-in details.'],
  403: ['Tài khoản không có quyền thực hiện thao tác này.', 'Your account cannot perform this action.'],
  404: ['Không tìm thấy dữ liệu yêu cầu.', 'The requested data was not found.'],
  409: ['Dữ liệu đã thay đổi hoặc không còn khả dụng. Vui lòng kiểm tra lại.', 'The data changed or is no longer available. Please check again.'],
  429: ['Quá nhiều yêu cầu. Vui lòng thử lại sau.', 'Too many requests. Try again shortly.'],
}

const validation = {
  email: 'Email', password: 'Mật khẩu', fullName: 'Họ tên', phone: 'Số điện thoại',
  start: 'Giờ bắt đầu', end: 'Giờ kết thúc', guestCount: 'Số khách', tableId: 'Bàn',
  quantity: 'Số lượng', name: 'Tên', description: 'Mô tả', price: 'Giá', code: 'Mã',
}

const businessErrors = {
  RESERVATION_CONFLICT: ['Bàn đã được giữ trong khung giờ này. Hãy chọn bàn hoặc giờ khác.', 'The table is booked for this time. Choose another table or time.'],
  TABLE_UNAVAILABLE: ['Bàn đang không khả dụng. Hãy kiểm tra lại danh sách bàn.', 'The table is unavailable. Check the table list again.'],
  CAPACITY_EXCEEDED: ['Số khách vượt sức chứa của bàn.', 'The party exceeds the table capacity.'],
  SESSION_NOT_OPEN: ['Phiên phục vụ đã đóng. Vui lòng liên hệ nhân viên.', 'The table session has closed. Ask a member of staff for help.'],
  MENU_ITEM_UNAVAILABLE: ['Một món đã ngừng bán. Hãy cập nhật đơn trước khi gửi lại.', 'A dish is no longer available. Update the order before retrying.'],
  ITEMS_NOT_READY: ['Bếp chưa chuẩn bị xong tất cả các món.', 'The kitchen has not finished preparing all dishes.'],
  ORDER_ALREADY_PAID: ['Đơn này đã được thanh toán.', 'This order has already been paid.'],
  PAYMENT_AMOUNT_MISMATCH: ['Số tiền không khớp với tổng đơn. Hãy tải lại đơn hàng.', 'The amount does not match the order total. Reload the order.'],
}

export function apiFeedback(error, fallback) {
  if (!error?.status) return ['Không kết nối được máy chủ. Vui lòng thử lại.', 'Could not reach the server. Try again.']
  if (error.status >= 500) return ['Máy chủ đang gặp lỗi. Vui lòng thử lại.', 'The server encountered an error. Try again.']
  if (Object.hasOwn(businessErrors, error.code)) return businessErrors[error.code]
  const [vi, en] = messages[error.status] ?? (Array.isArray(fallback) ? fallback : [fallback, fallback])
  const fields = Array.isArray(error.errors) ? error.errors.map(({ field }) => validation[field] || field).filter(Boolean) : []
  const english = error.message && error.message !== 'Request failed' ? error.message : en
  return [fields.length ? `${vi} Kiểm tra ${fields.join(', ')}.` : vi, english]
}
