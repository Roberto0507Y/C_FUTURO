-- Crear usuario MySQL para produccion (permisos minimos)
-- Reemplaza el password y, si aplica, el host (por ejemplo, el security group / IP).

CREATE USER IF NOT EXISTS 'cfuturo_app'@'%' IDENTIFIED BY 'CHANGE_ME_STRONG_DB_PASSWORD';

-- Permisos tipicos para una app: CRUD sobre el esquema
GRANT SELECT, INSERT, UPDATE, DELETE
ON colegio_cfuturo.*
TO 'cfuturo_app'@'%';

FLUSH PRIVILEGES;

-- Nota:
-- Si quieres aun mas restriccion, podemos limitar por tablas o quitar DELETE.
-- Pero el LMS hoy hace eliminacion logica en cursos/inscripciones (UPDATE), asi que DELETE no es imprescindible.