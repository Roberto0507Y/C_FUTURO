import fs from 'fs';
const p = 'client/src/components/course/icons.tsx';
let s = fs.readFileSync(p,'utf8');
if (s.includes('export function IconQuiz')) { console.log('IconQuiz exists'); process.exit(0);} 
const anchor = 'export function IconAssignments';
const idx = s.indexOf(anchor);
if (idx === -1) throw new Error('anchor not found');
// insert right before IconGrades export
const gradesIdx = s.indexOf('export function IconGrades', idx);
if (gradesIdx === -1) throw new Error('IconGrades not found');
const insert = `export function IconQuiz({ className }: IconProps): ReactNode {\n  return (\n    <svg viewBox=\"0 0 24 24\" fill=\"none\" className={className}>\n      <path\n        d=\"M7 3h8l4 4v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z\"\n        stroke=\"currentColor\"\n        strokeWidth=\"2\"\n        strokeLinejoin=\"round\"\n      />\n      <path d=\"M15 3v4h4\" stroke=\"currentColor\" strokeWidth=\"2\" strokeLinejoin=\"round\" />\n      <path d=\"M8 11h8\" stroke=\"currentColor\" strokeWidth=\"2\" strokeLinecap=\"round\" />\n      <path d=\"M8 15h5\" stroke=\"currentColor\" strokeWidth=\"2\" strokeLinecap=\"round\" />\n      <path d=\"M8 19h3\" stroke=\"currentColor\" strokeWidth=\"2\" strokeLinecap=\"round\" />\n    </svg>\n  );\n}\n\n`;

s = s.slice(0, gradesIdx) + insert + s.slice(gradesIdx);
fs.writeFileSync(p,s,'utf8');
console.log('inserted IconQuiz', p);
