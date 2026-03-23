import fs from 'fs';

const controllerPath = 'src/controllers/lms.controller.js';
const submitTemplatePath = 'scripts/templates/lms_quiz_submit_block.txt';

let c = fs.readFileSync(controllerPath, 'utf8');
const submitBlock = fs.readFileSync(submitTemplatePath, 'utf8').trimEnd() + '\n\n';

// 1) Helper normalizeDurationMinutes
if (!c.includes('normalizeDurationMinutes')) {
  const needle = /return n;\s*\n\};\s*\n\nasync function ensureStudentEnrolled/;
  const insert =
    'return n;\n};\n\n' +
    'const normalizeDurationMinutes = (value, { allowUndefined } = { allowUndefined: true }) => {\n' +
    '  if (value === undefined) return allowUndefined ? undefined : null;\n' +
    '  if (value === null || value === ") return null;\n\n' +
    '  const n = Number(value);\n' +
    '  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 720) {\n' +
    '    throw new Error( duration_minutes invalido);\n' +
    '  }\n' +
    '  return n;\n' +
    '};\n\n' +
    'async function ensureStudentEnrolled';

  c = c.replace(needle, insert);
}

// 2) listQuizzes: count only submitted attempts
c = c.replace(
  'LEFT JOIN quiz_submissions s ON s.quiz_id = q.id AND s.student_id = ? \nWHERE',
  'LEFT JOIN quiz_submissions s ON s.quiz_id = q.id AND s.student_id = ? AND s.submitted_at IS NOT NULL \nWHERE'
);

// 3) createQuiz: accept duration_minutes
c = c.replace(
  'const { title, description, due_at, points, attempts_limit, questions } = req.body || {};',
  'const { title, description, due_at, points, attempts_limit, duration_minutes, questions } = req.body || {};'
);

if (!c.includes('durationMinutes = normalizeDurationMinutes(duration_minutes')) {
  c = c.replace(
    'const attemptsLimit = normalizeAttemptsLimit(attempts_limit, { allowUndefined: true });',
    'const attemptsLimit = normalizeAttemptsLimit(attempts_limit, { allowUndefined: true });\n\n    const durationMinutes = normalizeDurationMinutes(duration_minutes, { allowUndefined: true });\n    const durationValue = durationMinutes === undefined ? null : durationMinutes;'
  );
}

c = c.replace(
  'INSERT INTO quizzes (course_id, teacher_id, title, description, due_at, points, attempts_limit) VALUES (?,?,?,?,?,?,?)',
  'INSERT INTO quizzes (course_id, teacher_id, title, description, due_at, points, attempts_limit, duration_minutes) VALUES (?,?,?,?,?,?,?,?)'
);

c = c.replace(
  '[courseId, teacherId, String(title), description ?? null, due_at ?? null, points ?? null, attemptsLimit ?? null]',
  '[courseId, teacherId, String(title), description ?? null, due_at ?? null, points ?? null, attemptsLimit ?? null, durationValue]'
);

// 4) Replace submitQuiz block and add startQuizAttempt
const submitStart = c.indexOf('export const submitQuiz = async');
const submitEnd = c.indexOf('export const listQuizSubmissions', submitStart);
if (submitStart === -1 || submitEnd === -1) throw new Error('No encontre submitQuiz para reemplazar');

if (!c.includes('export const startQuizAttempt')) {
  c = c.slice(0, submitStart) + submitBlock + c.slice(submitEnd);
}

// 5) listQuizSubmissions: ignore active attempts
c = c.replace(
  'MAX(id) AS max_id FROM quiz_submissions WHERE quiz_id = ? GROUP BY student_id',
  'MAX(id) AS max_id FROM quiz_submissions WHERE quiz_id = ? AND submitted_at IS NOT NULL GROUP BY student_id'
);

c = c.replace(
  'WHERE s1.quiz_id = ? \n) s ON',
  'WHERE s1.quiz_id = ? AND s1.submitted_at IS NOT NULL \n) s ON'
);

fs.writeFileSync(controllerPath, c, 'utf8');
console.log('OK patched', controllerPath);
