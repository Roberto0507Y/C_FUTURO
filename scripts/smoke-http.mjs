import "../src/loadEnv.js";
import { config } from "../src/config.js";

function log(kind, msg) {
  console.log(`[smoke] ${kind}: ${msg}`);
}

function ok(msg) {
  log("OK", msg);
}

function warn(msg) {
  log("WARN", msg);
}

function fail(msg) {
  log("FAIL", msg);
  process.exitCode = 1;
}

async function hit(path, expect) {
  const url = `http://localhost:${config.port}${path}`;
  try {
    const res = await fetch(url);
    const status = res.status;
    const text = await res.text();
    if (status !== expect) {
      fail(`${path} esperado ${expect} pero dio ${status}. Body: ${text.slice(0, 160)}`);
      return;
    }
    ok(`${path} -> ${status}`);
  } catch {
    fail(`No se pudo conectar a ${url}. ¿Backend corriendo?`);
  }
}

await (async () => {
  await hit("/api/health", 200);
  await hit("/api/public/courses", 200);
  await hit("/api/auth/profile", 401);
  await hit("/api/courses", 401);

  if (process.exitCode && process.exitCode !== 0) process.exit(process.exitCode);
})();