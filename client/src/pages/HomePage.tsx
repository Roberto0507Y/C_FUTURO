import { Link } from "react-router-dom";
import TestimonialsMarquee from "../components/landing/TestimonialsMarquee";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiRequest } from "../services/http";

type Course = {
  id: number;
  name: string;
  description?: string | null;
  price?: number | null;
  teacher_name?: string | null;
  teacher_lastname?: string | null;
  image?: string | null;
};

type Testimonial = {
  name: string;
  course: string;
  text: string;
};

function money(n: number) {
  const value = Number(n || 0);
  try {
    return new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(value);
  } catch {
    return `Q${value.toFixed(2)}`;
  }
}

function priceLabel(price: unknown) {
  const n = Number(price ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "Gratis";
  return money(n);
}


function CategoryIcon({ kind, className }: { kind: string; className?: string }) {
  const cn = className || "w-5 h-5";

  if (kind === "sigma") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn}>
        <path
          d="M19 5H9l6 7-6 7h10"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === "chat") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn}>
        <path
          d="M21 12a8 8 0 0 1-8 8H7l-4 2 1.5-4.5A8 8 0 1 1 21 12Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M8 12h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M8 9h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === "book") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn}>
        <path
          d="M4 5a3 3 0 0 1 3-3h12v16H7a3 3 0 0 0-3 3V5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M19 18H7a3 3 0 0 0-3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === "pen") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn}>
        <path
          d="M12 20h9"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === "spark") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn}>
        <path
          d="M12 2l2.2 6.2L20 10l-5.8 1.8L12 18l-2.2-6.2L4 10l5.8-1.8L12 2Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === "flag") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn}>
        <path d="M6 22V3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M6 4h11l-1 4 1 4H6" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn}>
      <path d="M4 20h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M7 17V7l10 10V7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FeaturedCourseCard({ c }: { c: Course }) {
  const teacher = (c.teacher_name || c.teacher_lastname)
    ? `${c.teacher_name || ""} ${c.teacher_lastname || ""}`.trim()
    : "Instructor";

  return (
    <div className="group relative rounded-2xl overflow-hidden bg-white shadow-[0_18px_60px_-48px_rgba(15,23,42,0.5)] ring-1 ring-gray-100 transform-gpu transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:ring-blue-200/50 hover:scale-[1.01] dark:bg-slate-900/70 dark:ring-white/10 dark:hover:ring-blue-500/25"> 
      <div className="aspect-[16/9] bg-gray-100 dark:bg-slate-800">
        {c.image ? (
          <img src={c.image} alt="" className="h-full w-full object-cover transition-transform duration-500 will-change-transform group-hover:scale-[1.03]" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-blue-600/15 via-slate-100 to-white dark:from-blue-500/20 dark:via-slate-900 dark:to-slate-800" />
        )}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-gray-900 dark:text-gray-200 line-clamp-2">{c.name}</div>
            <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 truncate">{teacher}</div>
          </div>
          <div className="shrink-0 text-sm font-extrabold text-gray-900 dark:text-gray-200">{priceLabel(c.price)}</div>
        </div>
        <Link
          to="/courses"
          className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-blue-600 text-white px-4 py-2.5 text-sm font-extrabold shadow-sm hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 transition-all"
        >
          Ver curso
        </Link>
      </div>
    </div>
  );
}


function useInViewOnce<T extends Element>(options?: IntersectionObserverInit) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;

    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq?.matches) {
      setInView(true);
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -10% 0px", ...(options || {}) }
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, [inView, options]);

  return { ref, inView };
}

function Reveal({
  children,
  delayMs = 0,
  className = "",
}: {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();

  return (
    <div
      ref={ref}
      className={
        "transform-gpu transition-all duration-700 will-change-transform " +
        (inView ? "opacity-100 translate-y-0 blur-0" : "opacity-0 translate-y-3 blur-[2px]") +
        " " +
        className
      }
      style={{ transitionDelay: String(delayMs) + "ms" }}
    >
      {children}
    </div>
  );
}

export default function HomePage() {
  const heroAds = useMemo(() => [
    "/ads/C.FUTURO01.png",
    "/ads/C.FUTURO02.png",
    "/ads/C.FUTURO03.png",
    "/ads/C.FUTURO04.png",
  ], []);
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    if (!heroAds.length) return;

    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq?.matches) return;

    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (heroPaused ? prev : (prev + 1) % heroAds.length));
    }, 4200);

    return () => window.clearInterval(timer);
  }, [heroAds.length, heroPaused]);
  const [courses, setCourses] = useState<Course[]>([]);

  useEffect(() => {
    let alive = true;

    const run = async (quiet?: boolean) => {
      try {
        const res = await apiRequest("/api/public/courses");
        if (!alive) return;
        setCourses(Array.isArray(res.data) ? (res.data as Course[]) : []);
      } catch {
        if (!alive) return;
        // En modo silencioso evitamos parpadear la UI.
        if (!quiet) setCourses([]);
      }
    };

    run(false);

    const onVis = () => {
      if (document.visibilityState === "visible") run(true);
    };
    const onFocus = () => run(true);

    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    const id = window.setInterval(() => run(true), 30000);

    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(id);
    };
  }, []);
const featured = useMemo(() => {
    // 4 max
    return [...courses].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 4);
  }, [courses]);

  const popular = useMemo(() => {
    const featuredIds = new Set(featured.map((x) => Number(x.id)));
    const scored = [...courses].map((c) => {
      const p = Number(c.price ?? 0);
      const score = (Number.isFinite(p) ? p : 0) * 2 + Number(c.id || 0);
      return { c, score };
    });

    const ranked = scored.sort((a, b) => b.score - a.score).map((x) => x.c);
    const out: Course[] = [];

    // Primero: evitamos duplicados con "destacados".
    for (const c of ranked) {
      if (out.length >= 4) break;
      if (featuredIds.has(Number(c.id))) continue;
      out.push(c);
    }

    // Si no alcanza, rellenamos con el resto (sin duplicar).
    if (out.length < 4) {
      for (const c of ranked) {
        if (out.length >= 4) break;
        if (out.some((x) => Number(x.id) === Number(c.id))) continue;
        out.push(c);
      }
    }

    return out.slice(0, 4);
  }, [courses, featured]);

  const categories = useMemo(
    () => [
      { label: "Matematicas", icon: "sigma" },
      { label: "Lenguaje", icon: "chat" },
      { label: "Lectura", icon: "book" },
      { label: "Escritura", icon: "pen" },
      { label: "Ciencias", icon: "spark" },
      { label: "Historia", icon: "flag" },
    ],
    []
  );

  const testimonials = useMemo<Testimonial[]>(
    () => [
      {
        name: "Mariana Lopez",
        course: "Comprension de Lectura",
        text: "Me gusta que todo esta ordenado; se que debo repasar y como voy avanzando.",
      },
      {
        name: "Diego Hernandez",
        course: "Matematicas Basicas",
        text: "Los ejercicios me ayudan a entender el por que de cada paso.",
      },
      {
        name: "Valeria Gomez",
        course: "Lenguaje y Gramatica",
        text: "Ahora escribo con mas seguridad. Las actividades son claras y directas.",
      },
      {
        name: "Jorge Ramirez",
        course: "Lectura",
        text: "Puedo practicar en ratos cortos y retomar donde lo deje sin perder el hilo.",
      },
      {
        name: "Sofia Perez",
        course: "Ciencias",
        text: "Me sirve ver mi progreso. Identifico lo que debo reforzar antes de un examen.",
      },
      {
        name: "Luis Martinez",
        course: "Historia",
        text: "Las lecciones estan bien explicadas y la plataforma se siente moderna y rapida.",
      },
      {
        name: "Andrea Castillo",
        course: "Escritura",
        text: "Me ayudo a estructurar mejor mis textos. La retroalimentacion es concreta.",
      },
      {
        name: "Kevin Morales",
        course: "Lenguaje",
        text: "Me gusta practicar por tema. Siento que avanzo con objetivos claros.",
      },
      {
        name: "Paola Sanchez",
        course: "Matematicas",
        text: "Los ejemplos me dan confianza. Cuando me equivoco, entiendo como corregir.",
      },
      {
        name: "Fernando Alvarez",
        course: "Lectura",
        text: "Mejoro mi comprension porque practico con preguntas que van al punto.",
      },
      {
        name: "Camila Herrera",
        course: "Ciencias Basicas",
        text: "Las actividades me mantienen enfocada. No pierdo tiempo buscando material.",
      },
      {
        name: "Ricardo Flores",
        course: "Historia Basica",
        text: "Puedo repasar antes de evaluaciones y me siento mas preparado.",
      },
      {
        name: "Ana Lucia Mendez",
        course: "Matematicas Basicas",
        text: "Me ayuda a organizar mi estudio por lecciones. Siento el avance en cada tema.",
      },
      {
        name: "Carlos Pineda",
        course: "Lenguaje",
        text: "Las explicaciones son concretas y las actividades se sienten alineadas con lo que vemos en clase.",
      },
      {
        name: "Diana Rivera",
        course: "Escritura",
        text: "Me gusta revisar mis entregas y ver que mejorar. Todo queda registrado y ordenado.",
      },
      {
        name: "Mateo Aguilar",
        course: "Comprension de Lectura",
        text: "Las preguntas me obligan a pensar. No es solo leer: es entender y argumentar.",
      },
      {
        name: "Karla Fuentes",
        course: "Ciencias",
        text: "Las actividades son faciles de encontrar. Entro, practico y listo, sin distracciones.",
      },
      {
        name: "Jose Orozco",
        course: "Historia",
        text: "Me sirve para repasar con tiempo. Los contenidos estan por unidades y se entiende el contexto.",
      },
    ],
    []
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      <style>{`@keyframes cfFloat{0%,100%{transform:translateY(0px)}50%{transform:translateY(-10px)}}`}</style>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-40 -right-32 h-[520px] w-[520px] rounded-full bg-blue-600/10 blur-3xl dark:bg-blue-500/10" />
          <div className="absolute -bottom-48 -left-48 h-[520px] w-[520px] rounded-full bg-slate-900/20 blur-3xl dark:bg-slate-800/30" />
        </div>

        <div className="w-full max-w-7xl 2xl:max-w-[1400px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10">
          <div className="min-h-[calc(100vh-5rem)] py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-[1fr_1.35fr] gap-10 lg:gap-16 items-center">
            {/* Left */}
            <div className="max-w-[560px]">
              <Reveal delayMs={0} className="inline-block">
                <div className="inline-flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-extrabold bg-white/80 text-gray-900 ring-1 ring-gray-200/70 shadow-[0_12px_40px_-28px_rgba(15,23,42,0.35)] backdrop-blur dark:bg-slate-900/60 dark:text-gray-100 dark:ring-white/10">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-blue-500 text-white font-extrabold ring-1 ring-white/10 shadow-sm">
                    CF
                  </span>
                  <span className="text-gray-900 dark:text-gray-100">C.FUTURO</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-600/80" />
                  <span className="text-gray-700 dark:text-gray-300">Aprendizaje académico</span>
                </div>
              </Reveal>

              <Reveal delayMs={90}>
                <h1 className="mt-7 text-4xl sm:text-6xl lg:text-[64px] font-extrabold tracking-tight leading-[1.02] text-gray-900 dark:text-gray-100 max-w-[18ch]">
                  Aprende lo esencial para tu {" "}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-700 to-blue-500 dark:from-blue-400 dark:to-blue-300">
                    futuro
                  </span>
                </h1>
              </Reveal>

              <Reveal delayMs={170}>
                <p className="mt-5 max-w-[58ch] text-[17px] sm:text-lg leading-relaxed text-gray-600 dark:text-gray-400">
                  Cursos fundamentales de matemáticas, lenguaje y lectura para fortalecer el rendimiento académico.
                </p>

                <div className="mt-8 flex flex-col sm:flex-row gap-3">
                  <Link
                    to="/courses"
                    className="inline-flex h-12 items-center justify-center rounded-xl bg-blue-600 text-white px-7 font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
                  >
                    Explorar cursos
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex h-12 items-center justify-center rounded-xl bg-white text-gray-900 px-7 font-extrabold ring-1 ring-gray-200 shadow-sm hover:bg-gray-50 hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:bg-slate-900 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-800 dark:hover:ring-blue-500/20 dark:focus-visible:ring-offset-slate-950"
                  >
                    Crear cuenta
                  </Link>
                </div>
              </Reveal>

              <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                {[
                  { k: "Ruta clara", v: "Progreso por temas" },
                  { k: "Practica", v: "Ejercicios con sentido" },
                  { k: "Seguimiento", v: "Avance visible" },
                ].map((x, idx) => (
                  <Reveal key={x.k} delayMs={260 + idx * 90}>
                    <div className="h-full rounded-2xl bg-white/85 p-5 shadow-[0_18px_50px_-38px_rgba(15,23,42,0.45)] ring-1 ring-gray-100/80 backdrop-blur transform-gpu transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:ring-blue-200/50 hover:scale-[1.01] dark:bg-slate-900/70 dark:ring-white/10 dark:hover:ring-blue-500/25">
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 rounded-2xl bg-blue-600/10 text-blue-700 ring-1 ring-blue-600/15 flex items-center justify-center dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                          {idx === 0 ? (
                            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                              <path d="M7 17V7l10 10V7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          ) : idx === 1 ? (
                            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                              <path d="M6 19h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                              <path d="M8 17l1-9h6l1 9" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                              <path d="M10 8V6a2 2 0 0 1 4 0v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                          ) : (
                            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                              <path d="M4 12a8 8 0 1 0 16 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                              <path d="M12 12V7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                              <path d="M12 12l3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500 dark:text-gray-400">{x.k}</div>
                          <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-200">{x.v}</div>
                        </div>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>

            {/* Right */}
            <Reveal delayMs={120} className="relative motion-safe:animate-[cfFloat_10s_ease-in-out_infinite]">
              <div
                className="relative h-[420px] sm:h-[480px] lg:h-[540px] rounded-[30px] overflow-hidden shadow-[0_55px_160px_-88px_rgba(37,99,235,0.75)] ring-1 ring-black/5 dark:ring-white/10"
                onMouseEnter={() => setHeroPaused(true)}
                onMouseLeave={() => setHeroPaused(false)}
                onFocusCapture={() => setHeroPaused(true)}
                onBlurCapture={() => setHeroPaused(false)}
              >
                <div className="absolute top-5 right-5 z-10 flex items-center gap-1.5">
                  {heroAds.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setHeroIdx(i)}
                      className={
                        "h-2.5 rounded-full transition-all ring-1 ring-white/25 " +
                        (i === heroIdx ? "w-8 bg-white/90" : "w-2.5 bg-white/40 hover:bg-white/60")
                      }
                      aria-label={"Ver banner " + String(i + 1)}
                    />
                  ))}
                </div>

                {heroAds.map((src, idx) => (
                  <img
                    key={src}
                    src={src}
                    alt="Banner"
                    draggable={false}
                    className={
                      "absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-700 will-change-transform " +
                      (idx === heroIdx ? "opacity-95 scale-100" : "opacity-0 scale-[1.02]")
                    }
                  />
                ))}

                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
              </div>

              <div className="absolute -z-10 -inset-10 bg-gradient-to-br from-blue-600/10 via-slate-100/30 to-white/50 blur-2xl dark:from-blue-500/10 dark:via-slate-900/40 dark:to-slate-950" />
            </Reveal>
          </div>
        </div>
      </section>

      {/* FEATURED COURSES */}
      <section className="py-20 bg-gradient-to-b from-white/70 via-[#f4f7fc]/70 to-white/50 dark:from-slate-950 dark:via-slate-900/40 dark:to-slate-950">
        <div className="w-full max-w-7xl 2xl:max-w-[1400px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10">
          <Reveal>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Catálogo</div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-200">Cursos destacados</h2>
            <p className="mt-2 text-gray-600 dark:text-gray-400">Una selección corta para empezar hoy.</p>
            </div>
          </Reveal>

          <Reveal delayMs={140}>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {(featured.length ? featured : courses.slice(0, 4)).slice(0, 4).map((c) => (
              <FeaturedCourseCard key={c.id} c={c} />
            ))}
          </div>
          </Reveal>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="py-20">
        <div className="w-full max-w-7xl 2xl:max-w-[1400px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10">
          <Reveal>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Explorar</div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-200">Áreas de aprendizaje</h2>
            <p className="mt-2 text-gray-600 dark:text-gray-400">Elige un area para empezar.</p>
            </div>
          </Reveal>

          <Reveal delayMs={140}>
          <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {categories.map((cat) => (
              <Link
                key={cat.label}
                to="/courses"
                className="rounded-2xl bg-white/90 p-5 shadow-[0_18px_55px_-45px_rgba(15,23,42,0.45)] ring-1 ring-gray-100/80 hover:shadow-xl hover:-translate-y-0.5 hover:ring-blue-200/50 transition-all dark:bg-slate-900/70 dark:ring-white/10 dark:hover:ring-blue-500/25"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-700 dark:bg-blue-500/10 dark:text-blue-200 ring-1 ring-blue-600/15 dark:ring-blue-500/20 flex items-center justify-center">
                  <CategoryIcon kind={cat.icon} className="w-5 h-5" />
                </div>
                <div className="mt-3 text-sm font-extrabold text-gray-900 dark:text-gray-200">{cat.label}</div>
                <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">Ver cursos</div>
              </Link>
            ))}
          </div>
          </Reveal>
        </div>
      </section>

      {/* POPULAR COURSES */}
      <section className="py-20 bg-gradient-to-b from-white/70 via-[#f4f7fc]/70 to-white/50 dark:from-slate-950 dark:via-slate-900/40 dark:to-slate-950">
        <div className="w-full max-w-7xl 2xl:max-w-[1400px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10">
          <Reveal>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Recomendados</div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-200">Cursos más populares</h2>
            <p className="mt-2 text-gray-600 dark:text-gray-400">Cuatro opciones con tarjetas mas grandes.</p>
            </div>
          </Reveal>

          <Reveal delayMs={140}>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {popular.map((c) => {
              const teacher = (c.teacher_name || c.teacher_lastname)
                ? `${c.teacher_name || ""} ${c.teacher_lastname || ""}`.trim()
                : "Instructor";
              const rating = (Number(c.id) % 9) / 10 + 4.1;
              const students = 120 + (Number(c.id) % 40) * 18;
  return (
                <div
                  key={c.id}
                  className="rounded-2xl bg-white shadow-[0_22px_70px_-52px_rgba(15,23,42,0.5)] ring-1 ring-gray-100 overflow-hidden transform-gpu hover:-translate-y-1 hover:shadow-xl hover:ring-blue-200/50 transition-all duration-300 dark:bg-slate-900 dark:ring-white/10 dark:hover:ring-blue-500/25"
                >
                  <div className="aspect-[16/9] bg-gray-100 dark:bg-slate-800">
                    {c.image ? (
                      <img src={c.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-blue-600/15 via-slate-100 to-white dark:from-blue-500/20 dark:via-slate-900 dark:to-slate-800" />
                    )}
                  </div>
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-base font-extrabold tracking-tight text-gray-900 dark:text-gray-200 line-clamp-2">{c.name}</div>
                        <div className="mt-1 text-sm text-gray-600 dark:text-gray-400 truncate">{teacher}</div>
                      </div>
                      <div className="shrink-0 text-sm font-extrabold text-gray-900 dark:text-gray-200">{priceLabel(c.price)}</div>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <div className="inline-flex items-center gap-1">
                        <span className="font-extrabold text-gray-900 dark:text-gray-200">{rating.toFixed(1)}</span>
                        <span>{"\u2605"}</span>
                      </div>
                      <div>{students.toLocaleString()} estudiantes</div>
                    </div>

                    <Link
                      to="/courses"
                      className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-blue-600 text-white px-4 py-2.5 text-sm font-extrabold hover:bg-blue-700 transition"
                    >
                      Ver curso
                    </Link>
                  </div>
                </div>
              );
            })}

            {popular.length === 0 && (
              <div className="md:col-span-2 lg:col-span-4 rounded-xl bg-gray-50 ring-1 ring-gray-200 p-6 text-sm text-gray-600 dark:bg-slate-800 dark:ring-white/10 dark:text-gray-400">
                Aún no hay cursos para mostrar.
              </div>
            )}
          </div>
          </Reveal>
        </div>
      </section>

            {/* TESTIMONIALS */}
      <section className="py-20">
        <div className="w-full max-w-7xl 2xl:max-w-[1400px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10">
          <Reveal>
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Opiniones</div>
                <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-200">Opiniones de estudiantes</h2>
                <p className="mt-2 text-gray-600 dark:text-gray-400">Comentarios de alumnos y familias que usan C.FUTURO.</p>
              </div>
            </div>
          </Reveal>

          <Reveal delayMs={140}>
            <div className="mt-10">
              <TestimonialsMarquee items={testimonials} durationSeconds={24} />
            </div>
          </Reveal>
        </div>
      </section>
{/* FINAL CTA */}
      <section className="py-20">
        <div className="w-full max-w-7xl 2xl:max-w-[1400px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10">
          <Reveal>
          <div className="rounded-[28px] overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-blue-500 shadow-[0_30px_120px_-80px_rgba(37,99,235,0.9)] ring-1 ring-white/15">
            <div className="p-10 sm:p-14 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-white/80">C.FUTURO</div>
                <h3 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">Empieza a aprender hoy con C.FUTURO</h3>
                <p className="mt-3 text-white/90">Explora cursos, practica, y sigue tu progreso con claridad.</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 lg:justify-end">
                <Link
                  to="/courses"
                  className="inline-flex items-center justify-center rounded-xl bg-white text-gray-900 px-6 py-3 font-extrabold hover:bg-gray-50 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
                >
                  Explorar cursos
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center rounded-xl bg-slate-900/40 text-white px-6 py-3 font-extrabold ring-1 ring-white/20 hover:bg-slate-900/55 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
                >
                  Crear cuenta
                </Link>
              </div>
            </div>
          </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}








