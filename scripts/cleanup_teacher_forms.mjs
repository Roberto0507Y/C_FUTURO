import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/TeacherCourseRoomPage.tsx");
const raw = fs.readFileSync(file, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let src = raw.replace(/\r\n/g, "\n");

function must(cond, msg) {
  if (!cond) {
    console.error("[patch] " + msg);
    process.exitCode = 1;
  }
}

// 1) allow tab=quizzes
{
  const before = src;
  src = src.replace(
    /("materiales",\n\s+"tareas",)\n(\s+"calificar",)/,
    `$1\n      "quizzes",\n$2`
  );
  must(src !== before, "No pude insertar 'quizzes' en allowed tabs (tabFromQuery)");
}

// 2) state: assignmentCreateOpen + quizCreateOpen
{
  if (!src.includes("assignmentCreateOpen")) {
    src = src.replace(
      /const \[creatingAssignment, setCreatingAssignment\] = useState\(false\);/,
      `const [creatingAssignment, setCreatingAssignment] = useState(false);\n  const [assignmentCreateOpen, setAssignmentCreateOpen] = useState(false);`
    );
  }
  must(src.includes("assignmentCreateOpen"), "No pude agregar assignmentCreateOpen");

  if (!src.includes("quizCreateOpen")) {
    src = src.replace(
      /const \[creatingQuiz, setCreatingQuiz\] = useState\(false\);/,
      `const [creatingQuiz, setCreatingQuiz] = useState(false);\n  const [quizCreateOpen, setQuizCreateOpen] = useState(false);`
    );
  }
  must(src.includes("quizCreateOpen"), "No pude agregar quizCreateOpen");
}

// 3) close forms after successful creation
{
  if (!src.includes("setAssignmentCreateOpen(false);")) {
    src = src.replace(
      /toast\(\{ title: "Tarea creada", description: "Se publico correctamente\.", variant: "success" \}\);/,
      (m) => `${m}\n      setAssignmentCreateOpen(false);`
    );
  }
  must(src.includes("setAssignmentCreateOpen(false);"), "No pude insertar setAssignmentCreateOpen(false) tras crear tarea");

  if (!src.includes("setQuizCreateOpen(false);")) {
    src = src.replace(
      /toast\(\{ title: "Quiz creado", description: "Se publicó correctamente\.", variant: "success" \}\);/,
      (m) => `${m}\n      setQuizCreateOpen(false);`
    );
  }
  must(src.includes("setQuizCreateOpen(false);"), "No pude insertar setQuizCreateOpen(false) tras crear quiz");
}

// 4) remove duplicated quiz block that lives inside the tareas tab
{
  const lines = src.split("\n");
  let out = [];
  let skipping = false;
  let removed = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (!removed && !skipping && line.includes('<div className="mt-8 rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">')) {
      const look = lines.slice(i, i + 25).join("\n");
      if (look.includes('text-gray-500">Quizzes</div>') && look.includes('>Crear quiz</h2>')) {
        skipping = true;
        removed = true;
        continue;
      }
    }

    if (skipping) {
      if (line.includes('<div className="mt-8 rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">')) {
        const look = lines.slice(i, i + 20).join("\n");
        // stop when we reach the tareas list card
        if (look.includes('>Tareas</h3>')) {
          skipping = false;
          // fall through to keep this line
        } else {
          continue;
        }
      } else {
        continue;
      }
    }

    out.push(line);
  }

  src = out.join("\n");
  must(removed, "No pude encontrar/eliminar el bloque duplicado de Quizzes dentro de Tareas");
}

// Helpers for line-based wrapping/tweaks
function findIndexAfter(lines, startIdx, predicate) {
  for (let i = startIdx; i < lines.length; i++) if (predicate(lines[i], i)) return i;
  return -1;
}

function wrapSection(lines, startIdx, endIdx, openLine, closeLine) {
  lines.splice(startIdx, 0, openLine);
  lines.splice(endIdx + 2, 0, closeLine); // +2 because we inserted at startIdx
}

// 5) Make tareas create form collapsible (hide by default)
{
  let lines = src.split("\n");
  const tareasIdx = findIndexAfter(lines, 0, (l) => l.includes('tab === "tareas"'));
  must(tareasIdx !== -1, "No encontré el bloque tab === \"tareas\""
  );

  // replace header title + description
  {
    const titleIdx = findIndexAfter(lines, tareasIdx, (l) => l.includes(">Crear tarea</h2>"));
    must(titleIdx !== -1, "No encontré el h2 'Crear tarea' en Tareas");
    lines[titleIdx] = lines[titleIdx].replace(">Crear tarea</h2>", `>{assignmentCreateOpen ? "Crear tarea" : "Tareas"}</h2>`);

    const descIdx = findIndexAfter(lines, titleIdx, (l) => l.includes("Publica una tarea"));
    must(descIdx !== -1, "No encontré la descripción de Tareas");
    lines[descIdx] = lines[descIdx].replace(
      "Publica una tarea, adjunta recursos y define intentos y puntos.",
      `{assignmentCreateOpen ? "Publica una tarea, adjunta recursos y define intentos y puntos." : "Crea y gestiona tareas del curso."}`
    );
  }

  // replace header actions block (first occurrence in tareas)
  {
    const actionsStart = findIndexAfter(lines, tareasIdx, (l) => l.includes('sm:pt-1 sm:shrink-0 flex justify-end'));
    must(actionsStart !== -1, "No encontré el contenedor de acciones en header de Tareas");

    // Find end of that div (the first line that closes it with same indent)
    const baseIndent = lines[actionsStart].match(/^\s*/)?.[0] ?? "";
    let j = actionsStart + 1;
    for (; j < lines.length; j++) {
      if (lines[j].startsWith(baseIndent) && lines[j].trim() === "</div>") break;
    }
    must(j < lines.length, "No pude cerrar el bloque de acciones en header de Tareas");

    const replacement = [
      `${baseIndent}<div className=\"sm:pt-1 sm:shrink-0 flex justify-end gap-2\">`,
      `${baseIndent}  {assignmentCreateOpen ? (`,
      `${baseIndent}    <>`,
      `${baseIndent}      <button`,
      `${baseIndent}        type=\"button\"`,
      `${baseIndent}        disabled={creatingAssignment}`,
      `${baseIndent}        className={classNames(`,
      `${baseIndent}          \"inline-flex items-center justify-center rounded-xl px-4 py-2.5 font-extrabold ring-1 transition-all\",`,
      `${baseIndent}          creatingAssignment ? \"bg-gray-200 text-gray-500 ring-gray-200\" : \"bg-white text-gray-800 ring-gray-200 hover:bg-gray-50\"`,
      `${baseIndent}        )}`,
      `${baseIndent}        onClick={() => setAssignmentCreateOpen(false)}`,
      `${baseIndent}      >`,
      `${baseIndent}        Cancelar`,
      `${baseIndent}      </button>`,
      `${baseIndent}      <button`,
      `${baseIndent}        disabled={creatingAssignment}`,
      `${baseIndent}        className={classNames(`,
      `${baseIndent}          \"inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 transition-all\",`,
      `${baseIndent}          creatingAssignment ? \"bg-gray-200 text-gray-500 ring-gray-200\" : \"bg-blue-600 text-white ring-blue-700/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0\"`,
      `${baseIndent}        )}`,
      `${baseIndent}        onClick={createAssignment}`,
      `${baseIndent}      >`,
      `${baseIndent}        {creatingAssignment ? \"Creando...\" : \"Crear tarea\"}`,
      `${baseIndent}      </button>`,
      `${baseIndent}    </>`,
      `${baseIndent}  ) : (`,
      `${baseIndent}    <button`,
      `${baseIndent}      type=\"button\"`,
      `${baseIndent}      className=\"inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 ring-blue-700/20 bg-blue-600 text-white hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 transition-all\"`,
      `${baseIndent}      onClick={() => setAssignmentCreateOpen(true)}`,
      `${baseIndent}    >`,
      `${baseIndent}      Nueva tarea`,
      `${baseIndent}    </button>`,
      `${baseIndent}  )}`,
      `${baseIndent}</div>`,
    ];

    lines.splice(actionsStart, j - actionsStart + 1, ...replacement);
  }

  // Wrap the form content of tareas card so it's hidden unless open
  {
    const gridIdx = findIndexAfter(lines, tareasIdx, (l) => l.includes('<div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5">'));
    must(gridIdx !== -1, "No encontré el inicio del formulario de Tareas (grid)"
    );

    // find the closing line for the tareas card: "              </div>" followed soon by another card
    let closeIdx = -1;
    for (let i = gridIdx; i < lines.length; i++) {
      if (lines[i] === "              </div>") {
        const look = lines.slice(i, i + 12).join("\n");
        if (look.includes('className="mt-8 rounded-2xl') && look.includes('>Tareas</h3>')) {
          closeIdx = i;
          break;
        }
      }
    }

    // If the next card isn't tareas list (because formatting), fall back to the first card close before the tareas list header.
    if (closeIdx === -1) {
      const tareasListIdx = findIndexAfter(lines, gridIdx, (l) => l.includes(">Tareas</h3>"));
      must(tareasListIdx !== -1, "No encontré el listado de Tareas para cerrar el wrapper"
      );
      for (let i = tareasListIdx; i >= gridIdx; i--) {
        if (lines[i] === "              </div>") { closeIdx = i; break; }
      }
    }
    must(closeIdx !== -1, "No pude ubicar el cierre del card de Tareas para envolver el formulario"
    );

    const openLine = "\n                {assignmentCreateOpen && (";
    const closeLine = "                )}";

    // Insert open before gridIdx and close right before closeIdx
    lines.splice(gridIdx, 0, openLine.trimEnd());
    lines.splice(closeIdx + 1, 0, closeLine);
  }

  src = lines.join("\n");
}

// 6) Make quizzes create form collapsible in quizzes tab
{
  let lines = src.split("\n");
  const quizzesIdx = findIndexAfter(lines, 0, (l) => l.includes('tab === "quizzes"'));
  must(quizzesIdx !== -1, "No encontré el bloque tab === \"quizzes\""
  );

  // Update title and description within quizzes tab header card
  {
    const titleIdx = findIndexAfter(lines, quizzesIdx, (l) => l.includes(">Crear quiz</h2>"));
    must(titleIdx !== -1, "No encontré el h2 'Crear quiz' en Quizzes"
    );
    lines[titleIdx] = lines[titleIdx].replace(">Crear quiz</h2>", `>{quizCreateOpen ? "Crear quiz" : "Quizzes"}</h2>`);

    const descIdx = findIndexAfter(lines, titleIdx, (l) => l.includes("Configura preguntas"));
    must(descIdx !== -1, "No encontré la descripción de Quizzes");
    lines[descIdx] = lines[descIdx].replace(
      "Configura preguntas y marca la respuesta correcta. La calificación es automática.",
      `{quizCreateOpen ? "Configura preguntas y marca la respuesta correcta. La calificación es automática." : "Crea quizzes y revisa resultados."}`
    );
  }

  // Replace header actions block in quizzes tab
  {
    const actionsStart = findIndexAfter(lines, quizzesIdx, (l) => l.includes('sm:pt-1 sm:shrink-0 flex justify-end'));
    must(actionsStart !== -1, "No encontré el contenedor de acciones en header de Quizzes");

    const baseIndent = lines[actionsStart].match(/^\s*/)?.[0] ?? "";
    let j = actionsStart + 1;
    for (; j < lines.length; j++) {
      if (lines[j].startsWith(baseIndent) && lines[j].trim() === "</div>") break;
    }
    must(j < lines.length, "No pude cerrar el bloque de acciones en header de Quizzes");

    const replacement = [
      `${baseIndent}<div className=\"sm:pt-1 sm:shrink-0 flex justify-end gap-2\">`,
      `${baseIndent}  {quizCreateOpen ? (`,
      `${baseIndent}    <>`,
      `${baseIndent}      <button`,
      `${baseIndent}        type=\"button\"`,
      `${baseIndent}        disabled={creatingQuiz}`,
      `${baseIndent}        className={classNames(`,
      `${baseIndent}          \"inline-flex items-center justify-center rounded-xl px-4 py-2.5 font-extrabold ring-1 transition-all\",`,
      `${baseIndent}          creatingQuiz ? \"bg-gray-200 text-gray-500 ring-gray-200\" : \"bg-white text-gray-800 ring-gray-200 hover:bg-gray-50\"`,
      `${baseIndent}        )}`,
      `${baseIndent}        onClick={() => setQuizCreateOpen(false)}`,
      `${baseIndent}      >`,
      `${baseIndent}        Cancelar`,
      `${baseIndent}      </button>`,
      `${baseIndent}      <button`,
      `${baseIndent}        disabled={creatingQuiz}`,
      `${baseIndent}        className={classNames(`,
      `${baseIndent}          \"inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 transition-all\",`,
      `${baseIndent}          creatingQuiz ? \"bg-gray-200 text-gray-500 ring-gray-200\" : \"bg-blue-600 text-white ring-blue-700/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0\"`,
      `${baseIndent}        )}`,
      `${baseIndent}        onClick={createQuiz}`,
      `${baseIndent}      >`,
      `${baseIndent}        {creatingQuiz ? \"Creando...\" : \"Crear quiz\"}`,
      `${baseIndent}      </button>`,
      `${baseIndent}    </>`,
      `${baseIndent}  ) : (`,
      `${baseIndent}    <button`,
      `${baseIndent}      type=\"button\"`,
      `${baseIndent}      className=\"inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 ring-blue-700/20 bg-blue-600 text-white hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 transition-all\"`,
      `${baseIndent}      onClick={() => setQuizCreateOpen(true)}`,
      `${baseIndent}    >`,
      `${baseIndent}      Nuevo quiz`,
      `${baseIndent}    </button>`,
      `${baseIndent}  )}`,
      `${baseIndent}</div>`,
    ];

    lines.splice(actionsStart, j - actionsStart + 1, ...replacement);
  }

  // Wrap the form content of quizzes create card
  {
    const gridIdx = findIndexAfter(lines, quizzesIdx, (l) => l.includes('<div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5">'));
    must(gridIdx !== -1, "No encontré el inicio del formulario de Quizzes (grid)"
    );

    // find list card start for quizzes (Listado / Quizzes)
    let listCardIdx = -1;
    for (let i = gridIdx; i < lines.length; i++) {
      if (lines[i].includes('className="mt-8 rounded-2xl bg-white border border-gray-100 shadow-sm')) {
        const look = lines.slice(i, i + 15).join("\n");
        if (look.includes('>Listado</div>') && look.includes('>Quizzes</h3>')) {
          listCardIdx = i;
          break;
        }
      }
    }
    must(listCardIdx !== -1, "No encontré el inicio del listado de Quizzes para cerrar el wrapper"
    );

    lines.splice(gridIdx, 0, "\n                {quizCreateOpen && (".trimEnd());
    lines.splice(listCardIdx, 0, "                )}");
  }

  src = lines.join("\n");
}

// Final: restore EOL
src = src.replace(/\n/g, eol);
fs.writeFileSync(file, src, "utf8");
console.log("[patch] TeacherCourseRoomPage.tsx actualizado");
