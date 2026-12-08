-- Quy tắc nghiệp vụ ở tầng CSDL (CHECK, MySQL 8.0.16+ có thực thi).
-- Backend đã kiểm các quy tắc này (Bean Validation + service); CHECK là lớp chặn cuối khi dữ liệu
-- đi vào bằng đường khác (SQL tay, script, bug). Mỗi CHECK khớp đúng một quy tắc đã có ở backend,
-- nên dữ liệu tạo qua ứng dụng (và V18) đều thoả — migration không làm hỏng dữ liệu cũ.
-- Mỗi bảng một câu ALTER: nếu một điều kiện sai, cả câu của bảng đó bị huỷ.

ALTER TABLE menu_items
  ADD CONSTRAINT chk_menu_items_price CHECK (price >= 0),
  ADD CONSTRAINT chk_menu_items_status CHECK (status IN ('AVAILABLE', 'UNAVAILABLE'));

ALTER TABLE dining_tables
  ADD CONSTRAINT chk_dining_tables_capacity CHECK (capacity BETWEEN 1 AND 100),
  ADD CONSTRAINT chk_dining_tables_status CHECK (status IN ('AVAILABLE', 'RESERVED', 'OCCUPIED', 'OUT_OF_SERVICE'));

ALTER TABLE table_sessions
  ADD CONSTRAINT chk_table_sessions_status CHECK (status IN ('OPEN', 'CLOSED')),
  ADD CONSTRAINT chk_table_sessions_closed_after_opened CHECK (closed_at IS NULL OR closed_at >= opened_at);

ALTER TABLE reservations
  ADD CONSTRAINT chk_reservations_guest_count CHECK (guest_count >= 1),
  ADD CONSTRAINT chk_reservations_end_after_start CHECK (reservation_end > reservation_start),
  ADD CONSTRAINT chk_reservations_status CHECK (status IN
    ('PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW'));

ALTER TABLE orders
  ADD CONSTRAINT chk_orders_amounts_not_negative CHECK (
    subtotal >= 0 AND discount_amount >= 0 AND tax_amount >= 0 AND total_amount >= 0),
  ADD CONSTRAINT chk_orders_discount_within_subtotal CHECK (discount_amount <= subtotal),
  ADD CONSTRAINT chk_orders_status CHECK (status IN
    ('PENDING', 'CONFIRMED', 'IN_PROGRESS', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED'));

ALTER TABLE order_items
  ADD CONSTRAINT chk_order_items_quantity CHECK (quantity BETWEEN 1 AND 99),
  ADD CONSTRAINT chk_order_items_unit_price CHECK (unit_price >= 0),
  ADD CONSTRAINT chk_order_items_status CHECK (status IN ('PENDING', 'PREPARING', 'READY', 'CANCELLED'));

ALTER TABLE payments
  ADD CONSTRAINT chk_payments_amount CHECK (amount >= 0),
  ADD CONSTRAINT chk_payments_method CHECK (method IN ('CASH', 'BANK_TRANSFER')),
  ADD CONSTRAINT chk_payments_status CHECK (status IN ('SUCCESS', 'FAILED', 'CANCELLED'));

ALTER TABLE invoices
  ADD CONSTRAINT chk_invoices_amounts_not_negative CHECK (
    subtotal >= 0 AND discount_amount >= 0 AND tax_amount >= 0 AND total_amount >= 0);

ALTER TABLE discounts
  ADD CONSTRAINT chk_discounts_type CHECK (discount_type IN ('FIXED_AMOUNT', 'PERCENTAGE')),
  ADD CONSTRAINT chk_discounts_value CHECK (value > 0 AND (discount_type <> 'PERCENTAGE' OR value <= 100)),
  ADD CONSTRAINT chk_discounts_end_after_start CHECK (end_at > start_at),
  ADD CONSTRAINT chk_discounts_usage CHECK (used_count >= 0 AND (usage_limit IS NULL OR usage_limit >= 1)),
  ADD CONSTRAINT chk_discounts_amount_limits CHECK (
    (minimum_order_amount IS NULL OR minimum_order_amount >= 0)
    AND (maximum_discount_amount IS NULL OR maximum_discount_amount >= 0));

ALTER TABLE order_discounts
  ADD CONSTRAINT chk_order_discounts_amount CHECK (discount_amount >= 0);

ALTER TABLE restaurant_settings
  ADD CONSTRAINT chk_settings_single_row CHECK (id = 1),
  ADD CONSTRAINT chk_settings_tax_rate CHECK (tax_rate BETWEEN 0 AND 1),
  ADD CONSTRAINT chk_settings_duration CHECK (reservation_duration_minutes BETWEEN 30 AND 240);
