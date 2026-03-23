import fs from "fs";
import path from "path";

// Minimal .env loader (no dependencies).
// Loads variables from project root .env into process.env if not already set.

function parseEnv(text) {
  const out = {};
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;

    const eq = line.indexOf("=");
    if (eq === -1) continue;

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();

    // Strip surrounding quotes
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    out[key] = value;
  }
  return out;
}

export function loadEnvFromRoot() {
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (!fs.existsSync(envPath)) return;

    const text = fs.readFileSync(envPath, "utf8");
    const vars = parseEnv(text);

    for (const [k, v] of Object.entries(vars)) {
      if (process.env[k] === undefined) {
        process.env[k] = v;
      }
    }
  } catch (err) {
    // If anything goes wrong, just don't block startup.
    console.warn("[env] failed to load .env:", err);
  }
}

loadEnvFromRoot();
