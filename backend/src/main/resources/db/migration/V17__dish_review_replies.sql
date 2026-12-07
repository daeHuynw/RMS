ALTER TABLE dish_reviews
  ADD COLUMN admin_reply VARCHAR(1000) NULL AFTER comment,
  ADD COLUMN replied_at  DATETIME(3)   NULL AFTER admin_reply;
