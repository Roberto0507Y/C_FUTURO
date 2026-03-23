import fs from 'fs';
const p = 'db/schema_lms_extensions.sql';
let s = fs.readFileSync(p,'utf8');

s = s.replace(
  '  FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE SET NULL',
  '  FOREIGN KEY (teacher_id) REFERENCES users(id)'
);

fs.writeFileSync(p,s,'utf8');
console.log('patched', p);
