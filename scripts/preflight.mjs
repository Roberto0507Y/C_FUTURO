import "../src/loadEnv.js";
import { config } from "../src/config.js";
import mysql from "mysql2/promise";

const requiredTables = [
  "users",
  "courses",
  "course_payments",
  "course_students",
  "course_announcements",
  "course_materials",
  "assignments",
  "assignment_submissions",
  "assignment_grades",
  "discussion_topics",
  "discussion_posts",
  "assignment_settings",
];

function warn(msg) {
  console.warn(`[preflight] WARN: ${msg}`);
}

function ok(msg) {
  console.log(`[preflight] OK: ${msg}`);
}

function fail(msg) {
  console.error(`[preflight] FAIL: ${msg}`);
  process.exitCode = 1;
}

async function checkDb() {
  const conn = await mysql.createConnection({
    host: config.db.host,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    port: config.db.port,
  });

  const [rows] = await conn.query("SHOW TABLES");
  const names = new Set(rows.map((r) => Object.values(r)[0]));

  const missing = requiredTables.filter((t) => !names.has(t));
  if (missing.length) {
    fail(`Faltan tablas: ${missing.join(", ")}. Ejecuta db/schema_lms_extensions.sql`);
  } else {
    ok("Base de datos: tablas requeridas presentes");
  }

  const [r] = await conn.query("SELECT 1 as ok");
  if (Array.isArray(r) && r[0] && r[0].ok === 1) {
    ok("Base de datos: conexion OK");
  }

  await conn.end();
}

async function checkApiHealth() {
  const url = `http://localhost:${config.port}/api/health`;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      fail(`API health no OK (${res.status}) en ${url}`);
      return;
    }
    const json = await res.json().catch(() => null);
    if (!json || json.ok !== true) {
      warn(`API health respondio, pero payload inesperado: ${JSON.stringify(json)}`);
    } else {
      ok("API /api/health responde OK");
    }
  } catch {
    warn(`No se pudo consultar ${url}. Asegurate de tener el backend corriendo.`);
  }
}

function checkConfigForProd() {
  if (config.jwtSecret === "mi_clave_secreta") {
    warn("JWT_SECRET esta en valor por defecto (mi_clave_secreta). Cambialo en produccion.");
  }
  if (config.db.user === "root") {
    warn("DB_USER es root. En produccion crea un usuario con permisos minimos.");
  }
  if (config.db.password === "Umg2025") {
    warn("DB_PASSWORD esta en valor por defecto. Cambialo en produccion.");
  }
  if (!config.cookie.secure) {
    warn("COOKIE_SECURE=false. En produccion con HTTPS deberia ser true.");
  }
  if (String(config.cookie.sameSite).toLowerCase() === "none" && !config.cookie.secure) {
    warn("COOKIE_SAMESITE=none requiere COOKIE_SECURE=true.");
  }
  if (!config.passwordReset.appBaseUrl) {
    warn("APP_BASE_URL no esta configurado. Los enlaces de reset pueden salir mal.");
  }
  ok("Config: chequeo basico completado (ver WARN si aplica)");
}

await (async () => {
  console.log("[preflight] Node", process.version);
  checkConfigForProd();
  await checkDb();
  await checkApiHealth();
  if (process.exitCode && process.exitCode !== 0) {
    process.exit(process.exitCode);
  }
})();