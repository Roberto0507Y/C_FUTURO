import fs from 'fs';
const p = 'client/src/pages/TeacherCourseRoomPage.tsx';
let s = fs.readFileSync(p,'utf8');

// Ensure tareas block is closed before quizzes block
if (!s.includes('tab === "tareas" && (\n          <div className="w-full">')) {
  // not needed
}

if (!s.includes(')}\n\n        {!loading && !error && tab === "quizzes"')) {
  s = s.replace(
    '\n\n        {!loading && !error && tab === "quizzes"',
    '\n\n        )}\n\n        {!loading && !error && tab === "quizzes"'
  );
}

// Remove extra closing )} after quizzes block
s = s.replace(
  '\n        )}\n        )}\n\n        {!loading && !error && tab === "calificar"',
  '\n        )}\n\n        {!loading && !error && tab === "calificar"'
);

fs.writeFileSync(p,s,'utf8');
console.log('fixed block closings');
