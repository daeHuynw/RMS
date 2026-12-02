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

export function apiFeedback(error, fallback) {
  if (!error?.status) return ['Không kết nối được máy chủ. Vui lòng thử lại.', 'Could not reach the server. Try again.']
  if (error.status >= 500) return ['Máy chủ đang gặp lỗi. Vui lòng thử lại.', 'The server encountered an error. Try again.']
  const [vi, en] = messages[error.status] ?? (Array.isArray(fallback) ? fallback : [fallback, fallback])
  const fields = error.errors?.map(({ field }) => validation[field] || field).filter(Boolean)
  return [fields?.length ? `${vi} Kiểm tra ${fields.join(', ')}.` : vi, error.message || en]
}
