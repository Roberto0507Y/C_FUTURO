import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/TeacherCourseRoomPage.tsx");
let src = fs.readFileSync(file, "utf8");
const eol = src.includes("\r\n") ? "\r\n" : "\n";
src = src.replace(/\r\n/g, "\n");

// Remove unused multiple-choice helpers (UI no longer uses them).
const before = src;
src = src.replace(
  /\n\s*const addOption[\s\S]*?\n\s*const setCorrectOption[\s\S]*?\n\s*};\n\n/,
  "\n"
);

if (src === before) {
  console.error("[strip] No encontre el bloque de addOption/removeOption/setCorrectOption para eliminar");
  process.exit(1);
}

fs.writeFileSync(file, src.replace(/\n/g, eol), "utf8");
console.log("[strip] helpers eliminados");
