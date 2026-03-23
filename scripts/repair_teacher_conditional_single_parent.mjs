import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/TeacherCourseRoomPage.tsx");
const raw = fs.readFileSync(file, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let lines = raw.replace(/\r\n/g, "\n").split("\n");

function findConditionalBlock(openNeedle) {
  const openIdx = lines.findIndex((l) => l.includes(openNeedle));
  if (openIdx === -1) throw new Error("No encontre apertura: " + openNeedle);

  for (let i = openIdx + 1; i < lines.length; i++) {
    if (lines[i].trim() !== ")}") continue;
    // close of conditional should be followed by closing div of card
    let next = i + 1;
    while (next < lines.length && lines[next].trim() === "") next++;
    if (next < lines.length && lines[next].trim() === "</div>") {
      return { openIdx, closeIdx: i };
    }
  }

  throw new Error("No encontre cierre para: " + openNeedle);
}

function fixToSingleParent(openNeedle) {
  const { openIdx, closeIdx } = findConditionalBlock(openNeedle);

  // Determine indent from the first content line after open
  let contentIdx = openIdx + 1;
  while (contentIdx < closeIdx && lines[contentIdx].trim() === "") contentIdx++;
  const indent = (lines[contentIdx]?.match(/^\s*/)?.[0]) ?? (lines[openIdx].match(/^\s*/)?.[0] ?? "");

  // Remove any stray fragment markers inside this conditional
  for (let i = closeIdx - 1; i > openIdx; i--) {
    const t = lines[i].trim();
    if (t === "<>" || t === "</>") lines.splice(i, 1);
  }

  // Recompute closeIdx after deletions
  const again = findConditionalBlock(openNeedle);
  let o = again.openIdx;
  let c = again.closeIdx;

  // Insert wrapper open after open line
  let insertAt = o + 1;
  while (insertAt < c && lines[insertAt].trim() === "") insertAt++;
  lines.splice(insertAt, 0, indent + '<div className="mt-7 space-y-6">');

  // Within the wrapper, remove redundant mt-7 from the first grid of the form
  for (let i = insertAt + 1; i < c; i++) {
    if (lines[i].includes('className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5"')) {
      lines[i] = lines[i].replace('className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5"', 'className="grid grid-cols-1 md:grid-cols-2 gap-5"');
      break;
    }
  }

  // Recompute close again (shifted)
  const again2 = findConditionalBlock(openNeedle);
  o = again2.openIdx;
  c = again2.closeIdx;

  // Insert wrapper close right before close
  lines.splice(c, 0, indent + "</div>");
}

try {
  fixToSingleParent("{assignmentCreateOpen && (");
  fixToSingleParent("{quizCreateOpen && (");
} catch (e) {
  console.error("[repair]", e?.message || e);
  process.exit(1);
}

fs.writeFileSync(file, lines.join("\n").replace(/\n/g, eol), "utf8");
console.log("[repair] conditionals envueltos en un solo contenedor");
