import "../src/loadEnv.js";
import { config } from "../src/config.js";
import mysql from "mysql2/promise";

const REQUIRED_TABLES = [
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

function line(kind, msg) {
  console.log(`[prod-check] ${kind}: ${msg}`);
}

function ok(msg) {
  line("OK", msg);
}

function warn(msg) {
  line("WARN", msg);
}

function fail(msg) {
  line("FAIL", msg);
  process.exitCode = 1;
}

function isDefaultJwt(secret) {
  return !secret || secret === "mi_clave_secreta";
}

function checkEnv() {
  const nodeEnv = process.env.NODE_ENV || "";
  if (!nodeEnv) warn("NODE_ENV no esta definido. Recomendado: production en AWS.");
  else ok(`NODE_ENV=${nodeEnv}`);

  if (isDefaultJwt(config.jwtSecret)) {
    fail("JWT_SECRET esta en valor por defecto. Debes setear un secreto fuerte en produccion.");
  } else {
    ok("JWT_SECRET configurado (no default)");
  }

  if (!config.clientOrigins.length) {
    fail("CLIENT_ORIGIN no configurado. Define tu(s) dominio(s) del frontend.");
  } else {
    ok(`CLIENT_ORIGIN permite ${config.clientOrigins.length} origin(s)`);
  }

  if (!config.passwordReset.appBaseUrl) {
    warn("APP_BASE_URL vacio. El enlace de recuperacion puede salir mal.");
  } else {
    ok("APP_BASE_URL configurado");
  }

  // Cookies
  const sameSite = String(config.cookie.sameSite || "lax").toLowerCase();
  if (nodeEnv === "production" && !config.cookie.secure) {
    warn("COOKIE_SECURE=false. Con HTTPS deberia ser true.");
  }
  if (sameSite === "none" && !config.cookie.secure) {
    warn("COOKIE_SAMESITE=none requiere COOKIE_SECURE=true.");
  }
  ok(`Cookie: secure=${!!config.cookie.secure}, sameSite=${sameSite}`);

  // Password reset override
  if (config.passwordReset.overrideTo) {
    warn("PASSWORD_RESET_OVERRIDE_TO esta activo. En produccion deberia estar VACIO.");
  } else {
    ok("PASSWORD_RESET_OVERRIDE_TO vacio");
  }

  // DB
  if (!config.db.host || !config.db.database) {
    fail("DB_HOST/DB_NAME no configurados.");
  } else {
    ok("DB config presente");
  }
  if (String(config.db.user).toLowerCase() === "root") {
    warn("DB_USER=root. En produccion crea un usuario con permisos minimos.");
  }
  if (config.db.password === "Umg2025") {
    warn("DB_PASSWORD parece default. Cambialo en produccion.");
  }

  // SMTP
  const smtp = config.mail.smtp;
  if (!smtp.user || !smtp.pass) {
    warn("SMTP_USER/SMTP_PASS no configurados. Recuperacion de contrasena no enviara correos.");
  } else {
    ok("SMTP configurado");
  }

  // PayPal
  if (!process.env.PAYPAL_CLIENT_ID && !process.env.VITE_PAYPAL_CLIENT_ID) {
    warn("PayPal: no veo PAYPAL_CLIENT_ID/VITE_PAYPAL_CLIENT_ID en env del servidor. El frontend lo toma desde Vite.");
  }
}

async function checkDbSchema() {
  const conn = await mysql.createConnection({
    host: config.db.host,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    port: config.db.port,
  });

  const [rows] = await conn.query("SHOW TABLES");
  const names = new Set(rows.map((r) => Object.values(r)[0]));

  const missing = REQUIRED_TABLES.filter((t) => !names.has(t));
  if (missing.length) {
    fail(`Faltan tablas: ${missing.join(", ")}. Ejecuta db/schema_lms_extensions.sql`);
  } else {
    ok("DB: tablas requeridas presentes");
  }

  await conn.end();
}

async function checkApi() {
  const url = `http://localhost:${config.port}/api/health`;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      warn(`API: /api/health respondio ${res.status}`);
      return;
    }
    const json = await res.json().catch(() => null);
    if (json && json.ok === true) ok("API: /api/health OK");
    else warn(`API: payload inesperado en /api/health: ${JSON.stringify(json)}`);
  } catch {
    warn("API: no se pudo consultar /api/health (backend apagado o puerto distinto)");
  }
}

await (async () => {
  console.log(`[prod-check] Node ${process.version}`);
  checkEnv();
  await checkDbSchema();
  await checkApi();

  if (process.exitCode && process.exitCode !== 0) process.exit(process.exitCode);
})();