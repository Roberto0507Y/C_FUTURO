import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/TeacherCourseRoomPage.tsx");
const raw = fs.readFileSync(file, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let lines = raw.replace(/\r\n/g, "\n").split("\n");

function findBlock(openNeedle) {
  const openIdx = lines.findIndex((l) => l.includes(openNeedle));
  if (openIdx === -1) throw new Error("No encontre apertura: " + openNeedle);

  // Find the correct close ') }' for this conditional.
  let closeIdx = -1;
  for (let i = openIdx + 1; i < lines.length; i++) {
    if (lines[i].trim() !== ")}") continue;

    // Heuristic: close of the conditional is followed soon by a closing </div> of the card.
    // Also the line before is usually a </div>.
    let prev = i - 1;
    while (prev > openIdx && lines[prev].trim() === "") prev--;
    let next = i + 1;
    while (next < lines.length && lines[next].trim() === "") next++;

    if (prev > openIdx && lines[prev].trim() === "</div>" && next < lines.length && lines[next].trim() === "</div>") {
      closeIdx = i;
      break;
    }
  }

  if (closeIdx === -1) {
    // Fallback: first ') }' after open
    closeIdx = lines.findIndex((l, idx) => idx > openIdx && l.trim() === ")}");
  }
  if (closeIdx === -1) throw new Error("No encontre cierre para: " + openNeedle);
  return { openIdx, closeIdx };
}

function normalizeFragment(openNeedle) {
  const { openIdx, closeIdx } = findBlock(openNeedle);

  // Remove any stray fragment open/close lines inside the block (except the first open and the last close we'll set).
  for (let i = closeIdx - 1; i > openIdx; i--) {
    const t = lines[i].trim();
    if (t === "<>" || t === "</>") {
      lines.splice(i, 1);
    }
  }

  // Recompute close index because we may have spliced.
  const again = findBlock(openNeedle);
  let o = again.openIdx;
  let c = again.closeIdx;

  // Insert fragment open right after the open line.
  let insertOpenAt = o + 1;
  while (insertOpenAt < lines.length && lines[insertOpenAt].trim() === "") insertOpenAt++;
  const indent = (lines[insertOpenAt]?.match(/^\s*/)?.[0]) ?? (lines[o].match(/^\s*/)?.[0] ?? "");
  lines.splice(insertOpenAt, 0, indent + "<>");

  // Recompute indices again.
  const again2 = findBlock(openNeedle);
  o = again2.openIdx;
  c = again2.closeIdx;

  // Insert fragment close right before the close line.
  let insertCloseAt = c;
  let prev = insertCloseAt - 1;
  while (prev > o && lines[prev].trim() === "") prev--;
  if (lines[prev].trim() !== "</>") {
    lines.splice(insertCloseAt, 0, indent + "</>");
  }
}

try {
  normalizeFragment("{assignmentCreateOpen && (");
  normalizeFragment("{quizCreateOpen && (");
} catch (e) {
  console.error("[fix2]", e?.message || e);
  process.exit(1);
}

fs.writeFileSync(file, lines.join("\n").replace(/\n/g, eol), "utf8");
console.log("[fix2] fragments normalizados");
