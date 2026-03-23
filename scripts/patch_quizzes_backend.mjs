import fs from "fs";

const file = "src/controllers/lms.controller.js";
let s = fs.readFileSync(file, "utf8");

const marker = "// Discussions";
if (!s.includes(marker)) {
  console.error("marker not found");
  process.exit(1);
}
if (s.includes("export const listQuizzes")) {
  console.log("quiz controllers already present");
  process.exit(0);
}

const insert = "\n\n" +
"// Quizzes (evaluaciones automaticas)\n" +
"const normalizeText = (v) => {\n" +
"  const str = String(v ?? \"\");\n" +
"  const lowered = str.toLowerCase().trim();\n" +
"  const noMarks = lowered.normalize(\"NFD\").replace(/[\\u0300-\\u036f]/g, \"\");\n" +
"  const noPunct = noMarks.replace(/[^a-z0-9\\s]/g, \" \" );\n" +
"  return noPunct.replace(/\\s+/g, \" \" ).trim();\n" +
"};\n\n" +
"const levenshtein = (a, b) => {\n" +
"  const s1 = String(a ?? \"\");\n" +
"  const s2 = String(b ?? \"\");\n" +
"  const n = s1.length;\n" +
"  const m = s2.length;\n" +
"  if (n === 0) return m;\n" +
"  if (m === 0) return n;\n" +
"  const dp = new Array(m + 1);\n" +
"  for (let j = 0; j <= m; j++) dp[j] = j;\n" +
"  for (let i = 1; i <= n; i++) {\n" +
"    let prev = dp[0];\n" +
"    dp[0] = i;\n" +
"    for (let j = 1; j <= m; j++) {\n" +
"      const tmp = dp[j];\n" +
"      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;\n" +
"      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);\n" +
"      prev = tmp;\n" +
"    }\n" +
"  }\n" +
"  return dp[m];\n" +
"};\n\n" +
"const similarityRatio = (a, b) => {\n" +
"  const s1 = normalizeText(a);\n" +
"  const s2 = normalizeText(b);\n" +
"  if (!s1 && !s2) return 1;\n" +
"  if (!s1 || !s2) return 0;\n" +
"  if (s1 === s2) return 1;\n" +
"  const maxLen = Math.max(s1.length, s2.length);\n" +
"  if (maxLen === 0) return 1;\n" +
"  const dist = levenshtein(s1, s2);\n" +
"  return Math.max(0, Math.min(1, 1 - dist / maxLen));\n" +
"};\n\n" +
"async function getQuizCourse(quizId) {\n" +
"  const [[row]] = await pool.query(\"SELECT q.id, q.course_id FROM quizzes q WHERE q.id = ? LIMIT 1\", [quizId]);\n" +
"  return row || null;\n" +
"}\n\n" +
"export const listQuizzes = async (req, res) => {\n" +
"  try {\n" +
"    const courseId = Number(req.params.courseId);\n" +
"    const user = req.user;\n\n" +
"    if (user && isStudentRole(user.role)) {\n" +
"      const sql = \"SELECT q.*, COUNT(s.id) AS my_attempts, MAX(s.score) AS my_best_score, MAX(s.max_score) AS my_max_score \\nFROM quizzes q \\nLEFT JOIN quiz_submissions s ON s.quiz_id = q.id AND s.student_id = ? \\nWHERE q.course_id = ? \\nGROUP BY q.id \\nORDER BY q.id DESC\";\n" +
"      const [rows] = await pool.query(sql, [user.id, courseId]);\n" +
"      return res.json(rows);\n" +
"    }\n\n" +
"    const [rows] = await pool.query(\"SELECT q.* FROM quizzes q WHERE q.course_id = ? ORDER BY q.id DESC\", [courseId]);\n" +
"    res.json(rows);\n" +
"  } catch (e) {\n" +
"    console.error(e);\n" +
"    if (e && e.code === \"ER_NO_SUCH_TABLE\") return res.json([]);\n" +
"    res.status(500).json({ message: \"Error listando quizzes\" });\n" +
"  }\n" +
"};\n\n" +
"export const createQuiz = async (req, res) => {\n" +
"  const conn = await pool.getConnection();\n" +
"  try {\n" +
"    const courseId = Number(req.params.courseId);\n" +
"    const teacherId = req.user.id;\n" +
"    const { title, description, due_at, points, attempts_limit, questions } = req.body || {};\n\n" +
"    if (!title || !Array.isArray(questions) || questions.length < 1) {\n" +
"      return res.status(400).json({ message: \"title y questions son requeridos\" });\n" +
"    }\n\n" +
"    const attemptsLimit = normalizeAttemptsLimit(attempts_limit, { allowUndefined: true });\n\n" +
"    await conn.beginTransaction();\n" +
"    const [qz] = await conn.query(\"INSERT INTO quizzes (course_id, teacher_id, title, description, due_at, points, attempts_limit) VALUES (?,?,?,?,?,?,?)\", [courseId, teacherId, String(title), description ?? null, due_at ?? null, points ?? null, attemptsLimit ?? null]);\n" +
"    const quizId = qz.insertId;\n\n" +
"    for (const q of questions) {\n" +
"      const qtype = String(q?.qtype || \"\");\n" +
"      const prompt = String(q?.prompt || \"\").trim();\n" +
"      if (!prompt || ![\"short_answer\", \"true_false\", \"multiple_choice\"].includes(qtype)) {\n" +
"        throw new Error(\"Pregunta invalida\");\n" +
"      }\n\n" +
"      const qPoints = q?.points ?? null;\n" +
"      const correctText = qtype === \"short_answer\" ? (q?.correct_text ?? null) : null;\n" +
"      const correctBool = qtype === \"true_false\" ? (q?.correct_bool ? 1 : 0) : null;\n\n" +
"      const [qr] = await conn.query(\"INSERT INTO quiz_questions (quiz_id, qtype, prompt, points, correct_text, correct_bool) VALUES (?,?,?,?,?,?)\", [quizId, qtype, prompt, qPoints, correctText, correctBool]);\n" +
"      const questionId = qr.insertId;\n\n" +
"      if (qtype === \"multiple_choice\") {\n" +
"        const opts = Array.isArray(q?.options) ? q.options : [];\n" +
"        if (opts.length < 2) throw new Error(\"Opcion multiple requiere al menos 2 opciones\");\n" +
"        let anyCorrect = false;\n" +
"        for (const opt of opts) {\n" +
"          const text = String(opt?.text || opt?.opt_text || \"\").trim();\n" +
"          if (!text) continue;\n" +
"          const isCorrect = opt?.is_correct ? 1 : 0;\n" +
"          if (isCorrect) anyCorrect = true;\n" +
"          await conn.query(\"INSERT INTO quiz_options (question_id, opt_text, is_correct) VALUES (?,?,?)\", [questionId, text, isCorrect]);\n" +
"        }\n" +
"        if (!anyCorrect) throw new Error(\"Debes marcar una opcion correcta\");\n" +
"      }\n" +
"    }\n\n" +
"    await notifyCourseStudents({ courseId, actorId: teacherId, type: \"assignment\", title: \"Quiz: \" + String(title), linkUrl: \"/course/\" + courseId + \"?tab=tareas\", meta: { quiz_id: quizId } });\n\n" +
"    await conn.commit();\n" +
"    res.status(201).json({ message: \"Quiz creado\", id: quizId });\n" +
"  } catch (e) {\n" +
"    try { await conn.rollback(); } catch {}\n" +
"    console.error(e);\n" +
"    if (e && e.code === \"ER_NO_SUCH_TABLE\") return res.status(500).json({ message: \"Tablas de quiz no existen. Ejecuta schema_lms_extensions.sql\" });\n" +
"    res.status(500).json({ message: e?.message || \"Error creando quiz\" });\n" +
"  } finally {\n" +
"    conn.release();\n" +
"  }\n" +
"};\n\n" +
"export const getQuizDetail = async (req, res) => {\n" +
"  try {\n" +
"    const quizId = Number(req.params.quizId);\n" +
"    const user = req.user;\n" +
"    const [[quiz]] = await pool.query(\"SELECT * FROM quizzes WHERE id = ? LIMIT 1\", [quizId]);\n" +
"    if (!quiz) return res.status(404).json({ message: \"Quiz no encontrado\" });\n" +
"    if (!(await userCanAccessCourse(user, quiz.course_id))) return res.status(403).json({ message: \"No tienes permisos para acceder a este recurso\" });\n" +
"    const [questions] = await pool.query(\"SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY id ASC\", [quizId]);\n" +
"    const qIds = (questions || []).map((q) => q.id);\n" +
"    let options = [];\n" +
"    if (qIds.length) {\n" +
"      const sql = \"SELECT * FROM quiz_options WHERE question_id IN (\" + qIds.map(() => \"?\").join(\",\") + \" ) ORDER BY id ASC\";\n" +
"      const [opts] = await pool.query(sql, qIds);\n" +
"      options = opts;\n" +
"    }\n" +
"    const isTeacher = user && isTeacherRole(user.role);\n" +
"    const isStaff = user && isStaffRole(user.role);\n" +
"    const canSeeAnswers = Boolean(isTeacher || isStaff);\n" +
"    const safeQuestions = (questions || []).map((q) => {\n" +
"      const base = { id: q.id, quiz_id: q.quiz_id, qtype: q.qtype, prompt: q.prompt, points: q.points };\n" +
"      return canSeeAnswers ? { ...base, correct_text: q.correct_text, correct_bool: q.correct_bool } : base;\n" +
"    });\n" +
"    const safeOptions = (options || []).map((o) => {\n" +
"      const base = { id: o.id, question_id: o.question_id, opt_text: o.opt_text };\n" +
"      return canSeeAnswers ? { ...base, is_correct: o.is_correct } : base;\n" +
"    });\n" +
"    res.json({ quiz, questions: safeQuestions, options: safeOptions });\n" +
"  } catch (e) {\n" +
"    console.error(e);\n" +
"    if (e && e.code === \"ER_NO_SUCH_TABLE\") return res.status(404).json({ message: \"Modulo quiz no instalado\" });\n" +
"    res.status(500).json({ message: \"Error cargando quiz\" });\n" +
"  }\n" +
"};\n\n" +
"export const submitQuiz = async (req, res) => {\n" +
"  const conn = await pool.getConnection();\n" +
"  try {\n" +
"    const quizId = Number(req.params.quizId);\n" +
"    const studentId = req.user.id;\n" +
"    const { answers } = req.body || {};\n" +
"    const [[quiz]] = await conn.query(\"SELECT * FROM quizzes WHERE id = ? LIMIT 1\", [quizId]);\n" +
"    if (!quiz) return res.status(404).json({ message: \"Quiz no encontrado\" });\n" +
"    const enrolled = await ensureStudentEnrolled(quiz.course_id, studentId);\n" +
"    if (!enrolled) return res.status(403).json({ message: \"No tienes permisos para acceder a este recurso\" });\n" +
"    const attemptsLimit = quiz.attempts_limit === null || quiz.attempts_limit === undefined ? null : Number(quiz.attempts_limit);\n" +
"    const [[cnt]] = await conn.query(\"SELECT COUNT(*) AS cnt FROM quiz_submissions WHERE quiz_id = ? AND student_id = ?\", [quizId, studentId]);\n" +
"    const used = Number(cnt?.cnt || 0);\n" +
"    if (attemptsLimit !== null && used >= attemptsLimit) return res.status(409).json({ message: \"Limite de intentos alcanzado\" });\n" +
"    const [questions] = await conn.query(\"SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY id ASC\", [quizId]);\n" +
"    const qIds = (questions || []).map((q) => q.id);\n" +
"    let options = [];\n" +
"    if (qIds.length) {\n" +
"      const sql = \"SELECT * FROM quiz_options WHERE question_id IN (\" + qIds.map(() => \"?\").join(\",\") + \" ) ORDER BY id ASC\";\n" +
"      const [opts] = await conn.query(sql, qIds);\n" +
"      options = opts || [];\n" +
"    }\n" +
"    const optsByQ = new Map();\n" +
"    for (const o of options) {\n" +
"      const k = String(o.question_id);\n" +
"      if (!optsByQ.has(k)) optsByQ.set(k, []);\n" +
"      optsByQ.get(k).push(o);\n" +
"    }\n" +
"    const ansArr = Array.isArray(answers) ? answers : [];\n" +
"    const byQ = new Map();\n" +
"    for (const a of ansArr) {\n" +
"      if (!a || a.question_id === undefined) continue;\n" +
"      byQ.set(String(a.question_id), a);\n" +
"    }\n" +
"    let maxScore = 0;\n" +
"    let total = 0;\n" +
"    const scored = [];\n" +
"    for (const q of questions || []) {\n" +
"      const qPoints = q.points !== null && q.points !== undefined ? Number(q.points) : 1;\n" +
"      maxScore += qPoints;\n" +
"      const a = byQ.get(String(q.id)) || {};\n" +
"      let isCorrect = 0;\n" +
"      let earned = 0;\n" +
"      let answerText = null;\n" +
"      let selectedOptionId = null;\n" +
"      let answerBool = null;\n" +
"      if (q.qtype === \"true_false\") {\n" +
"        const ab = a.answer_bool === true || a.answer_bool === 1 || a.answer_bool === \"1\" || a.answer_bool === \"true\";\n" +
"        answerBool = ab ? 1 : 0;\n" +
"        const cb = q.correct_bool ? 1 : 0;\n" +
"        isCorrect = answerBool === cb ? 1 : 0;\n" +
"      } else if (q.qtype === \"multiple_choice\") {\n" +
"        const sel = Number(a.selected_option_id);\n" +
"        selectedOptionId = Number.isFinite(sel) ? sel : null;\n" +
"        const opts = optsByQ.get(String(q.id)) || [];\n" +
"        const correctOpt = (opts || []).find((o) => Number(o.is_correct) === 1);\n" +
"        if (correctOpt && selectedOptionId && Number(correctOpt.id) === Number(selectedOptionId)) isCorrect = 1;\n" +
"      } else {\n" +
"        answerText = String(a.answer_text ?? \"\").slice(0, 800);\n" +
"        const ratio = similarityRatio(answerText, q.correct_text || \"\");\n" +
"        isCorrect = ratio >= 0.85 ? 1 : 0;\n" +
"      }\n" +
"      if (isCorrect) earned = qPoints;\n" +
"      total += earned;\n" +
"      scored.push({ question_id: q.id, answer_text: answerText, selected_option_id: selectedOptionId, answer_bool: answerBool, is_correct: isCorrect, score: earned });\n" +
"    }\n" +
"    await conn.beginTransaction();\n" +
"    const [sub] = await conn.query(\"INSERT INTO quiz_submissions (quiz_id, student_id, score, max_score) VALUES (?,?,?,?)\", [quizId, studentId, total, maxScore]);\n" +
"    const submissionId = sub.insertId;\n" +
"    for (const row of scored) {\n" +
"      await conn.query(\"INSERT INTO quiz_answers (submission_id, question_id, answer_text, selected_option_id, answer_bool, is_correct, score) VALUES (?,?,?,?,?,?,?)\", [submissionId, row.question_id, row.answer_text ?? null, row.selected_option_id ?? null, row.answer_bool ?? null, row.is_correct, row.score]);\n" +
"    }\n" +
"    await conn.commit();\n" +
"    const attemptsUsed = used + 1;\n" +
"    const attemptsLeft = attemptsLimit === null ? null : Math.max(0, attemptsLimit - attemptsUsed);\n" +
"    res.status(201).json({ message: \"Quiz enviado\", submissionId, score: total, maxScore, attemptsUsed, attemptsLeft });\n" +
"  } catch (e) {\n" +
"    try { await conn.rollback(); } catch {}\n" +
"    console.error(e);\n" +
"    if (e && e.code === \"ER_NO_SUCH_TABLE\") return res.status(500).json({ message: \"Tablas de quiz no existen. Ejecuta schema_lms_extensions.sql\" });\n" +
"    res.status(500).json({ message: \"Error enviando quiz\" });\n" +
"  } finally {\n" +
"    conn.release();\n" +
"  }\n" +
"};\n\n" +
"export const listQuizSubmissions = async (req, res) => {\n" +
"  try {\n" +
"    const quizId = Number(req.params.quizId);\n" +
"    const user = req.user;\n" +
"    const [[quiz]] = await pool.query(\"SELECT * FROM quizzes WHERE id = ? LIMIT 1\", [quizId]);\n" +
"    if (!quiz) return res.status(404).json({ message: \"Quiz no encontrado\" });\n" +
"    const can = await userCanAccessCourse(user, quiz.course_id);\n" +
"    if (!can || !isTeacherRole(user.role)) return res.status(403).json({ message: \"No tienes permisos para acceder a este recurso\" });\n" +
"    const sql = \"SELECT cs.student_id, u.first_name, u.last_name, u.email, s.submitted_at, s.score, s.max_score \\nFROM course_students cs \\nJOIN users u ON u.id = cs.student_id \\nLEFT JOIN ( \\n  SELECT s1.* FROM quiz_submissions s1 \\n  JOIN (SELECT student_id, MAX(id) AS max_id FROM quiz_submissions WHERE quiz_id = ? GROUP BY student_id) last \\n    ON last.student_id = s1.student_id AND last.max_id = s1.id \\n  WHERE s1.quiz_id = ? \\n) s ON s.student_id = cs.student_id \\nWHERE cs.course_id = ? AND cs.status = 'activo' \\nORDER BY u.first_name ASC, u.last_name ASC\";\n" +
"    const [rows] = await pool.query(sql, [quizId, quizId, quiz.course_id]);\n" +
"    res.json({ quiz, students: rows });\n" +
"  } catch (e) {\n" +
"    console.error(e);\n" +
"    if (e && e.code === \"ER_NO_SUCH_TABLE\") return res.json({ quiz: null, students: [] });\n" +
"    res.status(500).json({ message: \"Error listando envios de quiz\" });\n" +
"  }\n" +
"};\n";

s = s.replace(marker, insert + "\n\n" + marker);
fs.writeFileSync(file, s, "utf8");
console.log("patched", file);
