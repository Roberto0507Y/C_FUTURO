import fs from 'fs';
const p = 'client/src/pages/TeacherCourseRoomPage.tsx';
let s = fs.readFileSync(p,'utf8');

// Add quizzes request
s = s.replace(
  '        apiRequest(`/api/courses/${courseId}/assignments`),\n        apiRequest(`/api/courses/${courseId}/discussions`),',
  '        apiRequest(`/api/courses/${courseId}/assignments`),\n        apiRequest(`/api/courses/${courseId}/quizzes`),\n        apiRequest(`/api/courses/${courseId}/discussions`),'
);

// Add setQuizzes
if (!s.includes('setQuizzes(')) {
  s = s.replace(
    '      setAssignments(Array.isArray(asg.data) ? (asg.data as Assignment[]) : []);\n      setTopics(Array.isArray(d.data) ? (d.data as Topic[]) : []);',
    '      setAssignments(Array.isArray(asg.data) ? (asg.data as Assignment[]) : []);\n      setQuizzes(Array.isArray((qz as any).data) ? (((qz as any).data) as Quiz[]) : []);\n      setTopics(Array.isArray(d.data) ? (d.data as Topic[]) : []);'
  );
}

fs.writeFileSync(p,s,'utf8');
console.log('patched refresh quizzes', p);
