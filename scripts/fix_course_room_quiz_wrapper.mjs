import fs from 'fs';

const p = 'client/src/pages/CourseRoomPage.tsx';
let s = fs.readFileSync(p, 'utf8');

s = s.replace(
  "Intentos: {q.attempts_limit ? (attempts + '/' + q.attempts_limit) : activeAssignmentId ? (attempts + '/∞')}",
  "Intentos: {q.attempts_limit ? (attempts + '/' + q.attempts_limit) : (attempts + '/∞')}"
);

s = s.replace(
  '<div className="text-sm font-extrabold text-gray-900">{q.points ?? \'-\'} </div>\n              </div>\n\n                            <div className="mt-2 text-xs text-gray-500">Intentos:',
  '<div className="text-sm font-extrabold text-gray-900">{q.points ?? \'-\'} </div>\n\n                            <div className="mt-2 text-xs text-gray-500">Intentos:'
);

// Close the list grid wrapper after the quizzes card.
s = s.replace(
  '\n              </div>\n            ) : (',
  '\n              </div>\n              </div>\n            ) : ('
);

fs.writeFileSync(p, s, 'utf8');
console.log('patched', p);
