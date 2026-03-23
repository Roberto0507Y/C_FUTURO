import fs from 'fs';

const p = 'client/src/pages/TeacherCourseRoomPage.tsx';
let c = fs.readFileSync(p, 'utf8');

c = c.replace(
  'const [newQuiz, setNewQuiz] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });',
  'const [newQuiz, setNewQuiz] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado", duration_minutes: "" });'
);

if (!c.includes('duration_minutes:')) {
  c = c.replace(
    'attempts_limit: newQuiz.attempts_limit,\n          questions,',
    'attempts_limit: newQuiz.attempts_limit,\n          duration_minutes: (newQuiz as any).duration_minutes ? Number((newQuiz as any).duration_minutes) : null,\n          questions,'
  );
}

c = c.replace(
  'setNewQuiz({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });',
  'setNewQuiz({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado", duration_minutes: "" });'
);

if (!c.includes('Tiempo límite (minutos)')) {
  const needle = '<label className="block text-sm font-extrabold text-gray-900">Intentos</label>';
  const idx = c.indexOf(needle);
  if (idx === -1) throw new Error('No encontre el label de Intentos');

  const divClose = c.indexOf('\n                       </div>', idx);
  if (divClose === -1) throw new Error('No pude ubicar el cierre del bloque Intentos');

  const insert = [
    '',
    '                       <div>',
    '                         <label className="block text-sm font-extrabold text-gray-900">Tiempo límite (minutos)</label>',
    '                         <input',
    '                           type="number"',
    '                           min={1}',
    '                           max={720}',
    '                           className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"',
    '                           placeholder="Ej: 15 (opcional)"',
    '                           value={(newQuiz as any).duration_minutes || ""}',
    '                           onChange={(e) => setNewQuiz({ ...newQuiz, duration_minutes: e.target.value })}',
    '                         />',
    '                         <div className="mt-2 text-xs text-gray-500">Si no defines tiempo, el quiz no se bloquea por reloj.</div>',
    '                       </div>'
  ].join('\n');

  const closeToken = '\n                       </div>';
  c = c.slice(0, divClose + closeToken.length) + insert + c.slice(divClose + closeToken.length);
}

c = c.replaceAll('calificaciÃ³n', 'calificación');
c = c.replaceAll('automÃ¡tica', 'automática');
c = c.replaceAll('tÃ­tulo', 'título');
c = c.replaceAll('publicÃ³', 'publicó');

fs.writeFileSync(p, c, 'utf8');
console.log('OK patched', p);
