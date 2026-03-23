import { pool } from "../db.js";

const isTeacherRole = (role) => role === "teacher" || role === "maestro";
const isStudentRole = (role) => role === "student" || role === "alumno";
const isStaffRole = (role) => role === "admin" || role === "director";

const normalizeAttemptsLimit = (value, { allowUndefined } = { allowUndefined: true }) => {
  if (value === undefined) return allowUndefined ? undefined : null;
  if (value === null || value === "" || value === "ilimitado" || value === "unlimited") return null;

  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 3) {
    throw new Error("attempts_limit invalido");
  }
  return n;
};

const normalizeDurationMinutes = (value, { allowUndefined } = { allowUndefined: true }) => {
  if (value === undefined) return allowUndefined ? undefined : null;
  if (value === null || value === "") return null;

  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 720) {
    throw new Error("duration_minutes invalido");
  }
  return n;
};

async function ensureStudentEnrolled(courseId, studentId) {
  const [[row]] = await pool.query(
    "SELECT id FROM course_students WHERE course_id = ? AND student_id = ? AND status = 'activo' LIMIT 1",
    [courseId, studentId]
  );
  return Boolean(row);
}

async function ensureTeacherOwnsCourse(courseId, teacherId) {
  const [[row]] = await pool.query(
    "SELECT id FROM courses WHERE id = ? AND teacher_id = ? LIMIT 1",
    [courseId, teacherId]
  );
  return Boolean(row);
}

async function getAssignmentCourse(assignmentId) {
  const [[row]] = await pool.query(
    "SELECT id, course_id FROM assignments WHERE id = ? LIMIT 1",
    [assignmentId]
  );
  return row || null;
}

async function getSubmissionCourse(submissionId) {
  const [[row]] = await pool.query(
    `SELECT s.id, a.course_id
     FROM assignment_submissions s
     JOIN assignments a ON a.id = s.assignment_id
     WHERE s.id = ?
     LIMIT 1`,
    [submissionId]
  );
  return row || null;
}

async function userCanAccessCourse(user, courseId) {
  if (!user) return false;
  if (isStaffRole(user.role)) return true;
  if (isTeacherRole(user.role)) return ensureTeacherOwnsCourse(courseId, user.id);
  if (isStudentRole(user.role)) return ensureStudentEnrolled(courseId, user.id);
  return false;
}

async function listAssignmentsWithAttempts(courseId) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, s.attempts_limit
       FROM assignments a
       LEFT JOIN assignment_settings s ON s.assignment_id = a.id
       WHERE a.course_id = ?
       ORDER BY a.id DESC`,
      [courseId]
    );
    return rows;
  } catch (e) {
    if (e && e.code === "ER_NO_SUCH_TABLE") {
      const [rows] = await pool.query(
        `SELECT a.*, NULL AS attempts_limit
         FROM assignments a
         WHERE a.course_id = ?
         ORDER BY a.id DESC`,
        [courseId]
      );
      return rows;
    }
    throw e;
  }
}

async function getAttemptsLimitForAssignment(assignmentId) {
  try {
    const [[row]] = await pool.query(
      "SELECT attempts_limit FROM assignment_settings WHERE assignment_id = ? LIMIT 1",
      [assignmentId]
    );
    return row ? row.attempts_limit : null;
  } catch (e) {
    if (e && e.code === "ER_NO_SUCH_TABLE") return null;
    throw e;
  }
}

// Announcements
export const listAnnouncements = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const [rows] = await pool.query(
      `SELECT a.*, u.first_name, u.last_name
       FROM course_announcements a
       JOIN users u ON u.id = a.teacher_id
       WHERE a.course_id = ?
       ORDER BY a.id DESC`,
      [courseId]
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error listando anuncios" });
  }
};

export const createAnnouncement = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const teacherId = req.user.id;
    const { title, body } = req.body;

    if (!title || !body) {
      return res.status(400).json({ message: "title y body son requeridos" });
    }

    const [result] = await pool.query(
      `INSERT INTO course_announcements (course_id, teacher_id, title, body)
       VALUES (?,?,?,?)`,
      [courseId, teacherId, title, body]
    );

    await notifyCourseStudents({
      courseId,
      actorId: teacherId,
      type: "announcement",
      title,
      linkUrl: `/course/${courseId}?tab=anuncios`,
      meta: { announcement_id: result.insertId },
    });

    res.status(201).json({ message: "Anuncio creado", id: result.insertId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error creando anuncio" });
  }
};

// Materials
export const listMaterials = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const [rows] = await pool.query(
      `SELECT m.*
       FROM course_materials m
       WHERE m.course_id = ?
       ORDER BY m.id DESC`,
      [courseId]
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error listando materiales" });
  }
};

export const createMaterial = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const teacherId = req.user.id;
    const { title, body, file_url } = req.body;

    if (!title) {
      return res.status(400).json({ message: "title es requerido" });
    }

    const [result] = await pool.query(
      `INSERT INTO course_materials (course_id, teacher_id, title, body, file_url)
       VALUES (?,?,?,?,?)`,
      [courseId, teacherId, title, body || null, file_url || null]
    );

    await notifyCourseStudents({
      courseId,
      actorId: teacherId,
      type: "material",
      title,
      linkUrl: `/course/${courseId}?tab=materiales`,
      meta: { material_id: result.insertId },
    });

    res.status(201).json({ message: "Material creado", id: result.insertId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error creando material" });
  }
};

// Assignments
export const listAssignments = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const rows = await listAssignmentsWithAttempts(courseId);
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error listando tareas" });
  }
};

export const createAssignment = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const teacherId = req.user.id;
    const { title, description, due_at, points, attempts_limit } = req.body;

    if (!title) {
      return res.status(400).json({ message: "title es requerido" });
    }

    let attemptsLimit = null;
    try {
      attemptsLimit = normalizeAttemptsLimit(attempts_limit, { allowUndefined: false });
    } catch {
      return res.status(400).json({ message: "Intentos de entrega invalidos (1 a 3 o ilimitado)" });
    }

    const [result] = await pool.query(
      `INSERT INTO assignments (course_id, teacher_id, title, description, due_at, points)
       VALUES (?,?,?,?,?,?)`,
      [courseId, teacherId, title, description || null, due_at || null, points ?? null]
    );

    try {
      await pool.query(
        `INSERT INTO assignment_settings (assignment_id, attempts_limit)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE attempts_limit=VALUES(attempts_limit), updated_at=CURRENT_TIMESTAMP`,
        [result.insertId, attemptsLimit]
      );
    } catch (e) {
      // Si la tabla no existe aun, se toma como ilimitado.
      if (!(e && e.code === "ER_NO_SUCH_TABLE")) throw e;
    }

    await notifyCourseStudents({
      courseId,
      actorId: teacherId,
      type: "assignment",
      title,
      linkUrl: `/course/${courseId}?tab=tareas`,
      meta: { assignment_id: result.insertId },
    });

    res.status(201).json({ message: "Tarea creada", id: result.insertId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error creando tarea" });
  }
};

export const updateAssignment = async (req, res) => {
  try {
    const assignmentId = Number(req.params.assignmentId);
    const teacherId = req.user.id;
    const { title, description, due_at, points, attempts_limit } = req.body;

    const asg = await getAssignmentCourse(assignmentId);
    if (!asg) return res.status(404).json({ message: "Tarea no encontrada" });

    const owns = await ensureTeacherOwnsCourse(asg.course_id, teacherId);
    if (!owns) return res.status(403).json({ message: "No eres el maestro de este curso" });

    await pool.query(
      `UPDATE assignments SET title=?, description=?, due_at=?, points=? WHERE id=?`,
      [title, description || null, due_at || null, points ?? null, assignmentId]
    );

    if (attempts_limit !== undefined) {
      let attemptsLimit = null;
      try {
        attemptsLimit = normalizeAttemptsLimit(attempts_limit, { allowUndefined: false });
      } catch {
        return res.status(400).json({ message: "Intentos de entrega invalidos (1 a 3 o ilimitado)" });
      }

      try {
        await pool.query(
          `INSERT INTO assignment_settings (assignment_id, attempts_limit)
           VALUES (?, ?)
           ON DUPLICATE KEY UPDATE attempts_limit=VALUES(attempts_limit), updated_at=CURRENT_TIMESTAMP`,
          [assignmentId, attemptsLimit]
        );
      } catch (e) {
        if (!(e && e.code === "ER_NO_SUCH_TABLE")) throw e;
      }
    }

    res.json({ message: "Tarea actualizada" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error actualizando tarea" });
  }
};

// Submissions
export const createSubmission = async (req, res) => {
  try {
    const assignmentId = Number(req.params.assignmentId);
    const studentId = req.user.id;
    const { content, file_url } = req.body;

    const asg = await getAssignmentCourse(assignmentId);
    if (!asg) return res.status(404).json({ message: "Tarea no encontrada" });

    const enrolled = await ensureStudentEnrolled(asg.course_id, studentId);
    if (!enrolled) return res.status(403).json({ message: "No estas inscrito en este curso" });

    const limit = await getAttemptsLimitForAssignment(assignmentId);
    if (limit !== null && limit !== undefined) {
      const [[cntRow]] = await pool.query(
        "SELECT COUNT(*) AS cnt FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?",
        [assignmentId, studentId]
      );

      if (Number(cntRow?.cnt || 0) >= Number(limit)) {
        return res.status(403).json({ message: `Limite de intentos alcanzado (${limit}).` });
      }
    }

    const [result] = await pool.query(
      `INSERT INTO assignment_submissions (assignment_id, student_id, content, file_url)
       VALUES (?,?,?,?)`,
      [assignmentId, studentId, content || null, file_url || null]
    );

    res.status(201).json({ message: "Entrega enviada", id: result.insertId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error enviando entrega" });
  }
};

// Student: ver su ultima entrega para una tarea (para persistencia al recargar la pagina)
export const getMySubmissionForAssignment = async (req, res) => {
  try {
    const assignmentId = Number(req.params.assignmentId);
    const studentId = req.user.id;

    const asg = await getAssignmentCourse(assignmentId);
    if (!asg) return res.status(404).json({ message: "Tarea no encontrada" });

    const enrolled = await ensureStudentEnrolled(asg.course_id, studentId);
    if (!enrolled) return res.status(403).json({ message: "No estas inscrito en este curso" });

    const [[row]] = await pool.query(
      `SELECT s.id, s.assignment_id, s.student_id, s.content, s.file_url, s.submitted_at,
              g.score, g.feedback, g.graded_at
       FROM assignment_submissions s
       LEFT JOIN assignment_grades g ON g.submission_id = s.id
       WHERE s.assignment_id = ? AND s.student_id = ?
       ORDER BY s.submitted_at DESC, s.id DESC
       LIMIT 1`,
      [assignmentId, studentId]
    );

    return res.json({ item: row || null });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error cargando entrega" });
  }
};

export const listSubmissionsForAssignment = async (req, res) => {
  try {
    const assignmentId = Number(req.params.assignmentId);
    const teacherId = req.user.id;

    const asg = await getAssignmentCourse(assignmentId);
    if (!asg) return res.status(404).json({ message: "Tarea no encontrada" });

    const owns = await ensureTeacherOwnsCourse(asg.course_id, teacherId);
    if (!owns) return res.status(403).json({ message: "No eres el maestro de este curso" });

    const [rows] = await pool.query(
      `SELECT s.*, u.first_name, u.last_name, u.email,
              g.score, g.feedback, g.graded_at
       FROM assignment_submissions s
       JOIN users u ON u.id = s.student_id
       LEFT JOIN assignment_grades g ON g.submission_id = s.id
       WHERE s.assignment_id = ?
       ORDER BY s.id DESC`,
      [assignmentId]
    );

    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error listando entregas" });
  }
};

export const gradeSubmission = async (req, res) => {
  try {
    const submissionId = Number(req.params.submissionId);
    const teacherId = req.user.id;
    const { score, feedback } = req.body;

    if (score === undefined || score === null) {
      return res.status(400).json({ message: "score es requerido" });
    }

    const sub = await getSubmissionCourse(submissionId);
    if (!sub) return res.status(404).json({ message: "Entrega no encontrada" });

    const owns = await ensureTeacherOwnsCourse(sub.course_id, teacherId);
    if (!owns) return res.status(403).json({ message: "No eres el maestro de este curso" });

    await pool.query(
      `INSERT INTO assignment_grades (submission_id, teacher_id, score, feedback)
       VALUES (?,?,?,?)
       ON DUPLICATE KEY UPDATE
         teacher_id=VALUES(teacher_id),
         score=VALUES(score),
         feedback=VALUES(feedback),
         graded_at=CURRENT_TIMESTAMP`,
      [submissionId, teacherId, score, feedback || null]
    );

    res.json({ message: "Calificacion guardada" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error calificando entrega" });
  }
};

export const listMySubmissionAttemptsForCourse = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const studentId = req.user.id;

    const enrolled = await ensureStudentEnrolled(courseId, studentId);
    if (!enrolled) return res.status(403).json({ message: "No estas inscrito en este curso" });

    const [rows] = await pool.query(
      `SELECT a.id AS assignment_id, COUNT(s.id) AS attempts_used
       FROM assignments a
       LEFT JOIN assignment_submissions s
         ON s.assignment_id = a.id AND s.student_id = ?
       WHERE a.course_id = ?
       GROUP BY a.id
       ORDER BY a.id DESC`,
      [studentId, courseId]
    );

    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error listando intentos" });
  }
};
export const listMyGradesForCourse = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const studentId = req.user.id;

    const enrolled = await ensureStudentEnrolled(courseId, studentId);
    if (!enrolled) return res.status(403).json({ message: "No estas inscrito en este curso" });

    const [rows] = await pool.query(
      `SELECT
         a.id AS assignment_id,
         a.title,
         a.points,
         a.due_at,
         s.id AS submission_id,
         s.submitted_at,
         g.score,
         g.feedback,
         g.graded_at
       FROM assignments a
       LEFT JOIN assignment_submissions s ON s.id = (
         SELECT s2.id
         FROM assignment_submissions s2
         WHERE s2.assignment_id = a.id AND s2.student_id = ?
         ORDER BY s2.submitted_at DESC, s2.id DESC
         LIMIT 1
       )
       LEFT JOIN assignment_grades g ON g.submission_id = s.id
       WHERE a.course_id = ?
       ORDER BY a.id DESC`,
      [studentId, courseId]
    );

    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error listando calificaciones" });
  }
};





export const getMyAttendanceForCourse = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const studentId = req.user?.id;

    if (!Number.isFinite(courseId)) {
      return res.status(400).json({ message: "courseId invalido" });
    }
    if (!Number.isFinite(Number(studentId))) {
      return res.status(401).json({ message: "No autorizado" });
    }

    const enrolled = await ensureStudentEnrolled(courseId, studentId);
    if (!enrolled) return res.status(403).json({ message: "No estas inscrito en este curso" });

    const [[tot]] = await pool.query(
      "SELECT COUNT(*) AS total FROM attendance_sessions WHERE course_id = ?",
      [courseId]
    );

    const totalSessions = Number(tot?.total ?? 0);

    const [rows] = await pool.query(
      "SELECT ar.status, COUNT(*) AS cnt " +
        "FROM attendance_records ar " +
        "JOIN attendance_sessions s ON s.id = ar.session_id " +
        "WHERE s.course_id = ? AND ar.student_id = ? " +
        "GROUP BY ar.status",
      [courseId, studentId]
    );

    let presentes = 0;
    let ausentes = 0;
    for (const r of rows || []) {
      const st = String(r.status || "").toLowerCase();
      const c = Number(r.cnt ?? 0);
      if (st === "presente") presentes += c;
      if (st === "ausente") ausentes += c;
    }

    // Nota de asistencia: inicia en 100% y descuenta solo ausencias.
    const scorePct = totalSessions > 0 ? Math.max(0, Math.round((1 - ausentes / totalSessions) * 1000) / 10) : 100;

    res.json({
      total_sessions: totalSessions,
      presentes,
      ausentes,
      score_pct: scorePct,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error cargando asistencia" });
  }
};
// Quizzes (evaluaciones automaticas)
const normalizeText = (v) => {
  const str = String(v ?? "");
  const lowered = str.toLowerCase().trim();
  const noMarks = lowered.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const noPunct = noMarks.replace(/[^a-z0-9\s]/g, " " );
  return noPunct.replace(/\s+/g, " " ).trim();
};

const levenshtein = (a, b) => {
  const s1 = String(a ?? "");
  const s2 = String(b ?? "");
  const n = s1.length;
  const m = s2.length;
  if (n === 0) return m;
  if (m === 0) return n;
  const dp = new Array(m + 1);
  for (let j = 0; j <= m; j++) dp[j] = j;
  for (let i = 1; i <= n; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= m; j++) {
      const tmp = dp[j];
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[m];
};

const similarityRatio = (a, b) => {
  const s1 = normalizeText(a);
  const s2 = normalizeText(b);
  if (!s1 && !s2) return 1;
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  const maxLen = Math.max(s1.length, s2.length);
  if (maxLen === 0) return 1;
  const dist = levenshtein(s1, s2);
  return Math.max(0, Math.min(1, 1 - dist / maxLen));
};

async function getQuizCourse(quizId) {
  const [[row]] = await pool.query("SELECT q.id, q.course_id FROM quizzes q WHERE q.id = ? LIMIT 1", [quizId]);
  return row || null;
}

export const listQuizzes = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const user = req.user;

    if (user && isStudentRole(user.role)) {
      const sql = "SELECT q.*, COUNT(s.id) AS my_attempts, MAX(s.score) AS my_best_score, MAX(s.max_score) AS my_max_score \nFROM quizzes q \nLEFT JOIN quiz_submissions s ON s.quiz_id = q.id AND s.student_id = ? AND s.submitted_at IS NOT NULL \nWHERE q.course_id = ? \nGROUP BY q.id \nORDER BY q.id DESC";
      const [rows] = await pool.query(sql, [user.id, courseId]);
      return res.json(rows);
    }

    const [rows] = await pool.query("SELECT q.* FROM quizzes q WHERE q.course_id = ? ORDER BY q.id DESC", [courseId]);
    res.json(rows);
  } catch (e) {
    console.error(e);
    if (e && e.code === "ER_NO_SUCH_TABLE") return res.json([]);
    res.status(500).json({ message: "Error listando quizzes" });
  }
};

export const createQuiz = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const courseId = Number(req.params.courseId);
    const teacherId = req.user.id;
    const { title, description, due_at, points, attempts_limit, duration_minutes, questions } = req.body || {};

    if (!title || !Array.isArray(questions) || questions.length < 1) {
      return res.status(400).json({ message: "title y questions son requeridos" });
    }

    const attemptsLimit = normalizeAttemptsLimit(attempts_limit, { allowUndefined: true });

    const durationMinutes = normalizeDurationMinutes(duration_minutes, { allowUndefined: true });
    const durationValue = durationMinutes === undefined ? null : durationMinutes;

    await conn.beginTransaction();
    const [qz] = await conn.query("INSERT INTO quizzes (course_id, teacher_id, title, description, due_at, points, attempts_limit, duration_minutes) VALUES (?,?,?,?,?,?,?,?)", [courseId, teacherId, String(title), description ?? null, due_at ?? null, points ?? null, attemptsLimit ?? null, durationValue]);
    const quizId = qz.insertId;

    for (const q of questions) {
      const qtype = String(q?.qtype || "");
      const prompt = String(q?.prompt || "").trim();
      if (!prompt || !["short_answer", "true_false", "multiple_choice"].includes(qtype)) {
        throw new Error("Pregunta invalida");
      }

      const qPoints = q?.points ?? null;
      const correctText = qtype === "short_answer" ? (q?.correct_text ?? null) : null;
      const correctBool = qtype === "true_false" ? (q?.correct_bool ? 1 : 0) : null;

      const [qr] = await conn.query("INSERT INTO quiz_questions (quiz_id, qtype, prompt, points, correct_text, correct_bool) VALUES (?,?,?,?,?,?)", [quizId, qtype, prompt, qPoints, correctText, correctBool]);
      const questionId = qr.insertId;

      if (qtype === "multiple_choice") {
        const opts = Array.isArray(q?.options) ? q.options : [];
        if (opts.length < 2) throw new Error("Opcion multiple requiere al menos 2 opciones");
        let anyCorrect = false;
        for (const opt of opts) {
          const text = String(opt?.text || opt?.opt_text || "").trim();
          if (!text) continue;
          const isCorrect = opt?.is_correct ? 1 : 0;
          if (isCorrect) anyCorrect = true;
          await conn.query("INSERT INTO quiz_options (question_id, opt_text, is_correct) VALUES (?,?,?)", [questionId, text, isCorrect]);
        }
        if (!anyCorrect) throw new Error("Debes marcar una opcion correcta");
      }
    }

    await notifyCourseStudents({ courseId, actorId: teacherId, type: "assignment", title: "Quiz: " + String(title), linkUrl: "/course/" + courseId + "?tab=tareas", meta: { quiz_id: quizId } });

    await conn.commit();
    res.status(201).json({ message: "Quiz creado", id: quizId });
  } catch (e) {
    try { await conn.rollback(); } catch {}
    console.error(e);
    if (e && e.code === "ER_NO_SUCH_TABLE") return res.status(500).json({ message: "Tablas de quiz no existen. Ejecuta schema_lms_extensions.sql" });
    res.status(500).json({ message: e?.message || "Error creando quiz" });
  } finally {
    conn.release();
  }
};

export const getQuizDetail = async (req, res) => {
  try {
    const quizId = Number(req.params.quizId);
    const user = req.user;
    const [[quiz]] = await pool.query("SELECT * FROM quizzes WHERE id = ? LIMIT 1", [quizId]);
    if (!quiz) return res.status(404).json({ message: "Quiz no encontrado" });
    if (!(await userCanAccessCourse(user, quiz.course_id))) return res.status(403).json({ message: "No tienes permisos para acceder a este recurso" });
    const [questions] = await pool.query("SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY id ASC", [quizId]);
    const qIds = (questions || []).map((q) => q.id);
    let options = [];
    if (qIds.length) {
      const sql = "SELECT * FROM quiz_options WHERE question_id IN (" + qIds.map(() => "?").join(",") + " ) ORDER BY id ASC";
      const [opts] = await pool.query(sql, qIds);
      options = opts;
    }
    const isTeacher = user && isTeacherRole(user.role);
    const isStaff = user && isStaffRole(user.role);
    const canSeeAnswers = Boolean(isTeacher || isStaff);
    const safeQuestions = (questions || []).map((q) => {
      const base = { id: q.id, quiz_id: q.quiz_id, qtype: q.qtype, prompt: q.prompt, points: q.points };
      return canSeeAnswers ? { ...base, correct_text: q.correct_text, correct_bool: q.correct_bool } : base;
    });
    const safeOptions = (options || []).map((o) => {
      const base = { id: o.id, question_id: o.question_id, opt_text: o.opt_text };
      return canSeeAnswers ? { ...base, is_correct: o.is_correct } : base;
    });
    res.json({ quiz, questions: safeQuestions, options: safeOptions });
  } catch (e) {
    console.error(e);
    if (e && e.code === "ER_NO_SUCH_TABLE") return res.status(404).json({ message: "Modulo quiz no instalado" });
    res.status(500).json({ message: "Error cargando quiz" });
  }
};
export const startQuizAttempt = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const quizId = Number(req.params.quizId);
    const studentId = req.user.id;

    const [[quiz]] = await conn.query('SELECT * FROM quizzes WHERE id = ? LIMIT 1', [quizId]);
    if (!quiz) return res.status(404).json({ message: 'Quiz no encontrado' });

    const enrolled = await ensureStudentEnrolled(quiz.course_id, studentId);
    if (!enrolled) return res.status(403).json({ message: 'No tienes permisos para acceder a este recurso' });

    const attemptsLimit = quiz.attempts_limit === null || quiz.attempts_limit === undefined ? null : Number(quiz.attempts_limit);
    const [[cnt]] = await conn.query(
      'SELECT COUNT(*) AS cnt FROM quiz_submissions WHERE quiz_id = ? AND student_id = ? AND submitted_at IS NOT NULL',
      [quizId, studentId]
    );
    const used = Number(cnt?.cnt || 0);
    if (attemptsLimit !== null && used >= attemptsLimit) return res.status(409).json({ message: 'Limite de intentos alcanzado' });

    const durationMinutes = quiz.duration_minutes === null || quiz.duration_minutes === undefined ? null : Number(quiz.duration_minutes);
    const attemptsLeft = attemptsLimit === null ? null : Math.max(0, attemptsLimit - used);
    const serverNow = new Date();

    if (!durationMinutes) {
      return res.json({
        durationMinutes: null,
        attemptId: null,
        startedAt: null,
        endsAt: null,
        remainingSeconds: null,
        serverNow: serverNow.toISOString(),
        attemptsUsed: used,
        attemptsLeft,
      });
    }

    const [[active]] = await conn.query(
      'SELECT id, started_at FROM quiz_submissions WHERE quiz_id = ? AND student_id = ? AND submitted_at IS NULL ORDER BY id DESC LIMIT 1',
      [quizId, studentId]
    );

    let attemptId = null;
    let startedAt = null;

    if (active) {
      attemptId = Number(active.id);
      startedAt = active.started_at;

      if (!startedAt) {
        await conn.query('UPDATE quiz_submissions SET started_at = NOW() WHERE id = ? LIMIT 1', [attemptId]);
        const [[r]] = await conn.query('SELECT started_at FROM quiz_submissions WHERE id = ? LIMIT 1', [attemptId]);
        startedAt = r?.started_at || null;
      }
    } else {
      const [ins] = await conn.query(
        'INSERT INTO quiz_submissions (quiz_id, student_id, started_at, submitted_at, score, max_score) VALUES (?,?,NOW(),NULL,0,0)',
        [quizId, studentId]
      );
      attemptId = Number(ins.insertId);
      const [[r]] = await conn.query('SELECT started_at FROM quiz_submissions WHERE id = ? LIMIT 1', [attemptId]);
      startedAt = r?.started_at || null;
    }

    const start = startedAt ? new Date(startedAt) : serverNow;
    const ends = new Date(start.getTime() + durationMinutes * 60_000);
    const remainingSeconds = Math.max(0, Math.floor((ends.getTime() - serverNow.getTime()) / 1000));

    res.json({
      durationMinutes,
      attemptId,
      startedAt: start.toISOString(),
      endsAt: ends.toISOString(),
      remainingSeconds,
      serverNow: serverNow.toISOString(),
      attemptsUsed: used,
      attemptsLeft,
    });
  } catch (e) {
    console.error(e);
    if (e && e.code === 'ER_NO_SUCH_TABLE') return res.status(500).json({ message: 'Tablas de quiz no existen. Ejecuta schema_lms_extensions.sql' });
    res.status(500).json({ message: 'Error iniciando quiz' });
  } finally {
    conn.release();
  }
};

export const submitQuiz = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const quizId = Number(req.params.quizId);
    const studentId = req.user.id;
    const { answers } = req.body || {};

    const [[quiz]] = await conn.query('SELECT * FROM quizzes WHERE id = ? LIMIT 1', [quizId]);
    if (!quiz) return res.status(404).json({ message: 'Quiz no encontrado' });

    const enrolled = await ensureStudentEnrolled(quiz.course_id, studentId);
    if (!enrolled) return res.status(403).json({ message: 'No tienes permisos para acceder a este recurso' });

    const attemptsLimit = quiz.attempts_limit === null || quiz.attempts_limit === undefined ? null : Number(quiz.attempts_limit);
    const [[cnt]] = await conn.query(
      'SELECT COUNT(*) AS cnt FROM quiz_submissions WHERE quiz_id = ? AND student_id = ? AND submitted_at IS NOT NULL',
      [quizId, studentId]
    );
    const used = Number(cnt?.cnt || 0);
    if (attemptsLimit !== null && used >= attemptsLimit) return res.status(409).json({ message: 'Limite de intentos alcanzado' });

    const durationMinutes = quiz.duration_minutes === null || quiz.duration_minutes === undefined ? null : Number(quiz.duration_minutes);

    const [questions] = await conn.query('SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY id ASC', [quizId]);
    const qIds = (questions || []).map((q) => q.id);

    let options = [];
    if (qIds.length) {
      const sql = 'SELECT * FROM quiz_options WHERE question_id IN (' + qIds.map(() => '?').join(',') + ' ) ORDER BY id ASC';
      const [opts] = await conn.query(sql, qIds);
      options = opts || [];
    }

    const optsByQ = new Map();
    for (const o of options) {
      const k = String(o.question_id);
      if (!optsByQ.has(k)) optsByQ.set(k, []);
      optsByQ.get(k).push(o);
    }

    const ansArr = Array.isArray(answers) ? answers : [];
    const byQ = new Map();
    for (const a of ansArr) {
      if (!a || a.question_id === undefined) continue;
      byQ.set(String(a.question_id), a);
    }

    let maxScore = 0;
    for (const q of questions || []) {
      const qPoints = q.points !== null && q.points !== undefined ? Number(q.points) : 1;
      maxScore += qPoints;
    }

    let submissionId = null;
    if (durationMinutes) {
      const [[active]] = await conn.query(
        'SELECT id FROM quiz_submissions WHERE quiz_id = ? AND student_id = ? AND submitted_at IS NULL ORDER BY id DESC LIMIT 1',
        [quizId, studentId]
      );

      if (active) {
        submissionId = Number(active.id);
      } else {
        const [ins] = await conn.query(
          'INSERT INTO quiz_submissions (quiz_id, student_id, started_at, submitted_at, score, max_score) VALUES (?,?,NOW(),NULL,0,0)',
          [quizId, studentId]
        );
        submissionId = Number(ins.insertId);
      }

      const [[row]] = await conn.query('SELECT started_at FROM quiz_submissions WHERE id = ? LIMIT 1', [submissionId]);
      const startedAt = row?.started_at ? new Date(row.started_at) : new Date();
      const now = new Date();
      const endsAt = new Date(startedAt.getTime() + durationMinutes * 60_000);
      const remainingSeconds = Math.floor((endsAt.getTime() - now.getTime()) / 1000);

      if (remainingSeconds <= 0) {
        await conn.query('UPDATE quiz_submissions SET submitted_at = NOW(), score = 0, max_score = ? WHERE id = ? LIMIT 1', [maxScore, submissionId]);
        const attemptsUsed = used + 1;
        const attemptsLeft = attemptsLimit === null ? null : Math.max(0, attemptsLimit - attemptsUsed);
        return res.status(409).json({ message: 'Tiempo finalizado. El quiz se ha bloqueado.', attemptsUsed, attemptsLeft, score: 0, maxScore });
      }
    }

    let total = 0;
    const scored = [];
    for (const q of questions || []) {
      const qPoints = q.points !== null && q.points !== undefined ? Number(q.points) : 1;
      const a = byQ.get(String(q.id)) || {};
      let isCorrect = 0;
      let earned = 0;
      let answerText = null;
      let selectedOptionId = null;
      let answerBool = null;

      if (q.qtype === 'true_false') {
        const ab = a.answer_bool === true || a.answer_bool === 1 || a.answer_bool === '1' || a.answer_bool === 'true';
        answerBool = ab ? 1 : 0;
        const cb = q.correct_bool ? 1 : 0;
        isCorrect = answerBool === cb ? 1 : 0;
      } else if (q.qtype === 'multiple_choice') {
        const sel = Number(a.selected_option_id);
        selectedOptionId = Number.isFinite(sel) ? sel : null;
        const opts = optsByQ.get(String(q.id)) || [];
        const correctOpt = (opts || []).find((o) => Number(o.is_correct) === 1);
        if (correctOpt && selectedOptionId && Number(correctOpt.id) === Number(selectedOptionId)) isCorrect = 1;
      } else {
        answerText = String(a.answer_text ?? '').slice(0, 800);
        const ratio = similarityRatio(answerText, q.correct_text || '');
        isCorrect = ratio >= 0.85 ? 1 : 0;
      }

      if (isCorrect) earned = qPoints;
      total += earned;
      scored.push({ question_id: q.id, answer_text: answerText, selected_option_id: selectedOptionId, answer_bool: answerBool, is_correct: isCorrect, score: earned });
    }

    await conn.beginTransaction();

    if (durationMinutes) {
      await conn.query('UPDATE quiz_submissions SET submitted_at = NOW(), score = ?, max_score = ? WHERE id = ? LIMIT 1', [total, maxScore, submissionId]);
    } else {
      const [sub] = await conn.query('INSERT INTO quiz_submissions (quiz_id, student_id, submitted_at, score, max_score) VALUES (?,?,NOW(),?,?)', [quizId, studentId, total, maxScore]);
      submissionId = Number(sub.insertId);
    }

    for (const row of scored) {
      await conn.query(
        'INSERT INTO quiz_answers (submission_id, question_id, answer_text, selected_option_id, answer_bool, is_correct, score) VALUES (?,?,?,?,?,?,?)',
        [submissionId, row.question_id, row.answer_text ?? null, row.selected_option_id ?? null, row.answer_bool ?? null, row.is_correct, row.score]
      );
    }

    await conn.commit();

    const attemptsUsed = used + 1;
    const attemptsLeft = attemptsLimit === null ? null : Math.max(0, attemptsLimit - attemptsUsed);
    res.status(201).json({ message: 'Quiz enviado', submissionId, score: total, maxScore, attemptsUsed, attemptsLeft });
  } catch (e) {
    try { await conn.rollback(); } catch {}
    console.error(e);
    if (e && e.code === 'ER_NO_SUCH_TABLE') return res.status(500).json({ message: 'Tablas de quiz no existen. Ejecuta schema_lms_extensions.sql' });
    res.status(500).json({ message: 'Error enviando quiz' });
  } finally {
    conn.release();
  }
};

export const listQuizSubmissions = async (req, res) => {
  try {
    const quizId = Number(req.params.quizId);
    const user = req.user;
    const [[quiz]] = await pool.query("SELECT * FROM quizzes WHERE id = ? LIMIT 1", [quizId]);
    if (!quiz) return res.status(404).json({ message: "Quiz no encontrado" });
    const can = await userCanAccessCourse(user, quiz.course_id);
    if (!can || !isTeacherRole(user.role)) return res.status(403).json({ message: "No tienes permisos para acceder a este recurso" });
    const sql = "SELECT cs.student_id, u.first_name, u.last_name, u.email, s.submitted_at, s.score, s.max_score \nFROM course_students cs \nJOIN users u ON u.id = cs.student_id \nLEFT JOIN ( \n  SELECT s1.* FROM quiz_submissions s1 \n  JOIN (SELECT student_id, MAX(id) AS max_id FROM quiz_submissions WHERE quiz_id = ? AND submitted_at IS NOT NULL GROUP BY student_id) last \n    ON last.student_id = s1.student_id AND last.max_id = s1.id \n  WHERE s1.quiz_id = ? AND s1.submitted_at IS NOT NULL \n) s ON s.student_id = cs.student_id \nWHERE cs.course_id = ? AND cs.status = 'activo' \nORDER BY u.first_name ASC, u.last_name ASC";
    const [rows] = await pool.query(sql, [quizId, quizId, quiz.course_id]);
    res.json({ quiz, students: rows });
  } catch (e) {
    console.error(e);
    if (e && e.code === "ER_NO_SUCH_TABLE") return res.json({ quiz: null, students: [] });
    res.status(500).json({ message: "Error listando envios de quiz" });
  }
};


// Discussions
export const listDiscussionTopics = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const [rows] = await pool.query(
      `SELECT t.*, u.first_name, u.last_name
       FROM discussion_topics t
       JOIN users u ON u.id = t.created_by
       WHERE t.course_id = ?
       ORDER BY t.id DESC`,
      [courseId]
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error listando foros" });
  }
};

export const createDiscussionTopic = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const userId = req.user.id;
    const { title, body } = req.body;

    if (!title) {
      return res.status(400).json({ message: "title es requerido" });
    }

    const [result] = await pool.query(
      `INSERT INTO discussion_topics (course_id, created_by, title, body)
       VALUES (?,?,?,?)`,
      [courseId, userId, title, body || null]
    );

    res.status(201).json({ message: "Tema creado", id: result.insertId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error creando tema" });
  }
};

export const listDiscussionPosts = async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);

    const [[topic]] = await pool.query(
      "SELECT id, course_id FROM discussion_topics WHERE id = ? LIMIT 1",
      [topicId]
    );

    if (!topic) return res.status(404).json({ message: "Tema no encontrado" });

    const ok = await userCanAccessCourse(req.user, topic.course_id);
    if (!ok) return res.status(403).json({ message: "No tienes permisos para acceder a este recurso" });

    const [rows] = await pool.query(
      `SELECT p.*, u.first_name, u.last_name, u.email
       FROM discussion_posts p
       JOIN users u ON u.id = p.user_id
       WHERE p.topic_id = ?
       ORDER BY p.id ASC`,
      [topicId]
    );

    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error listando respuestas" });
  }
};

export const createDiscussionPost = async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);
    const userId = req.user.id;
    const { body } = req.body;

    if (!body) {
      return res.status(400).json({ message: "body es requerido" });
    }

    const [[topic]] = await pool.query(
      "SELECT id, course_id FROM discussion_topics WHERE id = ? LIMIT 1",
      [topicId]
    );

    if (!topic) return res.status(404).json({ message: "Tema no encontrado" });

    const ok = await userCanAccessCourse(req.user, topic.course_id);
    if (!ok) return res.status(403).json({ message: "No tienes permisos para acceder a este recurso" });

    const [result] = await pool.query(
      `INSERT INTO discussion_posts (topic_id, user_id, body)
       VALUES (?,?,?)`,
      [topicId, userId, body]
    );

    res.status(201).json({ message: "Respuesta creada", id: result.insertId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error creando respuesta" });
  }
};




// Attendance (asistencia)
const normalizeDateOnly = (v) => {
  if (!v) return null;
  const str = String(v).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  return str;
};

export const getAttendanceForCourse = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    if (!Number.isFinite(courseId)) {
      return res.status(400).json({ message: "courseId invalido" });
    }

    const takenDate =
      normalizeDateOnly(req.query.date) || normalizeDateOnly(new Date().toISOString());

    const [students] = await pool.query(
      "SELECT u.id AS student_id, u.first_name, u.last_name, u.email " +
        "FROM course_students cs " +
        "JOIN users u ON u.id = cs.student_id " +
        "WHERE cs.course_id = ? AND cs.status = 'activo' " +
        "ORDER BY u.last_name ASC, u.first_name ASC",
      [courseId]
    );

    const [[session]] = await pool.query(
      "SELECT id, taken_date FROM attendance_sessions WHERE course_id = ? AND taken_date = ? LIMIT 1",
      [courseId, takenDate]
    );

    let recordsByStudent = {};
    if (session) {
      const [rows] = await pool.query(
        "SELECT student_id, status FROM attendance_records WHERE session_id = ?",
        [session.id]
      );
      recordsByStudent = Object.fromEntries(
        (rows || []).map((r) => [String(r.student_id), r.status])
      );
    }

    const out = (students || []).map((st) => ({
      ...st,
      status: recordsByStudent[String(st.student_id)] || null,
    }));

    res.json({
      date: takenDate,
      session_id: session ? session.id : null,
      students: out,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error cargando asistencia" });
  }
};

export const saveAttendanceForCourse = async (req, res) => {
  const courseId = Number(req.params.courseId);
  if (!Number.isFinite(courseId)) {
    return res.status(400).json({ message: "courseId invalido" });
  }

  const teacherId = req.user?.id;
  const takenDate =
    normalizeDateOnly(req.body?.date) || normalizeDateOnly(new Date().toISOString());
  const records = Array.isArray(req.body?.records) ? req.body.records : [];

  const allowed = new Set(["presente", "ausente"]);
  const clean = records
    .map((r) => ({
      student_id: Number(r?.student_id),
      status: String(r?.status || "").toLowerCase(),
    }))
    .filter((r) => Number.isFinite(r.student_id) && allowed.has(r.status));

  try {
    const [ins] = await pool.query(
      "INSERT INTO attendance_sessions (course_id, taken_date, taken_by) VALUES (?,?,?) " +
        "ON DUPLICATE KEY UPDATE taken_by=VALUES(taken_by)",
      [courseId, takenDate, teacherId]
    );

    let sessionId = ins?.insertId;
    if (!sessionId) {
      const [[row]] = await pool.query(
        "SELECT id FROM attendance_sessions WHERE course_id = ? AND taken_date = ? LIMIT 1",
        [courseId, takenDate]
      );
      sessionId = row?.id;
    }

    if (!sessionId) {
      return res.status(500).json({ message: "No se pudo crear la sesion" });
    }

    // Replace records for this date (allows re-taking attendance and clearing).
    await pool.query("DELETE FROM attendance_records WHERE session_id = ?", [sessionId]);

    if (clean.length > 0) {
      const values = clean.map((r) => [sessionId, r.student_id, r.status]);
      const placeholders = values.map(() => "(?,?,?)").join(",");
      const flat = values.flat();
      await pool.query(
        "INSERT INTO attendance_records (session_id, student_id, status) VALUES " +
          placeholders +
          " ON DUPLICATE KEY UPDATE status=VALUES(status), updated_at=CURRENT_TIMESTAMP",
        flat
      );
    }

    res.json({ message: "Asistencia guardada", session_id: sessionId, date: takenDate });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error guardando asistencia" });
  }
};




// Attendance export (CSV para Excel)
export const exportAttendanceForCourse = async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    if (!Number.isFinite(courseId)) {
      return res.status(400).json({ message: "courseId invalido" });
    }

    const normalizeDateOnly = (v) => {
      if (!v) return null;
      const str = String(v).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
      return str;
    };

    const takenDate =
      normalizeDateOnly(req.query.date) || normalizeDateOnly(new Date().toISOString());

    const [students] = await pool.query(
      "SELECT u.id AS student_id, u.first_name, u.last_name, u.email " +
        "FROM course_students cs " +
        "JOIN users u ON u.id = cs.student_id " +
        "WHERE cs.course_id = ? AND cs.status = 'activo' " +
        "ORDER BY u.last_name ASC, u.first_name ASC",
      [courseId]
    );

    const [[session]] = await pool.query(
      "SELECT id FROM attendance_sessions WHERE course_id = ? AND taken_date = ? LIMIT 1",
      [courseId, takenDate]
    );

    let recordsByStudent = {};
    if (session) {
      const [rows] = await pool.query(
        "SELECT student_id, status FROM attendance_records WHERE session_id = ?",
        [session.id]
      );
      recordsByStudent = Object.fromEntries(
        (rows || []).map((r) => [String(r.student_id), r.status])
      );
    }

    const esc = (v) => {
      const str = String(v ?? "");
      const safe = str.replace(/"/g, '""');
      return "\"" + safe + "\"";
    };

    const header = ["course_id", "fecha", "student_id", "nombre", "email", "estado"];
    const lines = [header.map(esc).join(",")];

    for (const st of students || []) {
      const nombre = (String(st.first_name || "") + " " + String(st.last_name || "")).trim();
      const status = recordsByStudent[String(st.student_id)] || "";
      lines.push(
        [courseId, takenDate, st.student_id, nombre, st.email || "", status]
          .map(esc)
          .join(",")
      );
    }

    const csv = "\ufeff" + lines.join("\n") + "\n";
    const fileName = "asistencia_curso_" + courseId + "_" + takenDate + ".csv";

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=\"" + fileName + "\"");
    res.status(200).send(csv);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error exportando asistencia" });
  }
};


// Notifications (avisos)
async function notifyCourseStudents({ courseId, actorId, type, title, linkUrl, meta }) {
  try {
    const [[actor]] = await pool.query(
      "SELECT first_name, last_name FROM users WHERE id = ? LIMIT 1",
      [actorId]
    );
    const actorName = `${actor?.first_name || ""} ${actor?.last_name || ""}`.trim() || "El profesor";

    const kind = String(type || "");
    const action =
      kind === "assignment" ? "subio una nueva tarea" :
      kind === "material" ? "subio un nuevo material" :
      kind === "announcement" ? "publico un nuevo anuncio" :
      kind === "discussion" ? "publico una nueva publicacion" :
      "publico una actualizacion";

    const message = `${actorName} ${action}: ${String(title || "").trim()}`.trim();
    const metaJson = meta ? JSON.stringify(meta) : null;

    // Insert one row per active student in course.
    await pool.query(
      "INSERT INTO notifications (user_id, course_id, actor_id, type, title, message, link_url, meta) " +
        "SELECT cs.student_id, ?, ?, ?, ?, ?, ?, ? " +
        "FROM course_students cs " +
        "WHERE cs.course_id = ? AND cs.status = 'activo' AND cs.student_id <> ?",
      [courseId, actorId, kind, String(title || ""), message, linkUrl || null, metaJson, courseId, actorId]
    );
  } catch (e) {
    // If table not created yet, ignore.
    if (e && e.code === "ER_NO_SUCH_TABLE") return;
    console.error(e);
  }
}

export const listNotifications = async (req, res) => {
  try {
    // No cache: el frontend hace polling, y no queremos 304/ETag ni caches intermedios.
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");

    const userId = req.user.id;
    const limitRaw = Number(req.query.limit || 20);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(50, limitRaw)) : 20;

    const sinceRaw = Number(req.query.sinceId ?? req.query.since ?? 0);
    const sinceId = Number.isFinite(sinceRaw) ? Math.max(0, Math.trunc(sinceRaw)) : 0;
    const unreadOnly = String(req.query.unread || "").toLowerCase() === "1" || String(req.query.unread || "").toLowerCase() === "true";

    const whereUnread = unreadOnly ? " AND n.read_at IS NULL" : "";
    const whereSince = sinceId > 0 ? " AND n.id > ?" : "";

    const params = [userId, userId];
    if (sinceId > 0) params.push(sinceId);
    params.push(limit);

    const [rows] = await pool.query(
      "SELECT n.*, c.name AS course_name, u.first_name AS actor_first_name, u.last_name AS actor_last_name, " +
        "(SELECT COUNT(*) FROM notifications n2 WHERE n2.user_id = ? AND n2.read_at IS NULL) AS unread_count " +
        "FROM notifications n " +
        "LEFT JOIN courses c ON c.id = n.course_id " +
        "LEFT JOIN users u ON u.id = n.actor_id " +
        "WHERE n.user_id = ?" +
        whereUnread +
        whereSince +
        " ORDER BY n.id DESC LIMIT ?",
      params
    );

    const items = Array.isArray(rows) ? rows : [];
    let unread = 0;

    if (items.length > 0) {
      unread = Number((items[0] && items[0].unread_count) || 0);
      for (const it of items) {
        if (Object.prototype.hasOwnProperty.call(it, "unread_count")) delete it.unread_count;
      }
    } else {
      const [[cnt]] = await pool.query("SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND read_at IS NULL", [userId]);
      unread = Number(cnt?.cnt || 0);
    }

    res.json({ unread, items });
  } catch (e) {
    if (e && e.code === "ER_NO_SUCH_TABLE") {
      return res.json({ unread: 0, items: [] });
    }
    console.error(e);
    res.status(500).json({ message: "Error cargando notificaciones" });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const userId = req.user.id;
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ message: "id invalido" });

    await pool.query(
      "UPDATE notifications SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP) WHERE id = ? AND user_id = ?",
      [id, userId]
    );

    res.json({ message: "OK" });
  } catch (e) {
    if (e && e.code === "ER_NO_SUCH_TABLE") {
      return res.json({ message: "OK" });
    }
    console.error(e);
    res.status(500).json({ message: "Error marcando notificacion" });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    const userId = req.user.id;
    await pool.query(
      "UPDATE notifications SET read_at = CURRENT_TIMESTAMP WHERE user_id = ? AND read_at IS NULL",
      [userId]
    );
    res.json({ message: "OK" });
  } catch (e) {
    if (e && e.code === "ER_NO_SUCH_TABLE") {
      return res.json({ message: "OK" });
    }
    console.error(e);
    res.status(500).json({ message: "Error marcando notificaciones" });
  }
};
