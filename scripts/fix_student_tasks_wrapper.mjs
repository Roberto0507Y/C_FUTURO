import fs from 'fs';
const p = 'client/src/pages/CourseRoomPage.tsx';
let s = fs.readFileSync(p,'utf8');

if (!s.includes('{tab !== "quizzes" && (')) {
  s = s.replace(
    '<div className="grid grid-cols-1 gap-6">\n               <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">',
    '<div className="grid grid-cols-1 gap-6">\n                {tab !== "quizzes" && (\n                  <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">'
  );
}

// Ensure the closing line exists after the tasks card
s = s.replace(
  '</div>\n                 )}\n\n                 {tab === "quizzes" && (\n                   <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">',
  '</div>\n                )}\n\n                {tab === "quizzes" && (\n                  <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">'
);

fs.writeFileSync(p,s,'utf8');
console.log('inserted tasks wrapper (student)');
