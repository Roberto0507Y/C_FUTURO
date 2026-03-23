import fs from 'fs';

const p = 'client/src/pages/TeacherCourseRoomPage.tsx';
let s = fs.readFileSync(p,'utf8');

// TabKey
s = s.replace(
  'type TabKey = "dashboard" | "anuncios" | "materiales" | "tareas" | "calificar" | "asistencia" | "foros" | "sala" | "configuracion";',
  'type TabKey = "dashboard" | "anuncios" | "materiales" | "tareas" | "quizzes" | "calificar" | "asistencia" | "foros" | "sala" | "configuracion";'
);

// Icons import add IconQuiz
s = s.replace(
  /import \{ IconAnnouncements, IconMaterials, IconAssignments, IconGrades, IconAttendance, IconDiscussions, IconSettings, IconBack, IconRefresh, IconRoom \} from "\.\.\/components\/course\/icons";/,
  'import { IconAnnouncements, IconMaterials, IconAssignments, IconQuiz, IconGrades, IconAttendance, IconDiscussions, IconSettings, IconBack, IconRefresh, IconRoom } from "../components/course/icons";'
);

// Add nav item quizzes after tareas
s = s.replace(
  '{ id: "tareas", label: "Tareas", icon: IconAssignments },\n',
  '{ id: "tareas", label: "Tareas", icon: IconAssignments },\n        { id: "quizzes", label: "Quizzes", icon: IconQuiz },\n'
);

// Remove quiz snippet from tareas block (exact)
const snippet = fs.readFileSync('scripts/_teacher_quiz_ui_snippet.txt','utf8');
if (s.includes(snippet)) {
  s = s.replace(snippet, '');
}

// Insert new quizzes tab block if not present
if (!s.includes('tab === "quizzes"')) {
  const insertAfter = '{!loading && !error && tab === "tareas" && (';
  const idx = s.indexOf(insertAfter);
  if (idx === -1) throw new Error('tareas block not found');
  // find end of tareas block: the next occurrence of ')\n         )}' after idx
  const endIdx = s.indexOf('        )}\n\n        {!loading && !error && tab === "calificar"', idx);
  if (endIdx === -1) throw new Error('could not locate end of tareas block');

  const quizBlock = `

        {!loading && !error && tab === "quizzes" && (
          <div className="w-full">
            <div className="max-w-5xl mx-auto">
${snippet.replace(/\n/g,'\n')}
            </div>
          </div>
        )}
`;

  s = s.slice(0, endIdx) + quizBlock + s.slice(endIdx);
}

fs.writeFileSync(p,s,'utf8');
console.log('patched teacher split quiz tab', p);
