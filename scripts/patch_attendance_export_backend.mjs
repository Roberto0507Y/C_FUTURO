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

function injectIntoControllerImport(path, name) {
  const src = read(path);
  const lines = src.split(/\r?\n/);
  const fromIdx = lines.findIndex((l) => l.includes('from "../controllers/lms.controller.js"'));
  if (fromIdx === -1) throw new Error("[patch] controller import not found");

  let has = false;
  for (let i = 0; i <= fromIdx; i++) {
    if (lines[i].includes(name)) {
      has = true;
      break;
    }
  }
  if (has) return false;

  lines.splice(fromIdx, 0, `  ${name},`);
  write(path, lines.join("\n"));
  return true;
}

function injectAfter(path, marker, snippet) {
  const src = read(path);
  if (src.includes(snippet.trim())) return false;
  const idx = src.indexOf(marker);
  if (idx === -1) throw new Error("[patch] marker not found");
  const insertPos = idx + marker.length;
  write(path, src.slice(0, insertPos) + snippet + src.slice(insertPos));
  return true;
}

const ctrlPath = "src/controllers/lms.controller.js";
const routesPath = "src/routes/lms.routes.js";

const controllerSnippet = `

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
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(str)) return null;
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
      const safe = str.replace(/\"/g, '""');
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

    const csv = "\\ufeff" + lines.join("\\n") + "\\n";
    const fileName = "asistencia_curso_" + courseId + "_" + takenDate + ".csv";

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=\\\"" + fileName + "\\\"");
    res.status(200).send(csv);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error exportando asistencia" });
  }
};
`;

appendIfMissing(ctrlPath, "export const exportAttendanceForCourse", controllerSnippet);

injectIntoControllerImport(routesPath, "exportAttendanceForCourse");

// Register route after attendance POST block marker.
injectAfter(
  routesPath,
  "saveAttendanceForCourse\n);",
  "\nrouter.get(\n  \"/courses/:courseId/attendance/export\",\n  verifyToken,\n  authorizeRoles(\"maestro\", \"teacher\"),\n  requireTeacherOwnsCourse,\n  exportAttendanceForCourse\n);\n"
);

console.log("[patch] attendance export backend done");
