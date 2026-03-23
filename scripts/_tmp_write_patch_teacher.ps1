import fs from 'fs';

const p = 'client/src/pages/TeacherCourseRoomPage.tsx';
let c = fs.readFileSync(p, 'utf8');

// 1) newQuiz state: add duration_minutes
c = c.replace(
  'const [newQuiz, setNewQuiz] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });',
  'const [newQuiz, setNewQuiz] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado", duration_minutes: "" });'
);

// 2) send duration_minutes in createQuiz request
if (!c.includes('duration_minutes:')) {
  c = c.replace(
    'attempts_limit: newQuiz.attempts_limit,\n          questions,',
    'attempts_limit: newQuiz.attempts_limit,\n          duration_minutes: newQuiz.duration_minutes ? Number(newQuiz.duration_minutes) : null,\n          questions,'
  );
}

// 3) reset newQuiz after creation
c = c.replace(
  'setNewQuiz({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });',
  'setNewQuiz({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado", duration_minutes: "" });'
);

// 4) UI field after Intentos
if (!c.includes('Tiempo límite (minutos)')) {
  const needle = '<label className="block text-sm font-extrabold text-gray-900">Intentos</label>';
  const idx = c.indexOf(needle);
  if (idx === -1) throw new Error('No encontre el label de Intentos');

  const divClose = c.indexOf('\n                       </div>', idx);
  if (divClose === -1) throw new Error('No pude ubicar el cierre del bloque Intentos');

  const insert = `\n\n                       <div>\n                         <label className=\"block text-sm font-extrabold text-gray-900\">Tiempo límite (minutos)</label>\n                         <input\n                           type=\"number\"\n                           min={1}\n                           max={720}\n                           className=\"mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500\"\n                           placeholder=\"Ej: 15 (opcional)\"\n                           value={(newQuiz as any).duration_minutes || \"\"}\n                           onChange={(e) => setNewQuiz({ ...newQuiz, duration_minutes: e.target.value })}\n                         />\n                         <div className=\"mt-2 text-xs text-gray-500\">Si no defines tiempo, el quiz no se bloquea por reloj.</div>\n                       </div>`;

  c = c.slice(0, divClose + '\n                       </div>'.length) + insert + c.slice(divClose + '\n                       </div>'.length);
}

// 5) Fix encoding artifacts
c = c.replaceAll('calificaciÃ³n', 'calificación');
c = c.replaceAll('automÃ¡tica', 'automática');
c = c.replaceAll('tÃ­tulo', 'título');
c = c.replaceAll('publicÃ³', 'publicó');

fs.writeFileSync(p, c, 'utf8');
console.log('OK patched', p);
`;

fs.writeFileSync('scripts/patch_teacher_quiz_duration.mjs', script, 'utf8');
console.log('wrote scripts/patch_teacher_quiz_duration.mjs');
