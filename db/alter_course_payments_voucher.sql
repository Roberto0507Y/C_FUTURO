-- Adds voucher fields to course_payments for manual confirmation flow.
-- Safe to run multiple times.

SET @schema := DATABASE();

-- voucher_url
SET @exists := (
  SELECT COUNT(1)
  FROM information_schema.columns
  WHERE table_schema = @schema
    AND table_name = 'course_payments'
    AND column_name = 'voucher_url'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE course_payments ADD COLUMN voucher_url VARCHAR(512) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- voucher_key
SET @exists := (
  SELECT COUNT(1)
  FROM information_schema.columns
  WHERE table_schema = @schema
    AND table_name = 'course_payments'
    AND column_name = 'voucher_key'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE course_payments ADD COLUMN voucher_key VARCHAR(512) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- voucher_filename
SET @exists := (
  SELECT COUNT(1)
  FROM information_schema.columns
  WHERE table_schema = @schema
    AND table_name = 'course_payments'
    AND column_name = 'voucher_filename'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE course_payments ADD COLUMN voucher_filename VARCHAR(255) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- voucher_note
SET @exists := (
  SELECT COUNT(1)
  FROM information_schema.columns
  WHERE table_schema = @schema
    AND table_name = 'course_payments'
    AND column_name = 'voucher_note'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE course_payments ADD COLUMN voucher_note VARCHAR(500) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- voucher_uploaded_at
SET @exists := (
  SELECT COUNT(1)
  FROM information_schema.columns
  WHERE table_schema = @schema
    AND table_name = 'course_payments'
    AND column_name = 'voucher_uploaded_at'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE course_payments ADD COLUMN voucher_uploaded_at TIMESTAMP NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

