import fs from 'fs';

const p = 'src/routes/lms.routes.js';
let s = fs.readFileSync(p, 'utf8');

s = s.replace(/\r?\n\s*getAttendanceForCourse,\s*\r?\n\s*saveAttendanceForCourse,\s*\r?\n/g, '\n');

const hasGet = /\bgetAttendanceForCourse\b/.test(s);
const hasSave = /\bsaveAttendanceForCourse\b/.test(s);

if (!hasGet || !hasSave) {
  s = s.replace(
    /(\s*createDiscussionPost,\s*\r?\n)(\s*\}\s*from\s*\ \.\.\/controllers\/lms\.controller\.js\;)/m,
    (m, a, b) => a + '  getAttendanceForCourse\n' + '  ,\n' // placeholder
  );
}

// If placeholder insertion happened, normalize to desired lines.
s = s.replace(/getAttendanceForCourse\n\s*,/g, 'getAttendanceForCourse,');
if (!/\bgetAttendanceForCourse\b/.test(s) || !/\bsaveAttendanceForCourse\b/.test(s)) {
  // Fallback: insert before the closing brace of the first controller import.
  s = s.replace(
    /(from\s+\\.\.\/controllers\/lms\.controller\.js\;)/m,
    '  getAttendanceForCourse,\n  saveAttendanceForCourse,\n' + ''
  );
}

// Ensure save is present after get.
if (/\bgetAttendanceForCourse\b/.test(s) && !/\bsaveAttendanceForCourse\b/.test(s)) {
  s = s.replace(/getAttendanceForCourse,\s*\r?\n/m, 'getAttendanceForCourse,\n  saveAttendanceForCourse,\n');
}

// Clean up any accidental extra blank lines before the next import.
s = s.replace(/\r?\n\s*\r?\nimport \{/m, '\n\nimport {');

fs.writeFileSync(p, s, 'utf8');
console.log('[fix] lms.routes.js import repaired');
