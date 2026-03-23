import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/LoginPage.tsx");
const raw = fs.readFileSync(file, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let src = raw.replace(/\r\n/g, "\n");

let changed = 0;

src = src.replace(
  'className="w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10 py-10"',
  () => {
    changed++;
    return 'className="w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10 py-10 lg:py-12 min-h-[calc(100vh-88px)] flex items-center"';
  }
);

src = src.replace(
  'className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-12 items-stretch"',
  () => {
    changed++;
    return 'className="w-full grid lg:grid-cols-[1fr_1.25fr] xl:grid-cols-[1fr_1.35fr] gap-10 xl:gap-12 items-stretch"';
  }
);

src = src.replace(
  'className="relative overflow-hidden rounded-3xl shadow-lg ring-1 ring-black/5 bg-slate-900 hidden lg:block"',
  () => {
    changed++;
    return 'className="relative overflow-hidden rounded-3xl shadow-lg ring-1 ring-black/5 bg-slate-900 hidden lg:block min-h-[560px]"';
  }
);

if (changed !== 3) {
  console.error(`[patch-login-layout] cambios esperados=3, aplicados=${changed}`);
  process.exit(1);
}

fs.writeFileSync(file, src.replace(/\n/g, eol), "utf8");
console.log("[patch-login-layout] ok");
