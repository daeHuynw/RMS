CREATE TABLE dish_reviews (
  id           BIGINT        NOT NULL AUTO_INCREMENT,
  menu_item_id BIGINT        NOT NULL,
  user_id      BIGINT        NOT NULL,
  order_id     BIGINT        NOT NULL,
  rating       INT           NOT NULL,
  comment      VARCHAR(1000) NULL,
  is_hidden    BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_dish_reviews_once (user_id, order_id, menu_item_id),
  KEY idx_dish_reviews_item (menu_item_id, is_hidden),
  CONSTRAINT chk_dish_reviews_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_dish_reviews_item FOREIGN KEY (menu_item_id) REFERENCES menu_items (id),
  CONSTRAINT fk_dish_reviews_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_dish_reviews_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
