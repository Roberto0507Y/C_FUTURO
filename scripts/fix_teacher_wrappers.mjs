import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/TeacherCourseRoomPage.tsx");
const raw = fs.readFileSync(file, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let lines = raw.replace(/\r\n/g, "\n").split("\n");

function nextNonEmpty(idx) {
  let i = idx;
  while (i < lines.length && lines[i].trim() === "") i++;
  return i;
}

function findBlock(openNeedle, wrapperNeedle) {
  const openIdx = lines.findIndex((l) => l.includes(openNeedle));
  if (openIdx === -1) throw new Error("No encontre apertura: " + openNeedle);
  const wrapperIdx = lines.findIndex((l, i) => i > openIdx && l.includes(wrapperNeedle));
  if (wrapperIdx === -1) throw new Error("No encontre wrapper: " + wrapperNeedle);

  let closeIdx = -1;
  for (let i = wrapperIdx; i < lines.length; i++) {
    if (lines[i].trim() !== ")}") continue;
    const n = nextNonEmpty(i + 1);
    if (n < lines.length && lines[n].trim() === "</div>") {
      closeIdx = i;
      break;
    }
  }
  if (closeIdx === -1) throw new Error("No encontre cierre ') }' del bloque: " + openNeedle);

  return { openIdx, wrapperIdx, closeIdx };
}

function fixWrapper(openNeedle) {
  const wrapperNeedle = '<div className="mt-7 space-y-6">';
  const { wrapperIdx, closeIdx } = findBlock(openNeedle, wrapperNeedle);
  const indent = lines[wrapperIdx].match(/^\s*/)?.[0] ?? "";

  // 1) remove stray fragments within range
  for (let i = closeIdx - 1; i > wrapperIdx; i--) {
    if (lines[i].trim() === "</>") lines.splice(i, 1);
  }

  // recompute close after splices
  const again = findBlock(openNeedle, wrapperNeedle);
  let w = again.wrapperIdx;
  let c = again.closeIdx;

  // 2) remove any wrapper-closing </div> that appears at wrapper indent but is placed before the real close.
  // We keep exactly one wrapper close right before c.
  for (let i = c - 1; i > w; i--) {
    if (lines[i] === indent + "</div>") {
      // if it's not immediately before c, remove it
      const n = nextNonEmpty(i + 1);
      if (n !== c) {
        lines.splice(i, 1);
      }
    }
  }

  // recompute again
  const again2 = findBlock(openNeedle, wrapperNeedle);
  w = again2.wrapperIdx;
  c = again2.closeIdx;

  // 3) ensure wrapper close exists immediately before c
  let prev = c - 1;
  while (prev > w && lines[prev].trim() === "") prev--;
  if (lines[prev] !== indent + "</div>") {
    lines.splice(c, 0, indent + "</div>");
  }
}

try {
  fixWrapper("{assignmentCreateOpen && (");
  fixWrapper("{quizCreateOpen && (");
} catch (e) {
  console.error("[wrap-fix]", e?.message || e);
  process.exit(1);
}

fs.writeFileSync(file, lines.join("\n").replace(/\n/g, eol), "utf8");
console.log("[wrap-fix] wrappers corregidos");
