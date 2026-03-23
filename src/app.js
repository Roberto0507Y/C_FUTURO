import express from "express";
import morgan from "morgan";
import cors from "cors";

import authRouter from "./routes/auth.routes.js";
import courseRoutes from "./routes/course.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import studentRoutes from "./routes/student.routes.js";
import teacherRoutes from "./routes/teacher.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import lmsRoutes from "./routes/lms.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import { config } from "./config.js";

const app = express();

app.disable("x-powered-by");

// Evita respuestas 304 por ETag (especialmente problematico para polling de notificaciones con fetch).
// Preferimos siempre 200 con JSON para que el frontend actualice estado sin depender de cache.
app.set("etag", false);

// Detras de Nginx (Lightsail), esto permite leer correctamente IP real desde X-Forwarded-For.
if (String(process.env.NODE_ENV || "").toLowerCase() === "production") {
  app.set("trust proxy", 1);
}

// Helmet (lazy import): si no esta instalado aun, no rompe el servidor en dev.
let helmet = null;
try {
  const mod = await import("helmet");
  helmet = mod.default || mod;
} catch {
  helmet = null;
}

if (helmet) {
  app.use(
    helmet({
      // API backend: CSP normalmente se gestiona en el frontend (Nginx). Evitamos bloquear por defecto.
      contentSecurityPolicy: false,
      // Permitimos recursos cross-origin (S3, etc.) sin bloquear embeds en navegadores.
      crossOriginEmbedderPolicy: false,

      frameguard: { action: "sameorigin" },
      noSniff: true,
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    })
  );
} else {
  // Fallback (sin helmet instalado). Recomendado tambien configurar en Nginx.
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
}

// CORS (permite conexion con el frontend)
const allowedOrigins = config.clientOrigins;
app.use(
  cors({
    origin(origin, cb) {
      // Permite requests sin Origin (curl/postman) y los origins configurados
      if (!origin) return cb(null, true);
      if (allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
  })
);

// middlewares
app.use(morgan(String(process.env.NODE_ENV || "").toLowerCase() === "production" ? "tiny" : "dev"));
app.use(express.json({ limit: "1mb" }));

// rutas
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRouter);
app.use("/api", courseRoutes);
app.use("/api", paymentRoutes);
app.use("/api", studentRoutes);
app.use("/api", teacherRoutes);
app.use("/api", adminRoutes);
app.use("/api", lmsRoutes);
app.use("/api", uploadRoutes);

// Error handler (último middleware)
app.use((err, req, res, next) => {
  try {
    console.error(err);
    if (res.headersSent) return next(err);
    res.status(500).json({ message: "Error interno" });
  } catch {
    return next(err);
  }
});

export default app;
