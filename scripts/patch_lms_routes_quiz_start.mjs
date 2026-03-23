import fs from 'fs';

const p = 'src/routes/lms.routes.js';
let c = fs.readFileSync(p, 'utf8');

const dq = String.fromCharCode(34);

if (c.includes(dq + '/quizzes/:quizId/start' + dq)) {
  console.log('skip: start route already present');
  process.exit(0);
}

if (!c.includes('startQuizAttempt')) {
  c = c.replace('getQuizDetail,\r\n  submitQuiz,', 'getQuizDetail,\r\n  startQuizAttempt,\r\n  submitQuiz,');
  c = c.replace('getQuizDetail,\n  submitQuiz,', 'getQuizDetail,\n  startQuizAttempt,\n  submitQuiz,');
}

const norm = c.replace(/\r\n/g, '\n');

const anchor = [
  'router.get(',
  '  ' + dq + '/quizzes/:quizId' + dq + ',',
  '  verifyToken,',
  '  getQuizDetail'
].join('\n');

const a = norm.indexOf(anchor);
if (a === -1) throw new Error('anchor not found');

const close = norm.indexOf(');', a);
if (close === -1) throw new Error('close not found');

const afterClose = norm.indexOf('\n', close) + 1;
const insert = [
  'router.post(',
  '  ' + dq + '/quizzes/:quizId/start' + dq + ',',
  '  verifyToken,',
  '  authorizeRoles(' + dq + 'alumno' + dq + ', ' + dq + 'student' + dq + '),',
  '  startQuizAttempt',
  ');',
  ''
].join('\n');

const out = norm.slice(0, afterClose) + insert + norm.slice(afterClose);
fs.writeFileSync(p, out.replace(/\n/g, '\r\n'), 'utf8');
console.log('OK patched', p);
