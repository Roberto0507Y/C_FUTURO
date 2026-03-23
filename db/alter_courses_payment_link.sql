-- Adds a payment link field to courses (EBI payment link).
-- Safe to run multiple times.

SET @schema := DATABASE();

SET @exists := (
  SELECT COUNT(1)
  FROM information_schema.columns
  WHERE table_schema = @schema
    AND table_name = 'courses'
    AND column_name = 'payment_link'
);

SET @sql := IF(
  @exists = 0,
  'ALTER TABLE courses ADD COLUMN payment_link VARCHAR(512) NULL',
  'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

