import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/TeacherCourseRoomPage.tsx");
const raw = fs.readFileSync(file, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let lines = raw.replace(/\r\n/g, "\n").split("\n");

function nextNonEmpty(i) {
  while (i < lines.length && lines[i].trim() === "") i++;
  return i;
}
function prevNonEmpty(i) {
  while (i >= 0 && lines[i].trim() === "") i--;
  return i;
}

function findBlock(openNeedle, closeHint) {
  const openIdx = lines.findIndex((l) => l.includes(openNeedle));
  if (openIdx === -1) throw new Error("No encontre apertura: " + openNeedle);
  const wrapperIdx = lines.findIndex((l, i) => i > openIdx && l.includes('<div className="mt-7 space-y-6">'));
  if (wrapperIdx === -1) throw new Error("No encontre wrapper en: " + openNeedle);

  let closeIdx = -1;
  for (let i = wrapperIdx; i < lines.length; i++) {
    if (lines[i].trim() !== ")}") continue;
    const look = lines.slice(i, i + 40).join("\n");
    if (look.includes(closeHint)) { closeIdx = i; break; }
  }
  if (closeIdx === -1) throw new Error("No encontre cierre para: " + openNeedle);
  return { openIdx, wrapperIdx, closeIdx };
}

function cleanupInside(openNeedle, closeHint) {
  let { wrapperIdx, closeIdx } = findBlock(openNeedle, closeHint);

  // Remove stray fragment closes and duplicate </div> before a )}
  for (let i = closeIdx - 1; i > wrapperIdx; i--) {
    if (lines[i].trim() === "</>") {
      lines.splice(i, 1);
      continue;
    }

    if (lines[i].trim() === "</div>") {
      const p = prevNonEmpty(i - 1);
      const n = nextNonEmpty(i + 1);
      if (p >= 0 && n < lines.length && lines[p].trim() === "</div>" && lines[n].trim() === ")}") {
        lines.splice(i, 1);
      }
    }
  }

  // Recompute after splices
  ({ wrapperIdx, closeIdx } = findBlock(openNeedle, closeHint));
  const indent = lines[wrapperIdx].match(/^\s*/)?.[0] ?? "";

  // Ensure wrapper close is right before closeIdx
  const p = prevNonEmpty(closeIdx - 1);
  if (p < 0 || lines[p] !== indent + "</div>") {
    lines.splice(closeIdx, 0, indent + "</div>");
  }
}

try {
  cleanupInside("{assignmentCreateOpen && (", ">Tareas</h3>");
  cleanupInside("{quizCreateOpen && (", ">Quizzes</h3>");
} catch (e) {
  console.error("[cleanup-final]", e?.message || e);
  process.exit(1);
}

fs.writeFileSync(file, lines.join("\n").replace(/\n/g, eol), "utf8");
console.log("[cleanup-final] ok");
