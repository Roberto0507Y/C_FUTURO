-- Seeds (usuarios iniciales + roles) para una BD nueva.
-- IMPORTANTE:
-- - Cambia los correos, DPI y contraseñas antes de usar en un entorno real.
-- - Las contraseñas aqui ya estan en bcrypt (como espera el backend).

-- Admin
INSERT INTO users (first_name, last_name, dpi, phone, birth_date, gender, address, email, password, role, status)
SELECT 'Admin', 'C.FUTURO', '0000000000001', NULL, NULL, NULL, NULL, 'admin@cfuturo.local',
       '$2b$10$kFE2KiAGDRV1TbF8ldYtNOKLUudo1c5Uj9NHu/nCmQ6BocWG/K8Xi',
       'admin', 'activo'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@cfuturo.local');

-- Director
INSERT INTO users (first_name, last_name, dpi, phone, birth_date, gender, address, email, password, role, status)
SELECT 'Director', 'C.FUTURO', '0000000000002', NULL, NULL, NULL, NULL, 'director@cfuturo.local',
       '$2b$10$ToulenOJ5lAsfoTZ8O8OfeEfdxn2qXY01Nz3A8aM4jHe6gPZPVAea',
       'director', 'activo'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'director@cfuturo.local');

-- Maestro/Teacher
INSERT INTO users (first_name, last_name, dpi, phone, birth_date, gender, address, email, password, role, status)
SELECT 'Maestro', 'Demo', '0000000000003', NULL, NULL, NULL, NULL, 'teacher@cfuturo.local',
       '$2b$10$qj4vY3nMbJnCWiV0Dre7yuDqN5nvGr/kfTdlx4nyUpEehPZI2bexm',
       'teacher', 'activo'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'teacher@cfuturo.local');

-- Alumno/Student
INSERT INTO users (first_name, last_name, dpi, phone, birth_date, gender, address, email, password, role, status)
SELECT 'Alumno', 'Demo', '0000000000004', NULL, NULL, NULL, NULL, 'student@cfuturo.local',
       '$2b$10$GrzDQPrzxOkursT4iX0btOiuiNdxHVHPccFz1O2Yycm2svkAAqMJe',
       'student', 'activo'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'student@cfuturo.local');

