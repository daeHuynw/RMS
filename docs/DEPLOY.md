# Deploy RMS lên Railway

Một image Docker chạy **cả backend lẫn frontend trên cùng một địa chỉ**: Spring Boot phục vụ file frontend đã build (trong `classpath:/static`), nên `/api` và `/ws` không cần CORS hay proxy. Cơ sở dữ liệu là MySQL của Railway.

> Không ghi mật khẩu, JWT secret hay thông tin MySQL vào file này hay vào git. Đặt chúng trong mục Variables của Railway.

## Đã chuẩn bị trong code

| File | Vai trò |
| --- | --- |
| `Dockerfile` | Build 3 bước: Node build frontend → Maven build backend kèm frontend → image JRE 21, chạy bằng user thường |
| `.dockerignore` | Không đưa `.env`, `node_modules`, `target`, `uploads`, tài liệu vào image |
| `application.yml` | `server.port: ${PORT:8080}` — Railway cấp cổng qua `PORT` |
| `SecurityConfig` | `/api/**` vẫn bắt đăng nhập; file frontend công khai |
| `WebConfig` | `/kitchen/` → `kitchen/index.html` |

Thử ở máy (cần MySQL local và file `.env`):

```bash
docker build -t rms .
docker run --rm --network host --env-file .env -e RMS_MYSQL_HOST=127.0.0.1 rms
# → http://127.0.0.1:8080
```

## Các bước trên Railway

1. Đăng nhập <https://railway.com> bằng GitHub.
2. **New Project → Deploy from GitHub repo** → chọn repo RMS. Railway tự thấy `Dockerfile`.
3. Trong project: **+ New → Database → MySQL**.
4. Service RMS → **Variables** (cú pháp `${{...}}` là tham chiếu biến của service MySQL, không phải chép mật khẩu):

   | Biến | Giá trị |
   | --- | --- |
   | `RMS_MYSQL_HOST` | `${{MySQL.MYSQLHOST}}` |
   | `RMS_MYSQL_PORT` | `${{MySQL.MYSQLPORT}}` |
   | `RMS_MYSQL_DATABASE` | `${{MySQL.MYSQLDATABASE}}` |
   | `RMS_MYSQL_USER` | `${{MySQL.MYSQLUSER}}` |
   | `RMS_MYSQL_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |
   | `RMS_JWT_SECRET` | chuỗi mới: `openssl rand -base64 48` (không dùng lại secret ở máy) |
   | `RMS_ALLOWED_ORIGINS` | `https://<tên-app>.up.railway.app` (điền sau bước 5) |

5. Service RMS → **Settings → Networking → Generate Domain** → lấy URL công khai, điền vào `RMS_ALLOWED_ORIGINS`. **Thiếu biến này thì màn bếp không kết nối realtime** (WebSocket chỉ nhận origin được khai báo).
6. Lần chạy đầu, Flyway tạo bảng và dữ liệu mẫu (món, bàn).
7. **Admin đầu tiên:** mở URL → đăng ký một tài khoản → MySQL trên Railway (**Data → Query**):

   ```sql
   INSERT INTO user_roles (user_id, role_id)
   SELECT u.id, r.id FROM users u, roles r
   WHERE u.email = '<email vừa đăng ký>' AND r.name = 'ADMIN';
   ```

   Đăng nhập admin → **Người dùng** → tạo tài khoản STAFF và KITCHEN.

## Trước khi đẩy V18–V19 lên Railway

- **V18** nạp dữ liệu mẫu 30 ngày (khách, đơn, thanh toán, đánh giá…). Mọi INSERT có `NOT EXISTS`, nên chạy được trên DB đã có dữ liệu.
- **V19** thêm 29 CHECK constraint. Nếu DB trên Railway có dòng vi phạm, migration dừng và app không khởi động.
  Chạy câu sau trong **MySQL → Data → Query** trước khi push; mọi cột phải bằng 0:

  ```sql
  SELECT
    (SELECT COUNT(*) FROM menu_items WHERE price < 0) AS menu,
    (SELECT COUNT(*) FROM dining_tables WHERE capacity NOT BETWEEN 1 AND 100) AS tables_cap,
    (SELECT COUNT(*) FROM reservations WHERE guest_count < 1 OR reservation_end <= reservation_start) AS reservations,
    (SELECT COUNT(*) FROM orders WHERE discount_amount > subtotal OR total_amount < 0) AS orders,
    (SELECT COUNT(*) FROM order_items WHERE quantity NOT BETWEEN 1 AND 99 OR unit_price < 0) AS items,
    (SELECT COUNT(*) FROM payments WHERE amount < 0) AS payments,
    (SELECT COUNT(*) FROM discounts WHERE value <= 0 OR (discount_type = 'PERCENTAGE' AND value > 100)
       OR end_at <= start_at OR (usage_limit IS NOT NULL AND usage_limit < 1)) AS discounts,
    (SELECT COUNT(*) FROM restaurant_settings WHERE tax_rate NOT BETWEEN 0 AND 1
       OR reservation_duration_minutes NOT BETWEEN 30 AND 240) AS settings,
    (SELECT COUNT(*) FROM table_sessions WHERE closed_at < opened_at) AS sessions;
  ```

  Nên tạo bản sao lưu trước (**MySQL → Backups**) vì dữ liệu mẫu không gỡ tự động được.

## Kiểm sau khi deploy

- `https://<app>/api/v1/health` → `{"status":"UP"}`
- `https://<app>/swagger-ui.html` mở được tài liệu API
- Đăng nhập từng vai; mở `/kitchen/` thấy "Realtime: đã kết nối".
- Staff xác nhận một đơn → vé hiện ở màn bếp không cần tải lại.

## Lưu ý

- **Gói miễn phí cho app ngủ khi không ai dùng**; lần đầu mở lại mất khoảng nửa phút đến một phút. Mở URL vài phút trước khi demo.
- **Ảnh món upload lên mất mỗi lần deploy lại** (ổ đĩa container là tạm). Upload ảnh sau lần deploy cuối, hoặc gắn Volume của Railway vào `/app/uploads`.
- Giá và giới hạn gói miễn phí của Railway thay đổi thường xuyên: xem trang Pricing khi đăng ký.
- Mỗi lần push lên nhánh đã chọn, Railway tự build và deploy lại.
