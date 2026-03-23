import fs from 'fs';
const p = 'client/src/pages/CourseRoomPage.tsx';
const lines = fs.readFileSync(p,'utf8').split(/\r?\n/);

const start = lines.findIndex((l) => l.includes('{!activeAssignmentId') && l.includes('!activeQuizId'));
if (start === -1) throw new Error('list branch start not found');

// find quizzes guard line
let quizzesGuard = -1;
for (let i = start; i < Math.min(lines.length, start + 250); i++) {
  if (lines[i].includes('{tab === "quizzes" && (')) {
    quizzesGuard = i;
    break;
  }
}
if (quizzesGuard === -1) throw new Error('quizzes guard not found');

// remove stray close lines like ')}' between tasks card and quizzes guard
for (let i = start; i < quizzesGuard; i++) {
  if (lines[i].trim() === ')}') {
    lines.splice(i, 1);
    quizzesGuard--;
    i--;
  }
}

// insert open guard before the first tasks card div after the grid wrapper
let gridIdx = -1;
for (let i = start; i < quizzesGuard; i++) {
  if (lines[i].includes('<div className="grid grid-cols-1 gap-6">')) {
    gridIdx = i;
    break;
  }
}
if (gridIdx === -1) throw new Error('grid wrapper not found');

// tasks card line is next non-empty line after gridIdx
let taskCardIdx = -1;
for (let i = gridIdx + 1; i < quizzesGuard; i++) {
  if (lines[i].trim().length === 0) continue;
  if (lines[i].includes('<div className="bg-white') || lines[i].includes('<div className="bg-white')) {
    taskCardIdx = i;
    break;
  }
}
if (taskCardIdx === -1) throw new Error('task card not found');

lines.splice(taskCardIdx, 0, '                {tab !== "quizzes" && (');
quizzesGuard++;

// insert close guard right before quizzes guard line
lines.splice(quizzesGuard, 0, '                )}');

fs.writeFileSync(p, lines.join('\n'), 'utf8');
console.log('fixed list guards');
