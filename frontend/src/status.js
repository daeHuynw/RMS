import { copy, translated } from './localize.js'

const labels = {
  ACTIVE: ['Đang hoạt động', 'Active'],
  INACTIVE: ['Đã tắt', 'Inactive'],
  AVAILABLE: ['Có sẵn', 'Available'],
  UNAVAILABLE: ['Không có sẵn', 'Unavailable'],
  RESERVED: ['Đã giữ chỗ', 'Reserved'],
  OCCUPIED: ['Đang phục vụ', 'Occupied'],
  OUT_OF_SERVICE: ['Ngưng sử dụng', 'Out of service'],
  OPEN: ['Đang mở', 'Open'],
  CLOSED: ['Đã đóng', 'Closed'],
  PENDING: ['Đang chờ', 'Pending'],
  CONFIRMED: ['Đã xác nhận', 'Confirmed'],
  CHECKED_IN: ['Đã nhận bàn', 'Checked in'],
  REJECTED: ['Đã từ chối', 'Rejected'],
  NO_SHOW: ['Không đến', 'No show'],
  IN_PROGRESS: ['Đang thực hiện', 'In progress'],
  PREPARING: ['Đang chế biến', 'Preparing'],
  READY: ['Đã sẵn sàng', 'Ready'],
  SERVED: ['Đã phục vụ', 'Served'],
  COMPLETED: ['Đã hoàn tất', 'Completed'],
  CANCELLED: ['Đã hủy', 'Cancelled'],
  PAID: ['Đã thanh toán', 'Paid'],
  SUCCESS: ['Thành công', 'Successful'],
  FAILED: ['Thất bại', 'Failed'],
  CASH: ['Tiền mặt', 'Cash'],
  BANK_TRANSFER: ['Chuyển khoản', 'Bank transfer'],
  PERCENTAGE: ['Phần trăm', 'Percentage'],
  FIXED_AMOUNT: ['Số tiền cố định', 'Fixed amount'],
  CUSTOMER: ['Khách hàng', 'Customer'],
  STAFF: ['Nhân viên', 'Staff'],
  KITCHEN: ['Bếp', 'Kitchen'],
  ADMIN: ['Quản trị', 'Administrator'],
}

export function statusNames(code) {
  return Object.hasOwn(labels, code) ? labels[code] : [code ?? '', code ?? '']
}

export function statusText(code) {
  return translated(...statusNames(code))
}

export function statusCopy(code) {
  return copy(...statusNames(code))
}
