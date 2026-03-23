// Minimal in-memory IP rate limiter.
// Nota: en un despliegue con multiples instancias, considera Redis o express-rate-limit con store compartido.

export function createIpRateLimiter({
  windowMs,
  max,
  message = "Demasiadas solicitudes. Intenta de nuevo mas tarde.",
} = {}) {
  const w = Number(windowMs) || 15 * 60 * 1000;
  const m = Number(max) || 10;

  /** @type {Map<string, { count: number, resetAt: number }>} */
  const hits = new Map();

  return function ipRateLimiter(req, res, next) {
    try {
      const now = Date.now();
      const ip =
        // Si estas detras de Nginx, habilita app.set('trust proxy', 1)
        String(req.ip || req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim() ||
        "unknown";

      const entry = hits.get(ip);
      if (!entry || now >= entry.resetAt) {
        hits.set(ip, { count: 1, resetAt: now + w });
        // Prune best-effort para evitar crecimiento indefinido.
        if (hits.size > 5000) {
          for (const [k, v] of hits) {
            if (now >= v.resetAt) hits.delete(k);
          }
        }
        return next();
      }

      entry.count += 1;
      if (entry.count > m) {
        const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000);
        res.setHeader("Retry-After", String(retryAfterSeconds));
        return res.status(429).json({ message });
      }

      return next();
    } catch {
      // Fail-open para no tumbar auth si hay un error inesperado.
      return next();
    }
  };
}

// Rate limiter general por llave (ej: usuario, IP+ruta, etc.)
export function createKeyRateLimiter({
  windowMs,
  max,
  message = "Demasiadas solicitudes. Intenta de nuevo mas tarde.",
  keyFn,
} = {}) {
  const w = Number(windowMs) || 60 * 1000;
  const m = Number(max) || 60;
  const getKey =
    typeof keyFn === "function"
      ? keyFn
      : (req) => {
          const ip = String(req.ip || req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim() || "unknown";
          return ip;
        };

  /** @type {Map<string, { count: number, resetAt: number }>} */
  const hits = new Map();

  return function keyRateLimiter(req, res, next) {
    try {
      const now = Date.now();
      const key = String(getKey(req) || "unknown");

      const entry = hits.get(key);
      if (!entry || now >= entry.resetAt) {
        hits.set(key, { count: 1, resetAt: now + w });
        if (hits.size > 10_000) {
          for (const [k, v] of hits) {
            if (now >= v.resetAt) hits.delete(k);
          }
        }
        return next();
      }

      entry.count += 1;
      if (entry.count > m) {
        const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000);
        res.setHeader("Retry-After", String(retryAfterSeconds));
        return res.status(429).json({ message });
      }

      return next();
    } catch {
      return next();
    }
  };
}
