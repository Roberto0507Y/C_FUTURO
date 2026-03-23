import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginRequest, refreshTokenRequest } from "../services/auth.service";
import { ApiError } from "../services/http";

function pathForRole(role: string | undefined) {
  if (role === "admin") return "/admin";
  if (role === "teacher" || role === "maestro") return "/teacher";
  return "/dashboard";
}

type Slide = {
  src: string;
  title: string;
  subtitle: string;
};

export default function LoginPage() {
  const [user, setUser] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const slides = useMemo<Slide[]>(() => {
    return [
      {
        src: "/ads/C.FUTURO01.png",
        title: "Aprende en comunidad",
        subtitle: "Colabora con tu clase y avanza con seguimiento claro.",
      },
      {
        src: "/ads/C.FUTURO02.png",
        title: "Contenido organizado",
        subtitle: "Materiales, tareas y calificaciones en un solo lugar.",
      },
      {
        src: "/ads/C.FUTURO03.png",
        title: "Ritmo a tu medida",
        subtitle: "Gestiona entregas y fechas con una experiencia simple.",
      },
      {
        src: "/ads/C.FUTURO04.png",
        title: "C.FUTURO",
        subtitle: "Plataforma digital para aprender, enseñar y construir el futuro.",
      },
    ];
  }, []);

  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    refreshTokenRequest().catch(() => null);
  }, []);

  useEffect(() => {
    if (paused) return;
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (media?.matches) return;

    const id = window.setInterval(() => {
      setSlide((s) => (s + 1) % slides.length);
    }, 6500);

    return () => window.clearInterval(id);
  }, [paused, slides.length]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUser({
      ...user,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await loginRequest(user);
      const role = (res.data as any)?.user?.role as string | undefined;

      // Si venias del carrito, volvemos ahi.
      const redirect = localStorage.getItem("post_login_redirect");
      if (redirect && redirect.startsWith("/")) {
        localStorage.removeItem("post_login_redirect");
        navigate(redirect);
      } else {
        navigate(pathForRole(role));
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        const msg =
          body?.message ||
          (typeof err.body === "string" ? err.body : null) ||
          "Error al iniciar sesión";
        setError(String(msg));
      } else {
        setError("Error al iniciar sesión");
      }
    } finally {
      setLoading(false);
    }
  };

  const prevSlide = () => setSlide((s) => (s - 1 + slides.length) % slides.length);
  const nextSlide = () => setSlide((s) => (s + 1) % slides.length);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      <div className="grid lg:grid-cols-2 min-h-screen">
        <div
          className="relative overflow-hidden bg-slate-900 hidden lg:block"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="absolute inset-0">
            {slides.map((s, idx) => (
              <img
                key={s.src}
                src={s.src}
                alt={s.title}
                className={[
                  "absolute inset-0 h-full w-full object-cover transition-opacity duration-700",
                  idx === slide ? "opacity-100" : "opacity-0",
                ].join(" ")}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-tr from-blue-900/80 via-blue-800/50 to-slate-900/30" />
            <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-slate-950/70 to-transparent" />
          </div>

          <button
            type="button"
            aria-label="Anterior"
            className="absolute left-6 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/15 hover:bg-white/20 ring-1 ring-white/25 text-white flex items-center justify-center transition"
            onClick={prevSlide}
          >
            <span className="text-2xl leading-none">‹</span>
          </button>
          <button
            type="button"
            aria-label="Siguiente"
            className="absolute right-6 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/15 hover:bg-white/20 ring-1 ring-white/25 text-white flex items-center justify-center transition"
            onClick={nextSlide}
          >
            <span className="text-2xl leading-none">›</span>
          </button>

          <div className="absolute left-12 right-12 bottom-12 text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/15 ring-1 ring-white/25 flex items-center justify-center font-extrabold">
                CF
              </div>
              <div className="text-lg font-extrabold tracking-tight">C.FUTURO</div>
            </div>

            <div className="mt-6 text-4xl font-extrabold tracking-tight leading-tight max-w-xl">
              {slides[slide]?.title}
            </div>
            <div className="mt-3 text-white/85 text-lg max-w-2xl">
              {slides[slide]?.subtitle}
            </div>

            <div className="mt-8 flex items-center gap-2">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Ir a ${idx + 1}`}
                  className={[
                    "h-2.5 rounded-full transition-all ring-1 ring-white/25",
                    idx === slide ? "w-8 bg-white/90" : "w-2.5 bg-white/35 hover:bg-white/50",
                  ].join(" ")}
                  onClick={() => setSlide(idx)}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center px-6 py-12 lg:py-0 bg-gray-50 dark:bg-slate-950">
          <div className="w-full max-w-md">
            <div className="rounded-2xl bg-white dark:bg-slate-900 shadow-sm border border-gray-100 dark:border-white/10 p-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-extrabold">
                  CF
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">C.FUTURO</div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">Inicia sesión</h1>
                </div>
              </div>

              <p className="mt-4 text-gray-600 dark:text-gray-300">Ingresa tus credenciales para acceder al sistema.</p>

              {error && (
                <div className="mt-4 rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-red-200/70 dark:ring-red-400/20 p-4">
                  <div className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <label className="block">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Correo</div>
                  <input
                    type="email"
                    name="email"
                    placeholder="correo@ejemplo.com"
                    className="mt-2 w-full h-11 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 px-4 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-500/30 focus:border-blue-300"
                    onChange={handleChange}
                    value={user.email}
                    required
                  />
                </label>

                <label className="block">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Contraseña</div>
                    <Link className="text-blue-700 dark:text-blue-400 font-extrabold hover:underline text-xs" to="/forgot-password">
                      Olvidaste tu contraseña?
                    </Link>
                  </div>
                  <input
                    type="password"
                    name="password"
                    placeholder="Ingresa tu contraseña"
                    className="mt-2 w-full h-11 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 px-4 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-500/30 focus:border-blue-300"
                    onChange={handleChange}
                    value={user.password}
                    required
                  />
                </label>

                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60 transition"
                  disabled={loading}
                >
                  {loading ? "Ingresando..." : "Entrar"}
                </button>

                <div className="flex items-center justify-between text-sm">
                  <Link className="text-gray-800 dark:text-gray-200 font-extrabold hover:underline" to="/register">
                    Crear cuenta
                  </Link>
                  <Link className="text-gray-600 dark:text-gray-300 font-semibold hover:underline" to="/">
                    Volver al inicio
                  </Link>
                </div>
              </form>
            </div>

            <div className="mt-6 text-center text-sm text-gray-600 dark:text-gray-300">
              © 2026 C.FUTURO. All rights reserved.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
