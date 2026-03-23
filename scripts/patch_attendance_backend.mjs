import fs from "fs";

function read(path) {
  return fs.readFileSync(path, "utf8");
}

function write(path, data) {
  fs.writeFileSync(path, data, "utf8");
}

function appendIfMissing(path, marker, snippet) {
  const src = read(path);
  if (src.includes(marker)) return false;
  write(path, src + "\n" + snippet + "\n");
  return true;
}

function injectAfter(path, re, insert) {
  const src = read(path);
  if (src.includes(insert.trim())) return false;
  const m = src.match(re);
  if (!m) throw new Error(`Pattern not found: ${re} in ${path}`);
  write(path, src.replace(re, (x) => x + insert));
  return true;
}

const controllerSnippet = `

// Attendance (asistencia)
const normalizeDateOnly = (v) => {
  if (!v) return null;
  const str = String(v).slice(0, 10);
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(str)) return null;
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
`;

const routesImportInsert = `
  getAttendanceForCourse,
  saveAttendanceForCourse,
`;

const routesSnippet = `

// Attendance (teacher)
router.get(
  "/courses/:courseId/attendance",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  getAttendanceForCourse
);
router.post(
  "/courses/:courseId/attendance",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  saveAttendanceForCourse
);
`;

const ctrlPath = "src/controllers/lms.controller.js";
const routesPath = "src/routes/lms.routes.js";

appendIfMissing(ctrlPath, "export const getAttendanceForCourse", controllerSnippet);

injectAfter(
  routesPath,
  /createDiscussionPost,\s*\n\} from \"\.\.\/controllers\/lms\.controller\.js\";/m,
  routesImportInsert
);

injectAfter(
  routesPath,
  /router\.post\(\s*\"\/discussions\/\:topicId\/posts\"[\s\S]*?\);\s*\n/m,
  routesSnippet
);

console.log("[patch] attendance backend done");
