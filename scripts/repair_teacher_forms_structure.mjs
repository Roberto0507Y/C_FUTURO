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

function findOpen(needle) {
  const idx = lines.findIndex((l) => l.includes(needle));
  if (idx === -1) throw new Error("No encontre: " + needle);
  return idx;
}

function findCloseAfter(openIdx, predicate) {
  for (let i = openIdx + 1; i < lines.length; i++) {
    if (predicate(lines[i], i)) return i;
  }
  return -1;
}

function findConditionalClose(openNeedle, closeHintNeedle) {
  const openIdx = findOpen(openNeedle);
  // prefer a close ') }' that is followed by the hint (Listado card)
  for (let i = openIdx + 1; i < lines.length; i++) {
    if (lines[i].trim() !== ")}") continue;
    const look = lines.slice(i, i + 30).join("\n");
    if (look.includes(closeHintNeedle)) return { openIdx, closeIdx: i };
  }
  // fallback: first ') }' followed by </div>
  const closeIdx = findCloseAfter(openIdx, (_l, i) => {
    if (lines[i].trim() !== ")}") return false;
    const n = nextNonEmpty(i + 1);
    return n < lines.length && lines[n].trim() === "</div>";
  });
  if (closeIdx === -1) throw new Error("No encontre cierre para: " + openNeedle);
  return { openIdx, closeIdx };
}

function findWrapperIdx(openIdx) {
  const idx = findCloseAfter(openIdx, (l) => l.includes('<div className="mt-7 space-y-6">'));
  if (idx === -1) throw new Error("No encontre wrapper mt-7 space-y-6");
  return idx;
}

function removeLinesInRange(start, end, pred) {
  for (let i = end; i >= start; i--) {
    if (pred(lines[i], i)) lines.splice(i, 1);
  }
}

function ensureTasksGridClosed() {
  const openIdx = findOpen("{assignmentCreateOpen && (");
  const wrapperIdx = findWrapperIdx(openIdx);

  const mainGridIdx = findCloseAfter(wrapperIdx, (l) => l.includes('className="grid grid-cols-1 md:grid-cols-2 gap-5"'));
  const resourcesIdx = findCloseAfter(wrapperIdx, (l) => l.includes('<div className="mt-8 rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">'));
  if (mainGridIdx === -1 || resourcesIdx === -1) return;

  // If between mainGridIdx and resourcesIdx there is no closing </div> for main grid at the right indent, insert one.
  // We expect a blank line right before resourcesIdx; insert just before resourcesIdx.
  const needed = "                </div>";
  let hasClose = false;
  for (let i = resourcesIdx - 1; i > mainGridIdx; i--) {
    if (lines[i].trim() === "</div>") {
      // heuristic: if this close has 16 spaces indent, it's likely the main grid close
      if (lines[i].startsWith("                ")) {
        hasClose = true;
        break;
      }
    }
  }
  if (!hasClose) {
    lines.splice(resourcesIdx, 0, needed);
  }
}

function fixWrapperPlacement(openNeedle, closeHintNeedle) {
  const { openIdx, closeIdx } = findConditionalClose(openNeedle, closeHintNeedle);
  const wrapperIdx = findWrapperIdx(openIdx);
  const indent = lines[wrapperIdx].match(/^\s*/)?.[0] ?? "";

  // Remove stray fragment close lines inside the conditional block
  removeLinesInRange(wrapperIdx, closeIdx - 1, (l) => l.trim() === "</>");

  // Remove any wrapper closes at wrapper indent inside the block
  removeLinesInRange(wrapperIdx, closeIdx - 1, (l) => l === indent + "</div>");

  // Recompute closeIdx because splices may have shifted it; find again
  const again = findConditionalClose(openNeedle, closeHintNeedle);
  const againWrapperIdx = findWrapperIdx(again.openIdx);
  const againIndent = lines[againWrapperIdx].match(/^\s*/)?.[0] ?? "";

  // Insert wrapper close right before the conditional close
  lines.splice(again.closeIdx, 0, againIndent + "</div>");
}

try {
  ensureTasksGridClosed();
  fixWrapperPlacement("{assignmentCreateOpen && (", ">Tareas</h3>");
  fixWrapperPlacement("{quizCreateOpen && (", ">Quizzes</h3>");
} catch (e) {
  console.error("[repair3]", e?.message || e);
  process.exit(1);
}

fs.writeFileSync(file, lines.join("\n").replace(/\n/g, eol), "utf8");
console.log("[repair3] estructura ajustada");
