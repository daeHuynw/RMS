SET @old_safe_updates = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

DELETE FROM orders WHERE order_number LIKE 'DEMO-RV-%';
DELETE FROM users WHERE email LIKE 'demo.%@rms.local';

SET SQL_SAFE_UPDATES = @old_safe_updates;
