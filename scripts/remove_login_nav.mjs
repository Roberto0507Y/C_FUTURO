import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "client/src/pages/LoginPage.tsx");
const raw = fs.readFileSync(file, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let src = raw.replace(/\r\n/g, "\n");

let changed = 0;

// Remove AuthTopNav import
{
  const before = src;
  src = src.replace(/\nimport AuthTopNav from ".*?AuthTopNav";\n/, "\n");
  if (src !== before) changed++;
}

// Remove AuthTopNav usage line
{
  const before = src;
  src = src.replace(/\n\s*<AuthTopNav[^>]*\/>\s*\n/, "\n");
  if (src !== before) changed++;
}

// Make grid full height (no navbar offset)
{
  const before = src;
  src = src.replace('min-h-[calc(100vh-64px)]', 'min-h-screen');
  if (src !== before) changed++;
}

if (changed < 2) {
  console.error("[remove-login-nav] cambios insuficientes:", changed);
  process.exit(1);
}

fs.writeFileSync(file, src.replace(/\n/g, eol), "utf8");
console.log("[remove-login-nav] ok", { changed });
