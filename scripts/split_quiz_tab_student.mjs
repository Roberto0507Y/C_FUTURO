import fs from 'fs';
const p = 'client/src/pages/CourseRoomPage.tsx';
let s = fs.readFileSync(p,'utf8');

// TabKey
s = s.replace(
  'type TabKey = "dashboard" | "anuncios" | "material" | "tareas" | "calificaciones" | "foros" | "sala" | "configuracion";',
  'type TabKey = "dashboard" | "anuncios" | "material" | "tareas" | "quizzes" | "calificaciones" | "foros" | "sala" | "configuracion";'
);

// Icons import
s = s.replace(
  /import \{ IconAnnouncements, IconMaterials, IconAssignments, IconGrades, IconDiscussions, IconSettings, IconBack, IconRefresh, IconRoom \} from "\.\.\/components\/course\/icons";/,
  'import { IconAnnouncements, IconMaterials, IconAssignments, IconQuiz, IconGrades, IconDiscussions, IconSettings, IconBack, IconRefresh, IconRoom } from "../components/course/icons";'
);

// items array: add quizzes after tareas
s = s.replace(
  '{ id: "tareas", label: "Tareas", icon: IconAssignments },\n',
  '{ id: "tareas", label: "Tareas", icon: IconAssignments },\n        { id: "quizzes", label: "Quizzes", icon: IconQuiz },\n'
);

// tasks block condition include quizzes
s = s.replace(
  '{!loading && !error && tab === "tareas" && (',
  '{!loading && !error && (tab === "tareas" || tab === "quizzes") && ('
);

// header title and description
s = s.replace(
  '<h2 className="text-xl font-extrabold text-gray-900">Tareas</h2>',
  '<h2 className="text-xl font-extrabold text-gray-900">{tab === "quizzes" ? "Quizzes" : "Tareas"}</h2>'
);

s = s.replace(
  '<div className="mt-1 text-sm text-gray-600">En la lista solo veras lo basico. Selecciona una tarea para ver detalles y enviar tu entrega.</div>',
  '<div className="mt-1 text-sm text-gray-600">{tab === "quizzes" ? "Selecciona un quiz para responder y ver tu puntaje." : "En la lista solo veras lo basico. Selecciona una tarea para ver detalles y enviar tu entrega."}</div>'
);

// back button condition + onClick
s = s.replace(
  '{(activeAssignmentId || activeQuizId) && (',
  '{(tab === "quizzes" ? activeQuizId : activeAssignmentId) && ('
);

s = s.replace(
  'onClick={() => { setActiveAssignmentId(null); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); }}',
  'onClick={() => { setActiveAssignmentId(null); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); }}'
);

// list wrapper grid -> single column
s = s.replace('div className="grid grid-cols-1 xl:grid-cols-2 gap-6"', 'div className="grid grid-cols-1 gap-6"');

// Wrap tasks list card with tab !== quizzes
s = s.replace(
  '{!activeAssignmentId && !activeQuizId ? (\n               <div className="grid grid-cols-1 gap-6">\n               <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">',
  '{!activeAssignmentId && !activeQuizId ? (\n              <div className="grid grid-cols-1 gap-6">\n                {tab !== "quizzes" && (\n                  <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">'
);

// Close wrapper after tasks card
s = s.replace(
  '                  {tareas.length === 0 && <div className="p-6 text-gray-600">Sin tareas.</div>}\n                </div>\n              </div>\n\n\n              <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">',
  '                  {tareas.length === 0 && <div className="p-6 text-gray-600">Sin tareas.</div>}\n                </div>\n              </div>\n                )}\n\n                {tab === "quizzes" && (\n                  <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">'
);

// Close wrapper after quizzes card (the extra wrapper close should already exist)
s = s.replace(
  '                  {quizzes.length === 0 && <div className="p-6 text-gray-600">Sin quizzes.</div>}\n                </div>\n              </div>\n              </div>\n            ) : activeAssignmentId ? (',
  '                  {quizzes.length === 0 && <div className="p-6 text-gray-600">Sin quizzes.</div>}\n                </div>\n              </div>\n                )}\n              </div>\n            ) : activeAssignmentId ? ('
);

// When clicking an assignment, clear quiz selection
s = s.replace(
  'onClick={() => setActiveAssignmentId(t.id)}',
  'onClick={() => { setActiveAssignmentId(t.id); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); }}'
);

// onSelect clear selections
s = s.replace(
  'onSelect={(id) => setTab(id as TabKey)}',
  'onSelect={(id) => { setTab(id as TabKey); setActiveAssignmentId(null); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); }}'
);

fs.writeFileSync(p,s,'utf8');
console.log('patched split tabs (student)', p);
