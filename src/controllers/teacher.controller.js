import { pool } from "../db.js";

// 2) Cursos creados por el maestro
export const getTeacherCourses = async (req, res) => {
  try {
    const teacherId = req.user.id;

    const [rows] = await pool.query(
      `SELECT 
        c.*,
        (SELECT COUNT(*) FROM course_students cs WHERE cs.course_id = c.id) AS enrolled_count,
        (SELECT COALESCE(SUM(cp.amount), 0) 
         FROM course_payments cp 
         WHERE cp.course_id = c.id AND cp.status = 'pagado') AS revenue
      FROM courses c
      WHERE c.teacher_id = ? AND c.status <> 'cancelado'
      ORDER BY c.id DESC`,
      [teacherId]
    );

    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener cursos del maestro" });
  }
};
