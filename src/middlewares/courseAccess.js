import { pool } from "../db.js";

const isTeacherRole = (role) => role === "teacher" || role === "maestro";
const isStudentRole = (role) => role === "student" || role === "alumno";
const isStaffRole = (role) => role === "admin" || role === "director";
export const requireTeacherOwnsCourse = async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId || req.params.id);
    if (!Number.isFinite(courseId)) {
      return res.status(400).json({ message: "courseId invalido" });
    }

    if (!req.user || !isTeacherRole(req.user.role)) {
      return res.status(403).json({ message: "Solo maestros" });
    }

    const [rows] = await pool.query(
      "SELECT id, teacher_id FROM courses WHERE id = ?",
      [courseId]
    );

    const course = rows && rows[0];
    if (!course) {
      return res.status(404).json({ message: "Curso no encontrado" });
    }

    if (Number(course.teacher_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: "No eres el maestro de este curso" });
    }

    req.course = course;
    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error validando maestro" });
  }
};

export const requireEnrolledStudent = async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId || req.params.id);
    if (!Number.isFinite(courseId)) {
      return res.status(400).json({ message: "courseId invalido" });
    }

    if (!req.user || !isStudentRole(req.user.role)) {
      return res.status(403).json({ message: "Solo alumnos" });
    }

    const [rows] = await pool.query(
      "SELECT id, status FROM course_students WHERE course_id = ? AND student_id = ? LIMIT 1",
      [courseId, req.user.id]
    );

    if (!rows || rows.length === 0) {
      return res.status(403).json({ message: "No estas inscrito en este curso" });
    }

    const enr = rows[0];
    if (String(enr.status || "").toLowerCase() !== "activo") {
      return res.status(403).json({ message: "Tu inscripcion no esta activa" });
    }

    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error validando inscripcion" });
  }
};

export const requireTeacherOrEnrolled = async (req, res, next) => {
  const role = req.user?.role;
  // Admin/director: permitir acceso de lectura a contenido del curso.
  if (isStaffRole(role)) {
    return next();
  }
  if (isTeacherRole(role)) {
    return requireTeacherOwnsCourse(req, res, next);
  }
  if (isStudentRole(role)) {
    return requireEnrolledStudent(req, res, next);
  }
  return res.status(403).json({ message: "No autorizado" });
};

