-- Adds indexes to speed up notifications polling.
-- Safe to run multiple times (checks information_schema first).

SET @schema := DATABASE();

-- idx_user_id (user_id, id)
SET @exists := (
  SELECT COUNT(1)
  FROM information_schema.statistics
  WHERE table_schema = @schema
    AND table_name = 'notifications'
    AND index_name = 'idx_user_id'
);
SET @sql := IF(@exists = 0, 'CREATE INDEX idx_user_id ON notifications(user_id, id)', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- idx_user_unread_id (user_id, read_at, id)
SET @exists := (
  SELECT COUNT(1)
  FROM information_schema.statistics
  WHERE table_schema = @schema
    AND table_name = 'notifications'
    AND index_name = 'idx_user_unread_id'
);
SET @sql := IF(@exists = 0, 'CREATE INDEX idx_user_unread_id ON notifications(user_id, read_at, id)', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

