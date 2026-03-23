import fs from "fs";

const p = "client/src/pages/HomePage.tsx";
let s = fs.readFileSync(p, "utf8");

// 1) Refetch courses periodically + on focus/visibility.
const reFetch = /const \[courses, setCourses\] = useState<Course\[\]>\(\[\]\);\s*useEffect\(\(\) => \{[\s\S]*?\}, \[\]\);\s*/m;
if (reFetch.test(s)) {
  s = s.replace(
    reFetch,
    `const [courses, setCourses] = useState<Course[]>([]);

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
`
  );
}

// 2) Popular: show up to 4.
const rePopular = /const popular = useMemo\(\(\) => \{[\s\S]*?\}, \[courses, featured\]\);/m;
if (rePopular.test(s)) {
  s = s.replace(
    rePopular,
    `const popular = useMemo(() => {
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
  }, [courses, featured]);`
  );
}

// 3) Popular section UI: 4 cards grid and copy.
s = s.replace(
  "Tres opciones con tarjetas mas grandes.",
  "Cuatro opciones con tarjetas mas grandes."
);

s = s.replace(
  'className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8"',
  'className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8"'
);

// 4) Empty state message + span.
const reEmpty = /\{popular\.length === 0 && \(\s*\n\s*<div className=\"md:col-span-3[\s\S]*?Aun no hay cursos suficientes para mostrar populares\.[\s\S]*?<\/div>\s*\n\s*\)\}/m;
if (reEmpty.test(s)) {
  s = s.replace(
    reEmpty,
    `{popular.length === 0 && (
              <div className="md:col-span-2 lg:col-span-4 rounded-xl bg-gray-50 ring-1 ring-gray-200 p-6 text-sm text-gray-600 dark:bg-slate-800 dark:ring-white/10 dark:text-gray-400">
                Aun no hay cursos para mostrar.
              </div>
            )}`
  );
}

fs.writeFileSync(p, s, "utf8");
console.log("[patch] home popular: 4 cards + auto refresh");
