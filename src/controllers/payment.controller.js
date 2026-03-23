import { pool } from "../db.js";

// Crear pago (flujo manual: queda pendiente hasta confirmacion del admin)
export const createPayment = async (req, res) => {
  try {
    const { student_id, course_id, amount, payment_method, voucher_url, voucher_key, voucher_filename, voucher_note } = req.body;

    // Student id siempre viene del JWT; si el body manda student_id, debe coincidir.
    const jwtStudentId = req.user.id;
    if (student_id && Number(student_id) !== Number(jwtStudentId)) {
      return res
        .status(403)
        .json({ message: "student_id no coincide con el token" });
    }

    if (!course_id || !amount || !payment_method) {
      return res.status(400).json({
        message: "course_id, amount y payment_method son requeridos",
      });
    }

    // Siempre queda pendiente hasta confirmacion del admin/director.
    const nextStatus = "pendiente";

    const [result] = await pool.query(
      `INSERT INTO course_payments
      (student_id, course_id, amount, payment_date, payment_method, status, voucher_url, voucher_key, voucher_filename, voucher_note, voucher_uploaded_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        jwtStudentId,
        course_id,
        amount,
        new Date(),
        String(payment_method),
        nextStatus,
        voucher_url ? String(voucher_url) : null,
        voucher_key ? String(voucher_key) : null,
        voucher_filename ? String(voucher_filename) : null,
        voucher_note ? String(voucher_note).slice(0, 500) : null,
        voucher_url || voucher_key ? new Date() : null,
      ]
    );

    res.json({
      message: "Pago registrado, pendiente de confirmacion",
      paymentId: result.insertId,
      status: nextStatus,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error registrando pago" });
  }
};

async function ensureEnrollment(studentId, courseId) {
  const [existing] = await pool.query(
    "SELECT id, status FROM course_students WHERE student_id=? AND course_id=? LIMIT 1",
    [studentId, courseId]
  );

  if (existing.length > 0) {
    const row = existing[0];
    if (String(row.status || "").toLowerCase() !== "activo") {
      await pool.query(
        "UPDATE course_students SET status='activo' WHERE id=?",
        [row.id]
      );
    }
    return;
  }

  // course_students: enrolled_at tiene default, status enum incluye 'activo'
  await pool.query(
    `INSERT INTO course_students (course_id, student_id, status)
     VALUES (?,?,?)`,
    [courseId, studentId, "activo"]
  );
}

// Confirmar pago (admin/director): marca pagado y crea inscripcion
export const confirmPayment = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      "SELECT id, student_id, course_id, status FROM course_payments WHERE id = ?",
      [id]
    );

    const payment = rows[0];
    if (!payment) {
      return res.status(404).json({ message: "Pago no encontrado" });
    }

    await pool.query(
      `UPDATE course_payments
       SET status = 'pagado'
       WHERE id = ?`,
      [id]
    );

    await ensureEnrollment(payment.student_id, payment.course_id);

    res.json({ message: "Pago confirmado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error confirmando el pago" });
  }
};

// Cancelar pago (admin/director)
export const cancelPayment = async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await pool.query(
      `UPDATE course_payments
       SET status = 'cancelado'
       WHERE id = ?`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Pago no encontrado" });
    }

    res.json({ message: "Pago cancelado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error cancelando el pago" });
  }
};

