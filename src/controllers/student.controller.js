import { pool } from "../db.js";

// 2) Cursos inscritos del estudiante
// En tu DB: course_students (course_id, student_id)
export const getMyCourses = async (req, res) => {
  try {
    const studentId = req.user.id;

    const [rows] = await pool.query(
      `SELECT c.*
       FROM course_students cs
       JOIN courses c ON cs.course_id = c.id
       WHERE cs.student_id = ? AND cs.status = 'activo' AND c.status <> 'cancelado'`,
      [studentId]
    );

    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener cursos del estudiante" });
  }
};

// 3) Pagos del estudiante (para dashboard)
export const getMyPayments = async (req, res) => {
  try {
    const studentId = req.user.id;

    const [rows] = await pool.query(
      `SELECT 
        cp.id,
        cp.course_id,
        cp.amount,
        cp.payment_date,
        cp.payment_method,
        cp.status,
        c.name AS course_name,
        c.code AS course_code
      FROM course_payments cp
      JOIN courses c ON c.id = cp.course_id
      WHERE cp.student_id = ?
      ORDER BY cp.id DESC`,
      [studentId]
    );

    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener pagos del estudiante" });
  }
};



