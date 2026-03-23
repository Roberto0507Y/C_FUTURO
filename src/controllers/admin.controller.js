import { pool } from "../db.js";

// Admin: list users
export const adminListUsers = async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, first_name, last_name, email, role, phone FROM users ORDER BY id ASC"
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener usuarios" });
  }
};

// Admin: update user role
export const adminUpdateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const allowed = ["admin", "director", "maestro", "alumno", "padre"];
    if (!allowed.includes(role)) {
      return res.status(400).json({ message: "Rol invalido" });
    }

    const [result] = await pool.query("UPDATE users SET role=? WHERE id=?", [
      role,
      id,
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    res.json({ message: "Rol actualizado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error actualizando rol" });
  }
};

// Admin: list courses (with teacher name)
export const adminListCourses = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, u.first_name AS teacher_first_name, u.last_name AS teacher_last_name, u.email AS teacher_email
       FROM courses c
       LEFT JOIN users u ON u.id = c.teacher_id
       ORDER BY c.id DESC`
    );

    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener cursos" });
  }
};

// Admin: update course pricing + payment link
export const adminUpdateCoursePricing = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ message: "Curso invalido" });

    const has = (k) => Object.prototype.hasOwnProperty.call(req.body, k);
    const parts = [];
    const values = [];

    if (has("price")) {
      let normalized = req.body.price;
      if (normalized === "") normalized = null;
      if (normalized !== null && normalized !== undefined && String(normalized) !== "") {
        const n = Number(normalized);
        if (!Number.isFinite(n) || n < 0) return res.status(400).json({ message: "price invalido" });
        normalized = n;
      }
      parts.push("price=?");
      values.push(normalized ?? null);
    }

    if (has("payment_link")) {
      const raw = String(req.body.payment_link || "").trim();
      if (raw) {
        // basic URL validation
        let u;
        try {
          u = new URL(raw);
        } catch {
          return res.status(400).json({ message: "payment_link invalido" });
        }
        if (u.protocol !== "https:") return res.status(400).json({ message: "payment_link debe ser https" });
        parts.push("payment_link=?");
        values.push(raw);
      } else {
        parts.push("payment_link=?");
        values.push(null);
      }
    }

    if (parts.length === 0) return res.status(400).json({ message: "Nada para actualizar" });

    values.push(id);
    const [result] = await pool.query(`UPDATE courses SET ${parts.join(", ")} WHERE id=?`, values);
    if (!result || Number(result.affectedRows || 0) === 0) return res.status(404).json({ message: "Curso no encontrado" });

    res.json({ message: "Curso actualizado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error actualizando curso" });
  }
};

// Admin: list payments (joined)
export const adminListPayments = async (req, res) => {
  try {
      const [rows] = await pool.query(
        `SELECT 
          cp.id,
          cp.student_id,
          cp.course_id,
          cp.amount,
          cp.payment_date,
          cp.payment_method,
          cp.status,
          cp.voucher_key,
          cp.voucher_filename,
          u.first_name,
          u.last_name,
          u.email,
          c.name AS course_name,
          c.code AS course_code
      FROM course_payments cp
      JOIN users u ON u.id = cp.student_id
      JOIN courses c ON c.id = cp.course_id
      ORDER BY cp.id DESC`
    );

    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener pagos" });
  }
};

// Admin: stats
export const adminStats = async (req, res) => {
  try {
    const [[usersRow]] = await pool.query("SELECT COUNT(*) AS total_users FROM users");
    const [[coursesRow]] = await pool.query("SELECT COUNT(*) AS total_courses FROM courses WHERE status <> 'cancelado'");
    const [[paymentsRow]] = await pool.query("SELECT COUNT(*) AS total_payments FROM course_payments");
    const [[revenueRow]] = await pool.query(
      "SELECT COALESCE(SUM(amount), 0) AS total_revenue FROM course_payments WHERE status = 'pagado'"
    );

    res.json({
      total_users: Number(usersRow.total_users || 0),
      total_courses: Number(coursesRow.total_courses || 0),
      total_payments: Number(paymentsRow.total_payments || 0),
      total_revenue: Number(revenueRow.total_revenue || 0),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener estadisticas" });
  }
};

