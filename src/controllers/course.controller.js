import crypto from "crypto";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { pool } from "../db.js";
import path from "path";
import { deleteObjectByKey, shouldUseS3 } from "../services/s3.js";

function isAllowedCourseImageExt(filename) {
  const name = String(filename || "").toLowerCase();
  return (
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".png") ||
    name.endsWith(".webp") ||
    name.endsWith(".gif") ||
    name.endsWith(".avif")
  );
}

function courseImageS3KeyFromUrl(image) {
  if (!image) return null;
  if (!shouldUseS3()) return null;

  const raw = String(image || "").trim();
  if (!raw) return null;

  let pathname;
  try {
    pathname = new URL(raw).pathname;
  } catch {
    return null;
  }

  const key = String(pathname || "").replace(/^\/+/, "");
  if (!key || key.includes("..")) return null;

  // Only delete objects that look like course images (avoid accidental deletes).
  if (!key.includes("/courses/") && !key.startsWith("courses/")) return null;

  const base = path.posix.basename(key);
  if (!base || base === "." || base === "..") return null;
  if (!isAllowedCourseImageExt(base)) return null;

  return key;
}

async function tryDeleteUploadedCourseImage(image) {
  // S3 uploads (cleanup on failed course creation)
  const key = courseImageS3KeyFromUrl(image);
  if (!key) return;
  try {
    await deleteObjectByKey(key);
  } catch {
    // best-effort cleanup
  }
}
// Obtener cursos
export const getCourses = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        c.id,
        c.name,
        c.code,
        c.description,
        c.image,
        c.start_date,
        c.end_date,
        c.capacity,
        c.credits,
        c.price,
        c.classroom,
        u.first_name AS teacher_name,
        u.last_name AS teacher_lastname
      FROM courses c
      LEFT JOIN users u ON c.teacher_id = u.id
      WHERE c.status <> 'cancelado'
    `);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener cursos" });
  }
};
const isTeacherRole = (role) => role === "teacher" || role === "maestro";
async function assertTeacherOwnsCourse(courseId, teacherId) {
  const [rows] = await pool.query(
    "SELECT id, teacher_id FROM courses WHERE id = ?",
    [courseId]
  );
  const course = rows[0];
  if (!course) return { ok: false, reason: "not_found" };
  if (Number(course.teacher_id) !== Number(teacherId)) return { ok: false, reason: "forbidden" };
  return { ok: true, course };
}
// Actualizar curso
export const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    // Si es teacher/maestro, solo puede editar cursos propios
    const role = req.user?.role;
    if (isTeacherRole(role)) {
      const ownership = await assertTeacherOwnsCourse(id, req.user.id);
      if (!ownership.ok) {
        if (ownership.reason === "not_found") return res.status(404).json({ message: "Curso no encontrado" });
        return res.status(403).json({ message: "No puedes editar este curso" });
      }
    }
    const {
      name,
      code,
      description,
      teacher_id,
      start_date,
      end_date,
      capacity,
      credits,
      price,
      classroom,
      image,
    } = req.body;
    // Teacher no puede cambiar teacher_id
    let nextTeacherId = teacher_id;
    if (isTeacherRole(role)) {
      nextTeacherId = req.user.id;
    }

    const parts = [];
    const values = [];
    const has = (k) => Object.prototype.hasOwnProperty.call(req.body, k);

    // Teachers: forzamos teacher_id al usuario autenticado (no editable)
    if (isTeacherRole(role)) {
      parts.push("teacher_id=?");
      values.push(req.user.id);
    } else if (has("teacher_id")) {
      parts.push("teacher_id=?");
      values.push(nextTeacherId ?? null);
    }

    if (has("name")) {
      if (!name) return res.status(400).json({ message: "name es requerido" });
      parts.push("name=?");
      values.push(name);
    }

    if (has("code")) {
      if (!code) return res.status(400).json({ message: "code es requerido" });
      parts.push("code=?");
      values.push(code);
    }

    if (has("description")) {
      parts.push("description=?");
      values.push(description ?? null);
    }

    if (has("start_date")) {
      parts.push("start_date=?");
      values.push(start_date || null);
    }

    if (has("end_date")) {
      parts.push("end_date=?");
      values.push(end_date || null);
    }

    if (has("capacity")) {
      const v = capacity === "" ? null : capacity;
      parts.push("capacity=?");
      values.push(v ?? null);
    }

    if (has("credits")) {
      const v = credits === "" ? null : credits;
      parts.push("credits=?");
      values.push(v ?? null);
    }

    if (has("price")) {
      // Teachers: el precio lo define Admin/Director.
      if (isTeacherRole(role)) {
        // ignore
      } else {
      // Normaliza price: "" -> NULL (evita que MySQL lo convierta en 0)
      let normalizedPriceUpdate = price;
      if (price === "") normalizedPriceUpdate = null;
      if (
        normalizedPriceUpdate !== undefined &&
        normalizedPriceUpdate !== null &&
        String(normalizedPriceUpdate) !== ""
      ) {
        const n = Number(normalizedPriceUpdate);
        if (!Number.isFinite(n) || n < 0) {
          return res.status(400).json({ message: "price invalido" });
        }
        normalizedPriceUpdate = n;
      }
      parts.push("price=?");
      values.push(normalizedPriceUpdate ?? null);
      }
    }

    if (has("classroom")) {
      parts.push("classroom=?");
      values.push(classroom ?? null);
    }

    if (has("image")) {
      parts.push("image=?");
      values.push(image ?? null);
    }

    if (parts.length === 0) {
      return res.status(400).json({ message: "Nada para actualizar" });
    }

    values.push(id);
    try {
      await pool.query(`UPDATE courses SET ${parts.join(", ")} WHERE id=?`, values);
    } catch (e) {
      if (String(e?.code || "") === "ER_DUP_ENTRY") {
        return res.status(409).json({ message: "El codigo del curso ya existe" });
      }
      throw e;
    }
    res.json({
      message: "Curso actualizado correctamente",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Error al actualizar el curso",
    });
  }
};
// Obtener un curso por ID
export const getCourseById = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT 
        c.*, 
        u.first_name AS teacher_name,
        u.last_name AS teacher_lastname
       FROM courses c
       LEFT JOIN users u ON c.teacher_id = u.id
      WHERE c.id = ? AND c.status <> 'cancelado'`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({
        message: "Curso no encontrado",
      });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Error al obtener el curso",
    });
  }
};
// Eliminar curso
export const deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;
    // Si es teacher/maestro, solo puede eliminar cursos propios
    const role = req.user?.role;
    if (isTeacherRole(role)) {
      const ownership = await assertTeacherOwnsCourse(id, req.user.id);
      if (!ownership.ok) {
        if (ownership.reason === "not_found") return res.status(404).json({ message: "Curso no encontrado" });
        return res.status(403).json({ message: "No puedes eliminar este curso" });
      }
    }
    // Eliminacion logica: evitamos problemas de llaves foraneas (tareas, anuncios, etc.)
    // y mantenemos historial.
    const [result] = await pool.query(
      "UPDATE courses SET status = ? WHERE id = ?",
      ["cancelado", id]
    );
    if (!result || Number(result.affectedRows || 0) === 0) {
      return res.status(404).json({ message: "Curso no encontrado" });
    }
    // Revocar accesos del curso
    await pool.query(
      "UPDATE course_students SET status = ? WHERE course_id = ?",
      ["cancelado", id]
    );
    res.json({
      message: "Curso eliminado correctamente",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Error al eliminar el curso",
    });
  }
};
// Crear curso
export const createCourse = async (req, res) => {
  let image = null;
  try {
    const {
      name,
      code,
      description,
      start_date,
      end_date,
      capacity,
      credits,
      price,
      classroom,
      image: imageFromBody,
    } = req.body;
    image = imageFromBody;
    const teacherIdFromBody =
      req.body.teacherIdFromBody ?? req.body.teacher_id ?? req.body.teacherId;
    // Validacion basica
    if (!name || !code || !start_date || !end_date) {
      return res.status(400).json({
        message: "Faltan campos obligatorios: name, code, start_date, end_date",
      });
    }
    // Si el que crea es maestro/teacher, usamos su id del token
    const role = req.user?.role;
    let teacher_id = teacherIdFromBody;
    if (isTeacherRole(role)) {
      teacher_id = req.user.id;
    }

    // Normaliza price: "" -> NULL (evita que MySQL lo convierta en 0)
    let normalizedPrice = null;
    // Teachers: el precio lo define Admin/Director, no el maestro.
    if (!isTeacherRole(role) && price !== undefined && price !== null && String(price) !== "") {
      const n = Number(price);
      if (!Number.isFinite(n) || n < 0) {
        return res.status(400).json({ message: "price invalido" });
      }
      normalizedPrice = n;
    }
    const [result] = await pool.query(
      `INSERT INTO courses
      (name, code, description, teacher_id, start_date, end_date, capacity, credits, price, classroom, image)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        code,
        description || null,
        teacher_id || null,
        start_date,
        end_date,
        capacity ?? null,
        credits ?? null,
        normalizedPrice,
        classroom ?? null,
        image || null,
      ]
    );
    return res.status(201).json({
      message: "Curso creado correctamente",
      courseId: result.insertId,
    });
  } catch (error) {
    // console.error omitido para ER_DUP_ENTRY (codigo duplicado)

    // Si el codigo del curso es UNIQUE y ya existe, devolvemos 409 (conflict)
    if (error && error.code === "ER_DUP_ENTRY") {
      // Limpia imagen subida si se mando desde /api/uploads/courses
      await tryDeleteUploadedCourseImage(image);
      return res.status(409).json({ message: "El codigo del curso ya existe. Usa otro codigo." });
    }

    console.error(error);

    // Si fallo por cualquier otra razon, intenta limpiar imagen subida tambien
    await tryDeleteUploadedCourseImage(image);
    return res.status(500).json({ message: "Error al crear el curso" });
  }
};

// Info de pago para checkout (solo alumno). Evita exponer links en catalogo publico.
export const getCoursePaymentInfo = async (req, res) => {
  try {
    const courseId = Number(req.params.id);
    if (!Number.isFinite(courseId)) return res.status(400).json({ message: "Curso invalido" });

    const [[course]] = await pool.query(
      "SELECT id, price, payment_link FROM courses WHERE id = ? AND status <> 'cancelado' LIMIT 1",
      [courseId]
    );

    if (!course) return res.status(404).json({ message: "Curso no encontrado" });

    res.json({
      course_id: Number(course.id),
      price: course.price === null || course.price === undefined ? null : Number(course.price),
      payment_link: course.payment_link || null,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error obteniendo info de pago" });
  }
};
// 5 + 6) Estudiantes inscritos y estado de pago por curso
export const getCourseStudents = async (req, res) => {
  try {
    const { id } = req.params; // course id
    // Si es teacher/maestro, solo puede ver estudiantes de sus cursos
    const role = req.user?.role;
    if (isTeacherRole(role)) {
      const ownership = await assertTeacherOwnsCourse(id, req.user.id);
      if (!ownership.ok) {
        if (ownership.reason === "not_found") return res.status(404).json({ message: "Curso no encontrado" });
        return res.status(403).json({ message: "No puedes ver estudiantes de este curso" });
      }
    }
    const [rows] = await pool.query(
      `SELECT
        u.id AS student_id,
        u.first_name,
        u.last_name,
        u.email,
        cs.status AS enrollment_status,
        COALESCE(cp.status, 'pendiente') AS payment_status
      FROM course_students cs
      JOIN users u ON cs.student_id = u.id
      LEFT JOIN (
        SELECT cp1.student_id, cp1.course_id, cp1.status
        FROM course_payments cp1
        INNER JOIN (
          SELECT student_id, course_id, MAX(id) AS max_id
          FROM course_payments
          GROUP BY student_id, course_id
        ) latest
        ON latest.max_id = cp1.id
      ) cp
      ON cp.student_id = cs.student_id AND cp.course_id = cs.course_id
      WHERE cs.course_id = ?
      ORDER BY u.last_name, u.first_name`,
      [id]
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener estudiantes del curso" });
  }
};
// Expulsar/cancelar inscripcion de un estudiante (admin/director o maestro dueno del curso)
export const removeCourseStudent = async (req, res) => {
  try {
    const courseId = Number(req.params.id);
    const studentId = Number(req.params.studentId);
    if (!Number.isFinite(courseId) || !Number.isFinite(studentId)) {
      return res.status(400).json({ message: "Parametros invalidos" });
    }
    const role = req.user?.role;
    if (isTeacherRole(role)) {
      const ownership = await assertTeacherOwnsCourse(courseId, req.user.id);
      if (!ownership.ok) {
        if (ownership.reason === "not_found") return res.status(404).json({ message: "Curso no encontrado" });
        return res.status(403).json({ message: "No puedes expulsar estudiantes de este curso" });
      }
    }
    const [result] = await pool.query(
      "UPDATE course_students SET status = ? WHERE course_id = ? AND student_id = ?",
      ["cancelado", courseId, studentId]
    );
    if (!result || Number(result.affectedRows || 0) === 0) {
      return res.status(404).json({ message: "Inscripcion no encontrada" });
    }
    return res.json({ message: "Estudiante expulsado" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Error expulsando estudiante" });
  }
};
// Inscripcion gratuita (solo si el curso es gratis)
export const enrollFreeCourse = async (req, res) => {
  try {
    const courseId = Number(req.params.id);
    const studentId = req.user.id;
    const [cRows] = await pool.query(
      "SELECT id, price FROM courses WHERE id = ?",
      [courseId]
    );
    const course = cRows && cRows[0];
    if (!course) {
      return res.status(404).json({ message: "Curso no encontrado" });
    }
    const price = Number(course.price || 0);
    if (Number.isFinite(price) && price > 0) {
      return res.status(400).json({ message: "Este curso no es gratis" });
    }
    const [existing] = await pool.query(
      "SELECT id FROM course_students WHERE course_id=? AND student_id=?",
      [courseId, studentId]
    );
    if (existing.length > 0) {
      return res.json({ message: "Ya estas inscrito" });
    }
    await pool.query(
      "INSERT INTO course_students (course_id, student_id, status) VALUES (?,?,?)",
      [courseId, studentId, "activo"]
    );
    return res.status(201).json({ message: "Inscripcion creada" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Error inscribiendo" });
  }
};
function safeRoomPart(input) {
  return String(input || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

function buildRoomName(courseId, courseCode) {
  const code = safeRoomPart(courseCode) || "CURSO";
  const secret = config.meet?.roomSecret || config.jwtSecret;
  const sig = crypto.createHmac("sha256", secret).update(`${courseId}:${code}`).digest("hex").slice(0, 10);
  return `CFUTURO-${code}-${courseId}-${sig}`;
}

function normalizeBaseUrl(url) {
  const u = String(url || "").trim();
  return u.endsWith("/") ? u.slice(0, -1) : u;
}

function makeJitsiJwt({ room, user, isModerator }) {
  const secret = config.meet?.jwt?.secret || "";
  if (!secret) return null;

  const minutes = Number(config.meet?.jwt?.minutes || 60);
  const exp = Math.floor(Date.now() / 1000) + minutes * 60;

  const baseUrl = normalizeBaseUrl(config.meet?.jitsiBaseUrl || "https://meet.jit.si");
  const host = (() => {
    try {
      return new URL(baseUrl).hostname;
    } catch {
      return "";
    }
  })();

  const payload = {
    aud: config.meet?.jwt?.audience || "jitsi",
    iss: config.meet?.jwt?.issuer || "cfuturo",
    sub: config.meet?.jwt?.subject || host || "",
    room,
    exp,
    context: {
      user: {
        id: String(user?.id || ""),
        name: String(user?.name || "Usuario"),
        email: String(user?.email || ""),
        moderator: !!isModerator,
      },
    },
  };

  return jwt.sign(payload, secret, { algorithm: "HS256" });
}

// Info segura de sala (solo usuarios con acceso al curso)
export const getCourseRoom = async (req, res) => {
  try {
    const courseId = Number(req.params.id);
    if (!Number.isFinite(courseId)) return res.status(400).json({ message: "Curso invalido" });

    const [rows] = await pool.query(
      "SELECT id, code, name, status FROM courses WHERE id = ? LIMIT 1",
      [courseId]
    );

    const course = rows && rows[0];
    if (!course || String(course.status || "").toLowerCase() === "cancelado") {
      return res.status(404).json({ message: "Curso no encontrado" });
    }

    const baseUrl = normalizeBaseUrl(config.meet?.jitsiBaseUrl || "https://meet.jit.si");
    const room = buildRoomName(courseId, course.code);

    const role = req.user?.role;
    const isModerator = role === "admin" || role === "director" || role === "maestro" || role === "teacher";

    const user = {
      id: req.user?.id,
      name: `${req.user?.first_name || ""} ${req.user?.last_name || ""}`.trim() || "Usuario",
      email: req.user?.email || "",
    };

    const token = makeJitsiJwt({ room, user, isModerator });
    const joinUrl = `${baseUrl}/${room}${token ? `?jwt=${token}` : ""}`;
    const embedUrl = `${joinUrl}#config.prejoinPageEnabled=false`;

    return res.json({
      baseUrl,
      room,
      joinUrl,
      embedUrl,
      jwtEnabled: !!token,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Error obteniendo sala" });
  }
};







