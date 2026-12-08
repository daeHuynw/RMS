# API RMS

Tài liệu đầy đủ, luôn khớp code: **Swagger UI** tại `/swagger-ui.html` (JSON OpenAPI: `/v3/api-docs`).
Bấm **Authorize**, dán `accessToken` lấy từ `POST /api/v1/auth/login`.

## Quy ước

| Mục | Quy ước |
| --- | --- |
| Tiền tố | `/api/v1/...` (phiên bản trong URL) |
| Định dạng | JSON; thời gian ISO-8601 UTC (`2026-12-08T04:45:00Z`); tiền là số thập phân VND |
| Xác thực | `Authorization: Bearer <JWT>`; làm mới bằng `POST /api/v1/auth/refresh` |
| Quyền | Theo vai: `/staff/**` (STAFF, ADMIN), `/kitchen/**` (KITCHEN, STAFF, ADMIN), `/admin/**` (ADMIN) |
| Chống gửi trùng | Tạo đơn / thanh toán gửi header `Idempotency-Key` |

## Mã trạng thái

| Mã | Khi nào |
| --- | --- |
| 200 / 201 / 204 | Thành công / đã tạo / không có nội dung |
| 400 | Dữ liệu sai (`VALIDATION_ERROR`, `INVALID_PAGE`, `INVALID_RANGE`, …) |
| 401 / 403 | Chưa đăng nhập hoặc token hết hạn / không đủ quyền |
| 404 | Không tìm thấy |
| 409 | Xung đột nghiệp vụ (`RESERVATION_CONFLICT`, `ORDER_NOT_EDITABLE`, …) |
| 429 | Đăng nhập sai quá 5 lần / 15 phút (`Retry-After`) |

Mọi lỗi có cùng dạng:

```json
{ "timestamp": "…", "status": 409, "code": "RESERVATION_CONFLICT",
  "message": "Table already reserved for this time", "errors": null, "path": "/api/v1/reservations" }
```

## Danh sách có phân trang

`GET /api/v1/staff/orders`, `/staff/reservations`, `/admin/users`, `/admin/audit` nhận:

| Tham số | Ý nghĩa |
| --- | --- |
| `page` | Trang, bắt đầu từ 0 |
| `size` | 10, 20, 50 hoặc 100 (mặc định 20) |
| `sort`, `dir` | Khoá sắp xếp của từng danh sách (vd `createdAt`, `total`) và `asc` / `desc` |
| bộ lọc | Đơn: `status, table, from, to, minTotal, maxTotal, q` · Đặt bàn: `status, from, to, area, minGuests, q` · Người dùng: `q, role, active, from, to` · Audit: `action, targetType, actorId, from, to, q` |

Kết quả:

```json
{ "items": [ … ], "page": 1, "size": 20, "total": 156, "totalPages": 8, "from": 21, "to": 40 }
```

Ví dụ: `GET /api/v1/staff/orders?status=COMPLETED&minTotal=500000&sort=total&dir=desc&page=0&size=20`
