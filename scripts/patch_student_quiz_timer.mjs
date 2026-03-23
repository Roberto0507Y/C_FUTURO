import fs from 'fs';

const p = 'client/src/pages/CourseRoomPage.tsx';
let c = fs.readFileSync(p, 'utf8');

// Quiz type
if (!c.includes('duration_minutes?:')) {
  c = c.replace(
    '  attempts_limit?: number | null;\n  my_attempts?: number | null;',
    '  attempts_limit?: number | null;\n  duration_minutes?: number | null;\n  my_attempts?: number | null;'
  );
}

// Timer state
if (!c.includes('const [quizSession')) {
  c = c.replace(
    'const [quizResult, setQuizResult] = useState<{ score: number; maxScore: number; attemptsLeft: number | null } | null>(null);',
    'const [quizResult, setQuizResult] = useState<{ score: number; maxScore: number; attemptsLeft: number | null } | null>(null);\n  const [quizSession, setQuizSession] = useState<{ endsAt: string; remainingSeconds: number; expired: boolean } | null>(null);'
  );
}

// Insert helpers before openQuiz
if (!c.includes('function formatRemaining')) {
  const marker = '  const openQuiz = async (quizId: number) => {';
  const idx = c.indexOf(marker);
  if (idx === -1) throw new Error('No encontre openQuiz');

  const insert = [
    '  function formatRemaining(secs: number) {',
    '    const s = Math.max(0, Math.floor(secs));',
    '    const mm = String(Math.floor(s / 60)).padStart(2, "0");',
    '    const ss = String(s % 60).padStart(2, "0");',
    '    return `${mm}:${ss}`;',
    '  }',
    '',
    '  async function startQuizSession(quizId: number) {',
    '    const res = await apiRequest("/api/quizzes/" + quizId + "/start", { method: "POST" });',
    '    const data = (res as any).data as any;',
    '    if (!data || data.durationMinutes === null || data.durationMinutes === undefined) {',
    '      setQuizSession(null);',
    '      return;',
    '    }',
    '    const remaining = Number(data.remainingSeconds ?? 0);',
    '    setQuizSession({ endsAt: String(data.endsAt || ""), remainingSeconds: remaining, expired: remaining <= 0 });',
    '  }',
    '',
  ].join('\n');

  c = c.slice(0, idx) + insert + c.slice(idx);
}

// openQuiz: clear session + start if duration_minutes
if (!c.includes('startQuizSession(quizId)')) {
  c = c.replace(
    '      setQuizAnswers({});\n      setQuizResult(null);',
    '      setQuizAnswers({});\n      setQuizResult(null);\n      setQuizSession(null);\n\n      const dm = (data?.quiz as any)?.duration_minutes;\n      if (esAlumno && dm !== null && dm !== undefined) {\n        await startQuizSession(quizId);\n      }'
  );
}

// Add ticking effect (insert before submitQuizNow)
if (!c.includes('setInterval')) {
  const marker = '  const submitQuizNow = async () => {';
  const idx = c.indexOf(marker);
  if (idx === -1) throw new Error('No encontre submitQuizNow');

  const insert = [
    '  useEffect(() => {',
    '    if (!activeQuizId || !quizSession?.endsAt) return;',
    '    const ends = new Date(quizSession.endsAt).getTime();',
    '    if (!Number.isFinite(ends)) return;',
    '',
    '    const tick = () => {',
    '      const remaining = Math.max(0, Math.floor((ends - Date.now()) / 1000));',
    '      setQuizSession((prev) => (prev ? { ...prev, remainingSeconds: remaining, expired: remaining <= 0 } : prev));',
    '    };',
    '',
    '    tick();',
    '    const id = window.setInterval(tick, 1000);',
    '    return () => window.clearInterval(id);',
    '  }, [activeQuizId, quizSession?.endsAt]);',
    '',
  ].join('\n');

  c = c.slice(0, idx) + insert + c.slice(idx);
}

// submitQuizNow: block if expired
if (!c.includes('Tiempo finalizado')) {
  c = c.replace(
    '    setSendingQuiz(true);',
    '    if (quizSession?.expired) {\n      toast({ title: "Tiempo finalizado", description: "El quiz se bloqueó porque el tiempo llegó a 0.", variant: "error" });\n      return;\n    }\n\n    setSendingQuiz(true);'
  );
}

// Back to list clears session
c = c.replace(
  'onClick={() => { setActiveAssignmentId(null); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); }}',
  'onClick={() => { setActiveAssignmentId(null); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); setQuizSession(null); }}'
);

// UI: show timer badge in quiz detail header
if (!c.includes('Tiempo restante:')) {
  c = c.replace(
    '{quizDetail.quiz.due_at && (\n                            <div className="mt-2 text-sm text-gray-600">Cierra: {new Date(quizDetail.quiz.due_at).toLocaleString()}</div>\n                          )}',
    '{quizDetail.quiz.due_at && (\n                            <div className="mt-2 text-sm text-gray-600">Cierra: {new Date(quizDetail.quiz.due_at).toLocaleString()}</div>\n                          )}\n                          {quizSession ? (\n                            <div className={classNames(\n                              "mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-extrabold ring-1",\n                              quizSession.expired ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-blue-50 text-blue-700 ring-blue-100"\n                            )}>\n                              <span>Tiempo restante:</span>\n                              <span className="tabular-nums">{formatRemaining(quizSession.remainingSeconds)}</span>\n                            </div>\n                          ) : null}'
  );
}

// Disable submit button when expired
c = c.replace(
  'disabled={sendingQuiz || Boolean(quizResult)}',
  'disabled={sendingQuiz || Boolean(quizResult) || Boolean(quizSession?.expired)}'
);

// Expired hint block
if (!c.includes('El quiz se bloqueó automáticamente')) {
  c = c.replace(
    '{quizResult ? (',
    '{quizSession?.expired ? (\n                        <div className="mt-6 rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-4">\n                          <div className="text-sm font-extrabold text-rose-900">El tiempo ha finalizado</div>\n                          <div className="mt-1 text-sm text-rose-900/90">El quiz se bloqueó automáticamente. Si tienes intentos disponibles, puedes intentar nuevamente.</div>\n                        </div>\n                      ) : null}\n\n                      {quizResult ? ('
  );
}

// Fix encoding artifacts
c = c.replaceAll('Evaluaciones automÃ¡ticas', 'Evaluaciones automáticas');
c = c.replaceAll('calificaciÃ³n', 'calificación');
c = c.replaceAll('mayÃºsculas/minÃºsculas', 'mayúsculas/minúsculas');

fs.writeFileSync(p, c, 'utf8');
console.log('OK patched', p);
