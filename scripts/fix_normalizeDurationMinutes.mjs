import fs from 'fs';

const p = 'src/controllers/lms.controller.js';
let c = fs.readFileSync(p, 'utf8');

const re = /const normalizeDurationMinutes[\s\S]*?\n\};\n\nasync function ensureStudentEnrolled/;
if (!re.test(c)) throw new Error('normalizeDurationMinutes block not found');

const fixed =
  'const normalizeDurationMinutes = (value, { allowUndefined } = { allowUndefined: true }) => {\n' +
  '  if (value === undefined) return allowUndefined ? undefined : null;\n' +
  '  if (value === null || value === "") return null;\n\n' +
  '  const n = Number(value);\n' +
  '  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 720) {\n' +
  '    throw new Error("duration_minutes invalido");\n' +
  '  }\n' +
  '  return n;\n' +
  '};\n\n' +
  'async function ensureStudentEnrolled';

c = c.replace(re, fixed);
fs.writeFileSync(p, c, 'utf8');
console.log('OK fixed normalizeDurationMinutes');
