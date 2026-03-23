import fs from 'fs';

const file = 'client/src/pages/CourseRoomPage.tsx';
let lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);

// 1) Remove the misplaced quiz detail block in header area.
const startNeedle = '            ) : (';
const nextNeedle = '            {!activeAssignmentId && !activeQuizId ? (';
let startBad = -1;
let endBad = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes(startNeedle) && lines[i + 1]?.includes('grid grid-cols-1 lg:grid-cols-[1fr_360px]')) {
    // ensure we're in the tasks header area: a few lines above contains 'Volver a la lista'
    const window = lines.slice(Math.max(0, i - 10), i + 1).join('\n');
    if (window.includes('Volver a la lista')) {
      startBad = i;
      break;
    }
  }
}
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes(nextNeedle)) {
    endBad = i - 1;
    break;
  }
}
if (startBad !== -1 && endBad !== -1 && endBad > startBad) {
  lines.splice(startBad, endBad - startBad + 1);
}

// 2) After the back button </button>, add missing closures if not present.
let btnCloseIdx = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('</button>') && lines[i - 1]?.includes('Volver a la lista')) {
    btnCloseIdx = i;
    break;
  }
}
if (btnCloseIdx === -1) {
  console.error('could not find back button close');
  process.exit(1);
}

// Find where the list conditional starts.
let listStartIdx = -1;
for (let i = btnCloseIdx; i < lines.length; i++) {
  if (lines[i].includes(nextNeedle)) {
    listStartIdx = i;
    break;
  }
}
if (listStartIdx === -1) {
  console.error('could not find list conditional start');
  process.exit(1);
}

// Ensure closures exist between btnCloseIdx and listStartIdx.
const between = lines.slice(btnCloseIdx + 1, listStartIdx).join('\n');
if (!between.includes(')}') && !between.includes('                )}')) {
  const insert = [
    '                )}',
    '              </div>',
    '            </div>',
    '',
  ];
  lines.splice(btnCloseIdx + 1, 0, ...insert);
  // adjust listStartIdx
  listStartIdx += insert.length;
}

// 3) Wrap list branch cards in a grid container.
// Insert opening wrapper right after the "? (" line.
if (lines[listStartIdx + 1]?.includes('<div className="bg-white')) {
  lines.splice(listStartIdx + 1, 0, '              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">');
  // Find the end of quizzes card in list branch (the line that is exactly '              </div>' of quizzes card is before ') :')
}

// Find the line where list branch ends: the first line that starts with '            ) :'
let listEndIdx = -1;
for (let i = listStartIdx; i < lines.length; i++) {
  if (lines[i].trim() === ') : (' || lines[i].includes(') : (')) {
    listEndIdx = i;
    break;
  }
}
if (listEndIdx === -1) {
  console.error('could not find list branch end');
  process.exit(1);
}

// Insert closing wrapper before listEndIdx, but only if not already present.
const beforeEnd = lines.slice(Math.max(0, listEndIdx - 10), listEndIdx).join('\n');
if (!beforeEnd.includes('</div>') || !beforeEnd.includes('xl:grid-cols-2')) {
  // try to close the wrapper regardless
  lines.splice(listEndIdx, 0, '              </div>', '');
  listEndIdx += 2;
}

// 4) Make detail conditional nested: ") : (" -> ") : activeAssignmentId ? ("
lines[listEndIdx] = lines[listEndIdx].replace(') : (', ') : activeAssignmentId ? (');

// 5) Insert quiz detail else branch before the conditional closes.
// Find the line with "            )}" that closes the tareas conditional.
let closeIdx = -1;
for (let i = listEndIdx; i < lines.length; i++) {
  if (lines[i].trim() === ')}' && lines[i - 1]?.includes('</div>')) {
    // this is likely the tasks conditional close (not the whole component)
    // confirm within next few lines there is "tab === \"calificaciones\""
    const lookahead = lines.slice(i, i + 10).join('\n');
    if (lookahead.includes('tab === "calificaciones"')) {
      closeIdx = i;
      break;
    }
  }
}
if (closeIdx === -1) {
  console.error('could not locate tareas close');
  process.exit(1);
}

const quizElseBranch = [
  '            ) : (',
  '              <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">',
  '                <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">',
  '                  {quizDetail ? (',
  '                    <div>',
  '                      <div className="flex items-start justify-between gap-4">',
  '                        <div>',
  '                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Detalle de quiz</div>',
  '                          <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">{quizDetail.quiz.title}</h3>',
  '                          {quizDetail.quiz.due_at && (',
  '                            <div className="mt-2 text-sm text-gray-600">Cierra: {new Date(quizDetail.quiz.due_at).toLocaleString()}</div>',
  '                          )}',
  '                        </div>',
  '                        <div className="text-right">',
  '                          <div className="text-xs text-gray-500">Puntos</div>',
  '                          <div className="text-lg font-extrabold text-gray-900">{quizDetail.quiz.points ?? "-"}</div>',
  '                        </div>',
  '                      </div>',
  '',
  '                      {quizDetail.quiz.description && (',
  '                        <div className="mt-4 text-sm text-gray-700 whitespace-pre-wrap">{quizDetail.quiz.description}</div>',
  '                      )}',
  '',
  '                      <div className="mt-6 space-y-5">',
  '                        {(quizDetail.questions || []).map((q, idx) => {',
  '                          const opts = (quizDetail.options || []).filter((o) => o.question_id === q.id);',
  '                          const a = quizAnswers[q.id] || {};',
  '                          return (',
  '                            <div key={q.id} className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">',
  '                              <div className="flex items-start justify-between gap-3">',
  '                                <div className="min-w-0">',
  '                                  <div className="text-xs text-gray-500">Pregunta {idx + 1}</div>',
  '                                  <div className="mt-1 text-sm font-extrabold text-gray-900 whitespace-pre-wrap">{q.prompt}</div>',
  '                                </div>',
  '                                <div className="shrink-0 text-right">',
  '                                  <div className="text-xs text-gray-500">Puntos</div>',
  '                                  <div className="text-sm font-extrabold text-gray-900">{q.points ?? 1}</div>',
  '                                </div>',
  '                              </div>',
  '',
  '                              {q.qtype === "true_false" && (',
  '                                <div className="mt-4 flex gap-2">',
  '                                  {[{ v: 1, t: "Verdadero" }, { v: 0, t: "Falso" }].map((x) => (',
  '                                    <button',
  '                                      key={x.v}',
  '                                      type="button"',
  '                                      className={classNames(',
  '                                        "px-4 py-2 rounded-xl font-extrabold ring-1 transition",',
  '                                        a.answer_bool === x.v ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-gray-900 ring-gray-200 hover:bg-gray-50"',
  '                                      )}',
  '                                      onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: { ...a, answer_bool: x.v } }))}',
  '                                    >',
  '                                      {x.t}',
  '                                    </button>',
  '                                  ))}',
  '                                </div>',
  '                              )}',
  '',
  '                              {q.qtype === "multiple_choice" && (',
  '                                <div className="mt-4 space-y-2">',
  '                                  {opts.map((o) => (',
  '                                    <label key={o.id} className="flex items-center gap-3 rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2 hover:bg-gray-50 cursor-pointer">',
  '                                      <input',
  '                                        type="radio"',
  '                                        name={"q-" + q.id}',
  '                                        checked={Number(a.selected_option_id) === Number(o.id)}',
  '                                        onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: { ...a, selected_option_id: o.id } }))}',
  '                                      />',
  '                                      <div className="text-sm text-gray-800">{o.opt_text}</div>',
  '                                    </label>',
  '                                  ))}',
  '                                </div>',
  '                              )}',
  '',
  '                              {q.qtype === "short_answer" && (',
  '                                <div className="mt-4">',
  '                                  <input',
  '                                    type="text"',
  '                                    className="w-full border border-gray-200 rounded-xl p-3 text-sm"',
  '                                    placeholder="Escribe tu respuesta..."',
  '                                    value={a.answer_text || ""}',
  '                                    onChange={(e) => setQuizAnswers((prev) => ({ ...prev, [q.id]: { ...a, answer_text: e.target.value } }))}',
  '                                  />',
  '                                  <div className="mt-2 text-xs text-gray-500">Se valida por similitud (no importa mayúsculas/minúsculas).</div>',
  '                                </div>',
  '                              )}',
  '                            </div>',
  '                          );',
  '                        })}',
  '                      </div>',
  '',
  '                      {quizResult ? (',
  '                        <div className="mt-6 rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-4">',
  '                          <div className="text-sm font-extrabold text-emerald-900">Resultado</div>',
  '                          <div className="mt-1 text-sm text-emerald-900">Puntaje: {quizResult.score} / {quizResult.maxScore}</div>',
  '                          <div className="mt-1 text-xs text-emerald-900/80">',
  '                            {quizResult.attemptsLeft === null ? "Intentos: ilimitados" : "Intentos restantes: " + quizResult.attemptsLeft}',
  '                          </div>',
  '                        </div>',
  '                      ) : null}',
  '',
  '                      <div className="mt-6 flex flex-col sm:flex-row gap-2 sm:justify-end">',
  '                        {quizResult && (quizResult.attemptsLeft === null || Number(quizResult.attemptsLeft) > 0) ? (',
  '                          <button',
  '                            type="button"',
  '                            className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"',
  '                            disabled={sendingQuiz}',
  '                            onClick={() => { setQuizAnswers({}); setQuizResult(null); toast({ title: "Nuevo intento", description: "Puedes responder y enviar nuevamente.", variant: "info" }); }}',
  '                          >',
  '                            Intentar nuevamente',
  '                          </button>',
  '                        ) : null}',
  '',
  '                        <button',
  '                          type="button"',
  '                          className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-50"',
  '                          disabled={sendingQuiz || Boolean(quizResult)}',
  '                          onClick={submitQuizNow}',
  '                        >',
  '                          {sendingQuiz ? "Enviando..." : quizResult ? "Enviado" : "Enviar quiz"}',
  '                        </button>',
  '                      </div>',
  '                    </div>',
  '                  ) : (',
  '                    <div className="text-gray-600">Cargando quiz...</div>',
  '                  )}',
  '                </div>',
  '',
  '                <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">',
  '                  <div className="text-sm font-extrabold text-gray-900">Consejos</div>',
  '                  <div className="mt-2 text-sm text-gray-600">Responde con calma. Si te equivocas, puedes intentar de nuevo si hay intentos disponibles.</div>',
  '                  <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-xs text-gray-600">La calificación es automática y se basa en la respuesta del maestro.</div>',
  '                </div>',
  '              </div>',
];

// Insert else branch only if not already present
const already = lines.slice(Math.max(0, closeIdx - 120), closeIdx).join('\n').includes('Detalle de quiz');
if (!already) {
  lines.splice(closeIdx, 0, ...quizElseBranch);
}

fs.writeFileSync(file, lines.join('\n'), 'utf8');
console.log('fixed tareas quiz layout', file);
