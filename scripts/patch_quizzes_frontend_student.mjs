import fs from 'fs';

const file = 'client/src/pages/CourseRoomPage.tsx';
let s = fs.readFileSync(file, 'utf8');

if (s.includes('type Quiz =')) {
  console.log('student quiz ui already patched');
  process.exit(0);
}

const assignmentTypeBlock = /type Assignment = \{[\s\S]*?\};\r?\n\r?\n/;
const match = s.match(assignmentTypeBlock);
if (!match) {
  console.error('Assignment type block not found');
  process.exit(1);
}

const quizTypes = "type Quiz = {\n" +
"  id: number;\n" +
"  title: string;\n" +
"  description?: string | null;\n" +
"  due_at?: string | null;\n" +
"  points?: number | null;\n" +
"  attempts_limit?: number | null;\n" +
"  my_attempts?: number | null;\n" +
"  my_best_score?: number | null;\n" +
"  my_max_score?: number | null;\n" +
"};\n\n" +
"type QuizQuestion = {\n" +
"  id: number;\n" +
"  quiz_id: number;\n" +
"  qtype: 'short_answer' | 'true_false' | 'multiple_choice';\n" +
"  prompt: string;\n" +
"  points?: number | null;\n" +
"  correct_text?: string | null;\n" +
"  correct_bool?: number | null;\n" +
"};\n\n" +
"type QuizOption = {\n" +
"  id: number;\n" +
"  question_id: number;\n" +
"  opt_text: string;\n" +
"  is_correct?: number;\n" +
"};\n\n";

s = s.replace(assignmentTypeBlock, match[0] + quizTypes);

s = s.replace(
  /const \[tareas, setTareas\] = useState<Assignment\[]>\(\[]\);\r?\n/,
  (m) =>
    m +
    '  const [quizzes, setQuizzes] = useState<Quiz[]>([]);\n' +
    '  const [activeQuizId, setActiveQuizId] = useState<number | null>(null);\n' +
    '  const [quizDetail, setQuizDetail] = useState<{ quiz: Quiz; questions: QuizQuestion[]; options: QuizOption[] } | null>(null);\n' +
    '  const [quizAnswers, setQuizAnswers] = useState<Record<number, any>>({});\n' +
    '  const [sendingQuiz, setSendingQuiz] = useState(false);\n' +
    '  const [quizResult, setQuizResult] = useState<{ score: number; maxScore: number; attemptsLeft: number | null } | null>(null);\n'
);

s = s.replace(
  /const \[rinfo, a, m, t, d\] = await Promise\.all\(\[([\s\S]*?)\]\);/m,
  (full, inner) => {
    if (full.includes('qz')) return full;
    const updatedInner = inner.replace(
      '        apiRequest(`/api/courses/${courseId}/assignments`),',
      '        apiRequest(`/api/courses/${courseId}/assignments`),\n        apiRequest(`/api/courses/${courseId}/quizzes`),'
    );
    return 'const [rinfo, a, m, t, qz, d] = await Promise.all([' + updatedInner + ']);';
  }
);

s = s.replace(
  /setTareas\(Array\.isArray\(t\.data\) \? \(t\.data as Assignment\[]\) : \[]\);\r?\n/,
  (m) => m + '      setQuizzes(Array.isArray((qz as any).data) ? ((qz as any).data as Quiz[]) : []);\n'
);

if (!s.includes('const submittingRef = useRef<Set<number>>(new Set());')) {
  console.error('submittingRef anchor not found');
  process.exit(1);
}

s = s.replace('const submittingRef = useRef<Set<number>>(new Set());\n', (m) => m + `

  const openQuiz = async (quizId: number) => {
    try {
      setError("");
      setLoading(true);
      const res = await apiRequest("/api/quizzes/" + quizId);
      const data = (res as any).data as any;
      setQuizDetail(data);
      setActiveQuizId(quizId);
      setActiveAssignmentId(null);
      setQuizAnswers({});
      setQuizResult(null);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo abrir el quiz", description: body?.message || "Error", variant: "error" });
      } else {
        toast({ title: "No se pudo abrir el quiz", description: "Error", variant: "error" });
      }
    } finally {
      setLoading(false);
    }
  };

  const submitQuizNow = async () => {
    if (!activeQuizId || !quizDetail) return;
    if (sendingQuiz) return;

    setSendingQuiz(true);
    try {
      const questions = quizDetail.questions || [];
      const answers = questions.map((q) => {
        const a = quizAnswers[q.id] || {};
        return {
          question_id: q.id,
          answer_text: a.answer_text,
          answer_bool: a.answer_bool,
          selected_option_id: a.selected_option_id,
        };
      });

      const res = await apiRequest("/api/quizzes/" + activeQuizId + "/submissions", {
        method: "POST",
        body: { answers },
      });

      const data = (res as any).data as any;
      const sc = Number(data?.score || 0);
      const mx = Number(data?.maxScore || 0);
      setQuizResult({ score: sc, maxScore: mx, attemptsLeft: data?.attemptsLeft ?? null });

      toast({ title: "Quiz enviado", description: "Puntaje: " + sc + " / " + mx, variant: "success" });

      try {
        const qz = await apiRequest("/api/courses/" + courseId + "/quizzes");
        setQuizzes(Array.isArray((qz as any).data) ? ((qz as any).data as Quiz[]) : []);
      } catch {
        // ignore
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo enviar", description: body?.message || "Error", variant: "error" });
      } else {
        toast({ title: "No se pudo enviar", description: "Error", variant: "error" });
      }
    } finally {
      setSendingQuiz(false);
    }
  };
`);

s = s.replace('{activeAssignmentId && (', '{(activeAssignmentId || activeQuizId) && (');

s = s.replace(
  'onClick={() => setActiveAssignmentId(null)}',
  'onClick={() => { setActiveAssignmentId(null); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); }}'
);

s = s.replace('!activeAssignmentId ? (', '!activeAssignmentId && !activeQuizId ? (');

const tareasStart = s.indexOf('tab === "tareas"');
const insertNeedle = '            ) : (';
const insertPos = s.indexOf(insertNeedle, tareasStart);
if (insertPos === -1) {
  console.error('insert position not found');
  process.exit(1);
}

const quizzesCard = "\n\n              <div className=\"bg-white border border-gray-100 rounded-2xl shadow-sm\">\n" +
"                <div className=\"p-5 border-b border-gray-100 flex items-center justify-between gap-3\">\n" +
"                  <div>\n" +
"                    <div className=\"text-sm font-extrabold text-gray-900\">Quizzes</div>\n" +
"                    <div className=\"mt-1 text-xs text-gray-600\">Evaluaciones automáticas con calificación inmediata.</div>\n" +
"                  </div>\n" +
"                </div>\n" +
"                <div className=\"divide-y divide-gray-100\">\n" +
"                  {quizzes.map((q) => {\n" +
"                    const attempts = Number((q as any).my_attempts || 0);\n" +
"                    const best = (q as any).my_best_score;\n" +
"                    const max = (q as any).my_max_score;\n" +
"                    return (\n" +
"                      <button\n" +
"                        key={q.id}\n" +
"                        className=\"w-full text-left p-5 hover:bg-gray-50 transition\"\n" +
"                        onClick={() => openQuiz(q.id)}\n" +
"                      >\n" +
"                        <div className=\"flex items-start justify-between gap-4\">\n" +
"                          <div className=\"min-w-0\">\n" +
"                            <div className=\"flex items-center gap-2\">\n" +
"                              <div className=\"text-gray-900 font-extrabold tracking-tight truncate\">{q.title}</div>\n" +
"                              <span className=\"inline-flex items-center rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 px-2 py-0.5 text-[11px] font-extrabold\">Quiz</span>\n" +
"                            </div>\n" +
"                            {q.description && <div className=\"mt-1 text-sm text-gray-600 line-clamp-2 whitespace-pre-wrap\">{q.description}</div>}\n" +
"                            {q.due_at && <div className=\"mt-1 text-xs text-gray-500\">Cierra: {new Date(q.due_at).toLocaleString()}</div>}\n" +
"                          </div>\n" +
"                          <div className=\"shrink-0 text-right\">\n" +
"                            <div className=\"text-xs text-gray-500\">Puntos</div>\n" +
"                            <div className=\"text-sm font-extrabold text-gray-900\">{q.points ?? '-'} </div>\n" +
"                            <div className=\"mt-2 text-xs text-gray-500\">Intentos: {q.attempts_limit ? (attempts + '/' + q.attempts_limit) : (attempts + '/∞')}</div>\n" +
"                            {best !== null && best !== undefined && max !== null && max !== undefined ? (\n" +
"                              <div className=\"text-xs font-semibold text-gray-700\">Mejor: {Number(best)} / {Number(max)}</div>\n" +
"                            ) : null}\n" +
"                          </div>\n" +
"                        </div>\n" +
"                      </button>\n" +
"                    );\n" +
"                  })}\n" +
"                  {quizzes.length === 0 && <div className=\"p-6 text-gray-600\">Sin quizzes.</div>}\n" +
"                </div>\n" +
"              </div>\n";

s = s.slice(0, insertPos) + quizzesCard + s.slice(insertPos);

s = s.replace(
  ') : (\n              <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">',
  ') : activeAssignmentId ? (\n              <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">'
);

const closeNeedle = '            )}';
const nextTab = s.indexOf('tab === "calificaciones"', tareasStart);
const closeIdx = s.indexOf(closeNeedle, tareasStart);
if (closeIdx === -1 || (nextTab !== -1 && closeIdx > nextTab)) {
  console.error('could not locate tareas conditional close');
  process.exit(1);
}

const quizBranch = `
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
                <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">
                  {quizDetail ? (
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Detalle de quiz</div>
                          <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">{quizDetail.quiz.title}</h3>
                          {quizDetail.quiz.due_at && (
                            <div className="mt-2 text-sm text-gray-600">Cierra: {new Date(quizDetail.quiz.due_at).toLocaleString()}</div>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-gray-500">Puntos</div>
                          <div className="text-lg font-extrabold text-gray-900">{quizDetail.quiz.points ?? '-'}</div>
                        </div>
                      </div>

                      {quizDetail.quiz.description && (
                        <div className="mt-4 text-sm text-gray-700 whitespace-pre-wrap">{quizDetail.quiz.description}</div>
                      )}

                      <div className="mt-6 space-y-5">
                        {(quizDetail.questions || []).map((q, idx) => {
                          const opts = (quizDetail.options || []).filter((o) => o.question_id === q.id);
                          const a = quizAnswers[q.id] || {};
                          return (
                            <div key={q.id} className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-xs text-gray-500">Pregunta {idx + 1}</div>
                                  <div className="mt-1 text-sm font-extrabold text-gray-900 whitespace-pre-wrap">{q.prompt}</div>
                                </div>
                                <div className="shrink-0 text-right">
                                  <div className="text-xs text-gray-500">Puntos</div>
                                  <div className="text-sm font-extrabold text-gray-900">{q.points ?? 1}</div>
                                </div>
                              </div>

                              {q.qtype === 'true_false' && (
                                <div className="mt-4 flex gap-2">
                                  {[{ v: 1, t: 'Verdadero' }, { v: 0, t: 'Falso' }].map((x) => (
                                    <button
                                      key={x.v}
                                      type="button"
                                      className={classNames(
                                        'px-4 py-2 rounded-xl font-extrabold ring-1 transition',
                                        a.answer_bool === x.v ? 'bg-blue-600 text-white ring-blue-600' : 'bg-white text-gray-900 ring-gray-200 hover:bg-gray-50'
                                      )}
                                      onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: { ...a, answer_bool: x.v } }))}
                                    >
                                      {x.t}
                                    </button>
                                  ))}
                                </div>
                              )}

                              {q.qtype === 'multiple_choice' && (
                                <div className="mt-4 space-y-2">
                                  {opts.map((o) => (
                                    <label key={o.id} className="flex items-center gap-3 rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                                      <input
                                        type="radio"
                                        name={"q-" + q.id}
                                        checked={Number(a.selected_option_id) === Number(o.id)}
                                        onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: { ...a, selected_option_id: o.id } }))}
                                      />
                                      <div className="text-sm text-gray-800">{o.opt_text}</div>
                                    </label>
                                  ))}
                                </div>
                              )}

                              {q.qtype === 'short_answer' && (
                                <div className="mt-4">
                                  <input
                                    type="text"
                                    className="w-full border border-gray-200 rounded-xl p-3 text-sm"
                                    placeholder="Escribe tu respuesta..."
                                    value={a.answer_text || ''}
                                    onChange={(e) => setQuizAnswers((prev) => ({ ...prev, [q.id]: { ...a, answer_text: e.target.value } }))}
                                  />
                                  <div className="mt-2 text-xs text-gray-500">Se valida por similitud (no importa mayúsculas/minúsculas).</div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {quizResult ? (
                        <div className="mt-6 rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-4">
                          <div className="text-sm font-extrabold text-emerald-900">Resultado</div>
                          <div className="mt-1 text-sm text-emerald-900">Puntaje: {quizResult.score} / {quizResult.maxScore}</div>
                          <div className="mt-1 text-xs text-emerald-900/80">
                            {quizResult.attemptsLeft === null ? 'Intentos: ilimitados' : 'Intentos restantes: ' + quizResult.attemptsLeft}
                          </div>
                        </div>
                      ) : null}

                      <div className="mt-6 flex flex-col sm:flex-row gap-2 sm:justify-end">
                        {quizResult && (quizResult.attemptsLeft === null || Number(quizResult.attemptsLeft) > 0) ? (
                          <button
                            type="button"
                            className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                            disabled={sendingQuiz}
                            onClick={() => {
                              setQuizAnswers({});
                              setQuizResult(null);
                              toast({ title: 'Nuevo intento', description: 'Puedes responder y enviar nuevamente.', variant: 'info' });
                            }}
                          >
                            Intentar nuevamente
                          </button>
                        ) : null}

                        <button
                          type="button"
                          className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-50"
                          disabled={sendingQuiz || Boolean(quizResult)}
                          onClick={submitQuizNow}
                        >
                          {sendingQuiz ? 'Enviando...' : quizResult ? 'Enviado' : 'Enviar quiz'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-600">Cargando quiz...</div>
                  )}
                </div>

                <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">
                  <div className="text-sm font-extrabold text-gray-900">Consejos</div>
                  <div className="mt-2 text-sm text-gray-600">Responde con calma. Si te equivocas, puedes intentar de nuevo si hay intentos disponibles.</div>
                  <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-xs text-gray-600">La calificación es automática y se basa en la respuesta del maestro.</div>
                </div>
              </div>
`;

s = s.slice(0, closeIdx) + quizBranch + "\n" + s.slice(closeIdx);

fs.writeFileSync(file, s, 'utf8');
console.log('patched', file);
