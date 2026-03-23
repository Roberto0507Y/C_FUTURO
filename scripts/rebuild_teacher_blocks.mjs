import fs from "node:fs";
import path from "node:path";

const page = path.join(process.cwd(), "client/src/pages/TeacherCourseRoomPage.tsx");
const tareasTpl = fs.readFileSync(path.join(process.cwd(), "scripts/templates/teacher_tareas_block.txt"), "utf8");
const quizzesTpl = fs.readFileSync(path.join(process.cwd(), "scripts/templates/teacher_quizzes_block.txt"), "utf8");

const raw = fs.readFileSync(page, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let lines = raw.replace(/\r\n/g, "\n").split("\n");

function idxContains(needle) {
  const i = lines.findIndex((l) => l.includes(needle));
  if (i === -1) throw new Error("No encontre: " + needle);
  return i;
}

const tareasStart = idxContains('tab === "tareas"');
const quizzesStart = idxContains('tab === "quizzes"');
const calificarStart = idxContains('tab === "calificar"');
if (!(tareasStart < quizzesStart && quizzesStart < calificarStart)) throw new Error("Rangos invalidos");

const tareasLines = tareasTpl.replace(/\r\n/g, "\n").split("\n");
const quizzesLines = quizzesTpl.replace(/\r\n/g, "\n").split("\n");

lines.splice(tareasStart, quizzesStart - tareasStart, ...tareasLines);

const q2 = idxContains('tab === "quizzes"');
const c2 = idxContains('tab === "calificar"');
lines.splice(q2, c2 - q2, ...quizzesLines);

fs.writeFileSync(page, lines.join("\n").replace(/\n/g, eol), "utf8");
console.log("[rebuild] bloques de tareas/quizzes restaurados");
