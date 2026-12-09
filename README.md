# RMS — Restaurant Management System

Hệ thống quản lý nhà hàng cho bốn nhóm người dùng: **khách** xem thực đơn, đặt bàn, gọi món tại bàn và đánh giá món;
**nhân viên** xác nhận đặt bàn, mở phiên bàn, quản lý đơn và thu tiền; **bếp** nhận món theo thời gian thực;
**quản trị** quản lý thực đơn, bàn, mã giảm giá, tài khoản, xem báo cáo doanh thu và nhật ký hoạt động.

**Bản chạy thật:** <https://rms-production-4adbbb7d.up.railway.app> · **Tài liệu API:** [`/swagger-ui.html`](https://rms-production-4adbbb7d.up.railway.app/swagger-ui.html)

## Nhóm

| Thành viên | Vai trò chính |
| --- | --- |
| DangHoan | Backend (Spring Boot, bảo mật, CSDL, migration), review và sửa lỗi, kiểm thử, deploy |
| fozatryhard | Phụ trách frontend và trải nghiệm khách hàng. Thiết kế giao diện RMS và thực đơn cho máy tính và điện thoại, triển khai chuyển đổi Việt–Anh, hiệu ứng chuyển trang, chuyển ảnh thực đơn và nhạc nền. Tích hợp API cho luồng đặt bàn, giỏ hàng và gọi món, kiểm thử bằng Playwright. |
| Nguyen Nhat Phong | Đánh giá món (V16/V17), tìm kiếm/lọc/sắp xếp thực đơn, quản lý đánh giá cho admin |

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Backend | Java 21, Spring Boot 4.1.2 (Web MVC, Data JPA, Security, Validation, WebSocket/STOMP), Flyway, springdoc-openapi 3.2 |
| Bảo mật | JWT HS256 (access 30 phút + refresh token xoay vòng, lưu hash), BCrypt, RBAC 4 vai, giới hạn đăng nhập |
| CSDL | MySQL 8 (19 bảng, 3NF, 29 CHECK) — xem [`database/`](database/README.md) |
| Frontend | HTML + CSS + JavaScript thuần (ES modules), Vite 8, không framework |
| Khác | Apache PDFBox (hoá đơn PDF), Docker, Railway |

## Yêu cầu

- JDK 21, Maven 3.8+
- Node.js 20+ (đã thử với 22)
- MySQL 8.0+ (CHECK constraint cần 8.0.16 trở lên)
- Hoặc chỉ cần Docker (xem [Chạy bằng Docker](#chạy-bằng-docker))

## Cài đặt

```bash
git clone https://github.com/daeHuynw/RMS.git
cd RMS
cp .env.example .env      # điền giá trị thật, file này không được commit
```

Tạo database và user MySQL:

```sql
CREATE DATABASE rms_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'rms_learn'@'%' IDENTIFIED BY '<mật khẩu của bạn>';
GRANT ALL ON rms_db.* TO 'rms_learn'@'%';
```

### Biến môi trường

| Biến | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `RMS_MYSQL_HOST`, `RMS_MYSQL_PORT` | có | Địa chỉ MySQL |
| `RMS_MYSQL_DATABASE`, `RMS_MYSQL_USER`, `RMS_MYSQL_PASSWORD` | có | Database và tài khoản |
| `RMS_JWT_SECRET` | có | Khoá ký JWT, ít nhất 32 byte: `openssl rand -base64 48` |
| `RMS_ALLOWED_ORIGINS` | không | Origin được mở WebSocket màn bếp (mặc định cổng Vite 5173) |
| `RMS_TIME_ZONE` | không | Múi giờ nhà hàng cho báo cáo (mặc định `Asia/Ho_Chi_Minh`) |
| `RMS_MENU_DIR` | không | Thư mục ảnh món upload (mặc định `uploads/menu`) |
| `RMS_API_DOCS_ENABLED` | không | `false` để tắt Swagger (mặc định bật) |
| `PORT` | không | Cổng HTTP (mặc định 8080; Railway tự đặt) |

## Chạy ở máy

```bash
# Terminal 1 — backend: Flyway tự tạo bảng và nạp dữ liệu mẫu ở lần chạy đầu
cd backend && mvn spring-boot:run
# → http://127.0.0.1:8080/api/v1/health · Swagger: http://127.0.0.1:8080/swagger-ui.html

# Terminal 2 — frontend
cd frontend && npm install && npm run dev
# → http://127.0.0.1:5173 (Vite chuyển /api và /ws sang :8080)
```

Tài khoản quản trị đầu tiên: đăng ký một tài khoản rồi gán vai bằng SQL (hệ thống không tự tạo admin):

```sql
INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r WHERE u.email = '<email>' AND r.name = 'ADMIN';
```

Sau đó vào **Người dùng** để tạo tài khoản nhân viên và bếp.

### Chạy bằng Docker

```bash
cp .env.example .env      # điền RMS_MYSQL_PASSWORD và RMS_JWT_SECRET
docker compose up --build
# → http://localhost:8080 (frontend và API cùng một địa chỉ)
```

## Kiểm thử

```bash
cd backend && mvn test                         # 210 test JUnit 5 / Mockito / MockMvc (không cần MySQL)
cd frontend && node --test tests/*.test.js     # 17 test: i18n, api, giỏ, thông báo lỗi, phân trang
cd frontend && npm run build                   # build production
```

Kiểm thử đầu-cuối bằng Playwright (cần backend và frontend đang chạy): `frontend/tests/service-flow.mjs`.

## Tài khoản demo

| Vai | Email |
| --- | --- |
| Quản trị | `admin@rms.local` |
| Nhân viên | `staff1@example.com` |
| Bếp | `kitchen@example.com` |
| Khách | đăng ký mới tại `/register.html` |

Mật khẩu demo được gửi kèm bài nộp, không ghi trong repo.
Dữ liệu mẫu có thêm 40 khách và 5 nhân viên `@rms-demo.test`; các tài khoản này chỉ để minh hoạ và không đăng nhập được.

## Ảnh màn hình

| | |
| --- | --- |
| ![Thực đơn](docs/screenshots/01-menu.png) Thực đơn công khai | ![Sơ đồ bàn](docs/screenshots/02-staff-tables.png) Sơ đồ bàn (nhân viên) |
| ![Đơn hàng](docs/screenshots/03-staff-orders-filter.png) Đơn hàng: lọc, tìm, phân trang | ![Đặt bàn](docs/screenshots/04-staff-reservations.png) Quản lý đặt bàn |
| ![Tổng quan](docs/screenshots/05-admin-dashboard.png) Báo cáo doanh thu | ![Bếp](docs/screenshots/06-kitchen.png) Màn hình bếp realtime |
| ![Người dùng](docs/screenshots/07-admin-users.png) Quản lý tài khoản | ![Điện thoại](docs/screenshots/08-mobile-menu.png) Giao diện điện thoại |

## Cấu trúc thư mục

```
backend/            Spring Boot — com.rms.modules.<module>/{controller,service,repository,entity,dto}
  src/main/resources/db/migration/   Flyway V1…V19 (schema + dữ liệu mẫu V18 + CHECK V19)
frontend/           Vite — *.html theo vai (staff/, admin/, kitchen/), src/ (api.js, list-controls.js, pages/)
database/           ERD (png/svg/mermaid), schema.sql
docs/               API.md, DEPLOY.md, DEMO.md, use case, ảnh màn hình
scripts/            Sinh dữ liệu mẫu, sinh ERD, smoke test
Dockerfile          Một image chạy cả frontend lẫn API
docker-compose.yml  MySQL + RMS
```

## Tài liệu

| File | Nội dung |
| --- | --- |
| [`docs/API.md`](docs/API.md) | Quy ước API, mã lỗi, phân trang (đầy đủ ở Swagger) |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Deploy lên Railway |
| [`database/README.md`](database/README.md) | ERD, nhóm bảng, dữ liệu mẫu |
| [`docs/DEMO.md`](docs/DEMO.md) | Kịch bản demo theo vai |
| [`docs/useCaseDiagram.md`](docs/useCaseDiagram.md) | Use case theo vai |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Quy ước code và commit |

## Hạn chế đã biết

- **Ảnh món upload mất khi deploy lại** trên Railway (ổ đĩa container là tạm). Cần gắn Volume hoặc dùng dịch vụ lưu trữ ảnh.
- **Gói miễn phí cho app ngủ khi không dùng:** lần mở đầu tiên mất khoảng 30–60 giây.
- **Chưa có xác minh email** khi đăng ký, chưa có cổng thanh toán trực tuyến (thu tiền mặt / chuyển khoản do nhân viên ghi nhận).
- **Giới hạn đăng nhập lưu trong bộ nhớ:** đủ cho một máy chủ; chạy nhiều bản cần chuyển sang Redis.
- **Test backend dùng mock**, chưa có test tích hợp với MySQL thật (Testcontainers).

## Giấy phép

[MIT](LICENSE)
