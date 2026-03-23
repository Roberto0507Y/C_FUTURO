-- Agrega tiempo limite a quizzes (no cambia tu estructura existente, solo extiende el modulo de quizzes)
-- Ejecuta esto UNA VEZ en tu BD ya instalada.

-- 1) Tiempo limite configurable por quiz (en minutos)
ALTER TABLE quizzes
  ADD COLUMN duration_minutes INT NULL AFTER attempts_limit;

-- 2) Marca inicio del intento y permite submitted_at NULL (para intentos en curso)
ALTER TABLE quiz_submissions
  ADD COLUMN started_at TIMESTAMP NULL DEFAULT NULL AFTER student_id;

ALTER TABLE quiz_submissions
  MODIFY COLUMN submitted_at TIMESTAMP NULL DEFAULT NULL;

-- (Opcional) indice para buscar intento activo rapido
CREATE INDEX idx_quiz_student_active ON quiz_submissions (quiz_id, student_id, submitted_at);
