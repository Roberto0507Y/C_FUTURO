import fs from 'fs';

const p = 'client/src/pages/TeacherCourseRoomPage.tsx';
const lines = fs.readFileSync(p,'utf8').split(/\r?\n/);

// Insert apiRequest quizzes inside Promise.all
let insertedReq = false;
for (let i=0;i<lines.length;i++) {
  if (lines[i].includes('apiRequest(`/api/courses/${courseId}/assignments`)') && !lines[i+1]?.includes('/quizzes')) {
    lines.splice(i+1, 0, '        apiRequest(`/api/courses/${courseId}/quizzes`),');
    insertedReq = true;
    break;
  }
}

// Insert setQuizzes after setAssignments
let insertedSet = false;
for (let i=0;i<lines.length;i++) {
  if (lines[i].includes('setAssignments(Array.isArray(asg.data) ? (asg.data as Assignment[]) : []);')) {
    const next = lines[i+1] || '';
    if (!next.includes('setQuizzes(')) {
      lines.splice(i+1, 0, '      setQuizzes(Array.isArray((qz as any).data) ? (((qz as any).data) as Quiz[]) : []);');
      insertedSet = true;
    }
    break;
  }
}

fs.writeFileSync(p, lines.join('\n'), 'utf8');
console.log('patched refresh lines', { insertedReq, insertedSet });
