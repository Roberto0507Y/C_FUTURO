import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/TeacherCourseRoomPage.tsx");
const raw = fs.readFileSync(file, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let lines = raw.replace(/\r\n/g, "\n").split("\n");

function insertFragment(openNeedle) {
  const openIdx = lines.findIndex((l) => l.includes(openNeedle));
  if (openIdx === -1) throw new Error("No encontre: " + openNeedle);

  // If the next non-empty line isn't a fragment open, insert it.
  let nextIdx = openIdx + 1;
  while (nextIdx < lines.length && lines[nextIdx].trim() === "") nextIdx++;
  if (nextIdx >= lines.length) throw new Error("EOF despues de " + openNeedle);

  const indent = (lines[nextIdx].match(/^\s*/)?.[0] ?? (lines[openIdx].match(/^\s*/)?.[0] ?? ""))
  const fragOpen = indent + "<>";
  if (lines[nextIdx].trim() !== "<>") {
    lines.splice(nextIdx, 0, fragOpen);
  }

  // Find the closing ') }' line for this block.
  let closeIdx = -1;
  for (let i = nextIdx + 1; i < lines.length; i++) {
    if (lines[i].trim() === ")}") {
      closeIdx = i;
      break;
    }
  }
  if (closeIdx === -1) throw new Error("No encontre cierre )} para " + openNeedle);

  // Ensure fragment close exists just before closeIdx.
  let prevIdx = closeIdx - 1;
  while (prevIdx > 0 && lines[prevIdx].trim() === "") prevIdx--;
  const fragClose = indent + "</>";
  if (lines[prevIdx].trim() !== "</>") {
    lines.splice(closeIdx, 0, fragClose);
  }
}

try {
  insertFragment("{assignmentCreateOpen && (");
  insertFragment("{quizCreateOpen && (");
} catch (e) {
  console.error("[fix]", e?.message || e);
  process.exit(1);
}

fs.writeFileSync(file, lines.join("\n").replace(/\n/g, eol), "utf8");
console.log("[fix] fragments insertados");
