INSERT IGNORE INTO users (full_name, email, password_hash, is_active) VALUES
  ('Trần Minh Anh',    'demo.minhanh@rms.local',  '!demo-account-no-login', TRUE),
  ('Lê Hoàng Nam',     'demo.hoangnam@rms.local', '!demo-account-no-login', TRUE),
  ('Phạm Thu Hà',      'demo.thuha@rms.local',    '!demo-account-no-login', TRUE),
  ('Nguyễn Quốc Bảo',  'demo.quocbao@rms.local',  '!demo-account-no-login', TRUE),
  ('Võ Ngọc Lan',      'demo.ngoclan@rms.local',  '!demo-account-no-login', TRUE),
  ('Đặng Gia Huy',     'demo.giahuy@rms.local',   '!demo-account-no-login', TRUE);

INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id
FROM users u
JOIN roles r ON r.name = 'CUSTOMER'
WHERE u.email LIKE 'demo.%@rms.local';

DROP TEMPORARY TABLE IF EXISTS demo_review_spec;

CREATE TEMPORARY TABLE demo_review_spec (
  order_number VARCHAR(30)   NOT NULL,
  email        VARCHAR(190)  NOT NULL,
  days_ago     INT           NOT NULL,
  dish         VARCHAR(150)  NOT NULL,
  rating       INT           NOT NULL,
  comment      VARCHAR(1000) NULL,
  admin_reply  VARCHAR(1000) NULL,
  is_hidden    BOOLEAN       NOT NULL
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO demo_review_spec VALUES
  ('DEMO-RV-01', 'demo.minhanh@rms.local',  20, 'Phở bò',   5, 'Nước dùng trong, thơm quế hồi, thịt bò mềm.', 'Cảm ơn chị Minh Anh, hẹn gặp lại chị!', FALSE),
  ('DEMO-RV-01', 'demo.minhanh@rms.local',  20, 'Trà đào',  5, 'Trà đào thơm, không quá ngọt.', NULL, FALSE),
  ('DEMO-RV-02', 'demo.hoangnam@rms.local', 17, 'Phở bò',   4, 'Ngon nhưng hơi ít hành.', NULL, FALSE),
  ('DEMO-RV-02', 'demo.hoangnam@rms.local', 17, 'Gỏi cuốn', 5, 'Cuốn chặt tay, nước chấm đậm đà.', NULL, FALSE),
  ('DEMO-RV-03', 'demo.thuha@rms.local',    14, 'Cơm gà',   5, 'Gà mềm, cơm dẻo thơm mỡ gà.', NULL, FALSE),
  ('DEMO-RV-03', 'demo.thuha@rms.local',    14, 'Trà đào',  4, 'Ổn, nên cho đá riêng.', NULL, FALSE),
  ('DEMO-RV-04', 'demo.quocbao@rms.local',  11, 'Cơm gà',   2, 'Cơm hơi nguội khi mang ra.', 'Xin lỗi anh Bảo, bếp đã điều chỉnh để món ra nóng hơn. Mong anh ghé lại!', FALSE),
  ('DEMO-RV-04', 'demo.quocbao@rms.local',  11, 'Phở bò',   5, 'Phở ngon nhất khu này.', NULL, FALSE),
  ('DEMO-RV-05', 'demo.ngoclan@rms.local',   8, 'Gỏi cuốn', 4, 'Tươi, rau sạch.', NULL, FALSE),
  ('DEMO-RV-05', 'demo.ngoclan@rms.local',   8, 'Phở bò',   3, 'Hôm nay nước dùng hơi mặn.', 'Cảm ơn chị đã góp ý, nhà hàng sẽ kiểm tra lại công thức.', FALSE),
  ('DEMO-RV-06', 'demo.giahuy@rms.local',    6, 'Cơm gà',   4, 'Phần ăn vừa đủ, giá hợp lý.', NULL, FALSE),
  ('DEMO-RV-06', 'demo.giahuy@rms.local',    6, 'Trà đào',  1, 'spam spam vào link nhận khuyến mãi', NULL, TRUE),
  ('DEMO-RV-07', 'demo.minhanh@rms.local',   3, 'Phở bò',   4, 'Lần hai vẫn ngon, phục vụ nhanh.', NULL, FALSE),
  ('DEMO-RV-07', 'demo.minhanh@rms.local',   3, 'Gỏi cuốn', 4, NULL, NULL, FALSE),
  ('DEMO-RV-08', 'demo.hoangnam@rms.local',  1, 'Cơm gà',   3, 'Tạm được, gà hơi khô.', NULL, FALSE),
  ('DEMO-RV-08', 'demo.hoangnam@rms.local',  1, 'Phở bò',   5, 'Đậm vị, sẽ quay lại.', NULL, FALSE);

INSERT IGNORE INTO orders
  (order_number, user_id, order_type, status, subtotal, tax_amount, total_amount, created_at, updated_at)
SELECT s.order_number, u.id, 'DINE_IN', 'COMPLETED', SUM(m.price), 0, SUM(m.price),
       DATE_SUB(NOW(3), INTERVAL s.days_ago DAY), DATE_SUB(NOW(3), INTERVAL s.days_ago DAY)
FROM demo_review_spec s
JOIN users u ON u.email = s.email
JOIN menu_items m ON m.name = s.dish
GROUP BY s.order_number, u.id, s.days_ago;

INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, quantity, status, created_at, updated_at)
SELECT o.id, m.id, m.name, m.price, 1, 'READY', o.created_at, o.created_at
FROM demo_review_spec s
JOIN orders o ON o.order_number = s.order_number
JOIN menu_items m ON m.name = s.dish
WHERE NOT EXISTS (
  SELECT 1 FROM order_items i WHERE i.order_id = o.id AND i.menu_item_id = m.id
);

INSERT IGNORE INTO dish_reviews
  (menu_item_id, user_id, order_id, rating, comment, admin_reply, replied_at, is_hidden, created_at, updated_at)
SELECT m.id, o.user_id, o.id, s.rating, s.comment, s.admin_reply,
       IF(s.admin_reply IS NULL, NULL, DATE_ADD(o.created_at, INTERVAL 1 DAY)),
       s.is_hidden,
       DATE_ADD(o.created_at, INTERVAL 2 HOUR), DATE_ADD(o.created_at, INTERVAL 2 HOUR)
FROM demo_review_spec s
JOIN orders o ON o.order_number = s.order_number
JOIN menu_items m ON m.name = s.dish;

DROP TEMPORARY TABLE demo_review_spec;
