// Config centralizada (sin dotenv por defecto).
// Exporta variables antes de correr si quieres personalizar.

const toNumber = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const toBool = (value, fallback = false) => {
  if (value === undefined) return fallback;
  return String(value).toLowerCase() === "true";
};

const isProd = String(process.env.NODE_ENV || "").toLowerCase() === "production";

// Si APP_BASE_URL no se setea, intentamos usar el primer origin configurado.
const baseUrlFallback = (() => {
  const raw = String(process.env.CLIENT_ORIGIN || "").split(",")[0] || "";
  return raw.trim();
})();

export const config = {
  port: toNumber(process.env.PORT, 4000),

  // En produccion exigimos que venga desde env (no se permiten defaults inseguros).
  jwtSecret: process.env.JWT_SECRET || (isProd ? "" : "mi_clave_secreta"),

  // Lista separada por comas: "http://localhost:5173,http://127.0.0.1:5173"
  clientOrigins: (process.env.CLIENT_ORIGIN || (isProd ? "" : "http://localhost:5173"))
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),

  cookie: {
    // En produccion por defecto debe ser true (HTTPS). Se puede overridear con env.
    secure: toBool(process.env.COOKIE_SECURE, isProd),
    // Valores tipicos: "lax" (mismo sitio), "none" (cross-site con https)
    sameSite: process.env.COOKIE_SAMESITE || (isProd ? "none" : "lax"),
    maxAgeMs: toNumber(process.env.COOKIE_MAXAGE_MS, 60 * 60 * 1000),
  },

  // Password reset
  passwordReset: {
    tokenMinutes: toNumber(process.env.PASSWORD_RESET_MINUTES, 15),

    // URL base del frontend para armar el enlace.
    // Ej: http://localhost:5173
    appBaseUrl: process.env.APP_BASE_URL || baseUrlFallback || "",

    // IMPORTANTE: override temporal del correo receptor para pruebas.
    // Cambia este valor o dejalo vacio para enviar al email real del usuario.
    // TODO: cambiar/eliminar cuando se configure un servicio de correo real.
    overrideTo: (process.env.PASSWORD_RESET_OVERRIDE_TO ?? "").trim(),

    // Dev: devolver resetUrl en JSON (true/false)
    returnUrl: toBool(process.env.PASSWORD_RESET_RETURN_URL, false),
  },

  // SMTP (para Nodemailer)
  mail: {
    smtp: {
      service: process.env.SMTP_SERVICE || "",

      host: process.env.SMTP_HOST || "",
      port: toNumber(process.env.SMTP_PORT, 587),
      secure: toBool(process.env.SMTP_SECURE, false),
      user: process.env.SMTP_USER || "",
      pass: process.env.SMTP_PASS || "",
    },

    // Ej: "C.FUTURO <no-reply@tudominio.com>"
    from: process.env.MAIL_FROM || "C.FUTURO <no-reply@localhost>",
  },

  // Sala (Jitsi). En AWS puedes poner tu dominio y activar JWT.
  meet: {
    jitsiBaseUrl: process.env.JITSI_BASE_URL || "https://meet.jit.si",

    // Para room names no adivinables. Cambialo en produccion.
    roomSecret: process.env.MEET_ROOM_SECRET || (process.env.JWT_SECRET || (isProd ? "" : "mi_clave_secreta")),

    jwt: {
      // Si esta vacio, no se firma y se usa acceso abierto (ej: meet.jit.si)
      secret: process.env.JITSI_JWT_SECRET || "",
      issuer: process.env.JITSI_JWT_ISS || "cfuturo",
      audience: process.env.JITSI_JWT_AUD || "jitsi",
      subject: process.env.JITSI_JWT_SUB || "",
      minutes: toNumber(process.env.JITSI_JWT_MINUTES, 60),
    },
  },

  db: {
    host: process.env.DB_HOST || (isProd ? "" : "localhost"),
    user: process.env.DB_USER || (isProd ? "" : "root"),
    password: process.env.DB_PASSWORD || (isProd ? "" : "Umg2025"),
    database: process.env.DB_NAME || (isProd ? "" : "colegio_cfuturo"),
    port: toNumber(process.env.DB_PORT, 3306),
    connectionLimit: toNumber(process.env.DB_CONNECTION_LIMIT, 10),
  },
};

function prodRequire(cond, message) {
  if (!cond) throw new Error(`[config] ${message}`);
}

if (isProd) {
  prodRequire(config.jwtSecret && config.jwtSecret !== "mi_clave_secreta", "JWT_SECRET requerido en produccion.");
  prodRequire(config.clientOrigins.length > 0, "CLIENT_ORIGIN requerido en produccion.");
  prodRequire(!!config.passwordReset.appBaseUrl, "APP_BASE_URL requerido en produccion.");
  prodRequire(config.cookie.secure === true, "COOKIE_SECURE=true requerido en produccion (HTTPS).");

  prodRequire(!!config.db.host, "DB_HOST requerido en produccion.");
  prodRequire(!!config.db.user, "DB_USER requerido en produccion.");
  prodRequire(!!config.db.password, "DB_PASSWORD requerido en produccion.");
  prodRequire(!!config.db.database, "DB_NAME requerido en produccion.");

  prodRequire(String(config.db.user).toLowerCase() !== "root", "DB_USER no debe ser root en produccion.");
  prodRequire(config.db.password !== "Umg2025", "DB_PASSWORD no debe ser el default en produccion.");

  // Seguridad: nunca forzar override de correo en produccion.
  prodRequire(!config.passwordReset.overrideTo, "PASSWORD_RESET_OVERRIDE_TO debe estar vacio en produccion.");
}