# Quy ước đóng góp

## Nhánh và commit

- `main` luôn chạy được (Railway tự deploy mỗi lần push). Làm việc trên nhánh `feature/...` hoặc `fix/...`, gộp bằng Pull Request.
- Commit theo `type(scope): message`, mỗi commit một thay đổi: `feat(order): paginate staff list`, `fix(auth): lock after 5 failed logins`.
- Trước khi push: `cd backend && mvn test` và `cd frontend && node --test tests/*.test.js && npm run build`.

## Backend (Spring Boot 4, Java 21)

- `jakarta.*`; constructor injection; DTO là `record`; không trả entity JPA ra controller.
- `@Transactional` trên method public của service.
- Lỗi nghiệp vụ: `ApiException` → JSON `ApiError` (mã lỗi viết HOA, có câu tiếng Việt tương ứng trong `frontend/src/feedback.js`).
- Schema chỉ đổi bằng migration Flyway mới `V{n}__ten.sql`; không sửa migration đã chạy.
- Sửa lỗi: viết test đỏ trước rồi mới sửa.

## Frontend (Vite, HTML/CSS/JS thuần)

- Gọi API qua `api()` trong `src/api.js`; chuỗi hiển thị qua `copy()` / `setCopy()` (hai ngôn ngữ).
- Dữ liệu từ API luôn qua `escapeHtml()` hoặc `textContent` trước khi đưa vào trang.
- Dùng lại class trong `style.css` trước khi thêm class mới.

## Bí mật

Không commit mật khẩu, JWT secret hay `.env`. Biến cần có liệt kê trong `.env.example`.
