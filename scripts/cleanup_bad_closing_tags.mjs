import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/TeacherCourseRoomPage.tsx");
const raw = fs.readFileSync(file, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let lines = raw.replace(/\r\n/g, "\n").split("\n");

let out = [];
let inClassNames = false;

for (let i = 0; i < lines.length; i++) {
  const l = lines[i];
  if (l.includes("className={classNames(")) {
    inClassNames = true;
  }

  if (inClassNames && (l.trim() === "</div>" || l.trim() === "</>" || l.trim() === "<>")) {
    // these tags should never appear inside a classNames(...) expression
    continue;
  }

  out.push(l);

  if (inClassNames && l.includes(")}")) {
    // best-effort: assume classNames call closed
    inClassNames = false;
  }
}

fs.writeFileSync(file, out.join("\n").replace(/\n/g, eol), "utf8");
console.log("[cleanup] removed stray tags inside classNames blocks");
