import fs from 'fs';
const p = 'client/src/pages/CourseRoomPage.tsx';
let s = fs.readFileSync(p, 'utf8');

const needle = '\n              </div>\n            ) : (\n              <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">';
if (s.includes(needle)) {
  s = s.replace(needle, '\n              </div>\n            ) : activeAssignmentId ? (\n              <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">');
} else {
  // fallback: replace first " ) : (" after list wrapper close
  const idx = s.indexOf('              </div>\n            ) : (', s.indexOf('tab === "tareas"'));
  if (idx !== -1) {
    s = s.slice(0, idx) + s.slice(idx).replace(') : (', ') : activeAssignmentId ? (');
  }
}

fs.writeFileSync(p, s, 'utf8');
console.log('patched nested ternary', p);
