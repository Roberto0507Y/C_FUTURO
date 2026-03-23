import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import CourseCard from "../components/dashboard/CourseCard";
import { ApiError, apiRequest, getAuthToken, subscribeAuthToken } from "../services/http";
import { addToCart, getCartItems, subscribeCart, type CartItem } from "../services/cart";

type Course = {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  price?: number | string | null;
  classroom?: string | null;
  teacher_name?: string | null;
  teacher_lastname?: string | null;
  image?: string | null;
};

type TokenPayload = {
  id: number;
  role?: string;
};

function parseJwtPayload(token: string): TokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function money(n: number) {
  const value = Number(n || 0);
  try {
    return new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(value);
  } catch {
    return `Q${value.toFixed(2)}`;
  }
}

function parsePrice(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function priceLabelFrom(raw: unknown) {
  const n = parsePrice(raw);
  if (n === null) return "Sin precio";
  if (n <= 0) return "Gratis";
  return money(n);
}

export default function CoursesPage() {
  const navigate = useNavigate();

  const [token, setToken] = useState<string | null>(() => getAuthToken());
  const payload = useMemo(() => (token ? parseJwtPayload(token) : null), [token]);
  const isStudent = payload?.role === "student" || payload?.role === "alumno";

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [authRequired, setAuthRequired] = useState(false);

  const [q, setQ] = useState("");

  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());

  const cartCourseIds = useMemo(() => new Set(cartItems.map((x) => Number(x.course_id))), [cartItems]);

  const [myCourseIds, setMyCourseIds] = useState<Set<number>>(() => new Set());
  const [paymentByCourseId, setPaymentByCourseId] = useState<Map<number, string>>(() => new Map());

  useEffect(() => {
    return subscribeAuthToken((t) => setToken(t));
  }, []);

  useEffect(() => {
    return subscribeCart((items) => setCartItems(items));
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setAuthRequired(false);

    (async () => {
      try {
        const res = await apiRequest("/api/public/courses");
        if (!alive) return;
        setCourses(Array.isArray(res.data) ? (res.data as Course[]) : []);
      } catch (err) {
        if (!alive) return;
        if (err instanceof ApiError) {
          if (err.status === 401 || err.status === 403) {
            setAuthRequired(true);
            setError("");
          } else {
            const msg = (err.body as any)?.message || "Error cargando cursos";
            setError(String(msg));
          }
          return;
        }
        setError("Error cargando cursos");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;

    (async () => {
      if (!payload || !isStudent) {
        setMyCourseIds(new Set());
        setPaymentByCourseId(new Map());
        return;
      }

      try {
        const [cRes, pRes] = await Promise.all([
          apiRequest("/api/my-courses"),
          apiRequest("/api/my-payments"),
        ]);

        if (!alive) return;

        const ids = new Set<number>();
        const cArr = Array.isArray(cRes.data) ? (cRes.data as any[]) : [];
        for (const x of cArr) {
          const id = Number((x as any)?.id ?? (x as any)?.course_id ?? (x as any)?.courseId);
          if (Number.isFinite(id)) ids.add(id);
        }

        const map = new Map<number, string>();
        const pArr = Array.isArray(pRes.data) ? (pRes.data as any[]) : [];
        for (const p of pArr) {
          const cid = Number((p as any)?.course_id ?? (p as any)?.courseId);
          if (!Number.isFinite(cid)) continue;
          map.set(cid, String((p as any)?.status ?? ""));
        }

        setMyCourseIds(ids);
        setPaymentByCourseId(map);
      } catch {
        // Si falla, no bloqueamos el catalogo. Solo no mostramos estados.
      }
    })();

    return () => {
      alive = false;
    };
  }, [payload, isStudent]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return courses;
    return courses.filter((c) => {
      const s = `${c.name} ${c.code} ${c.description || ""} ${c.teacher_name || ""} ${c.teacher_lastname || ""}`.toLowerCase();
      return s.includes(term);
    });
  }, [courses, q]);

  const addCourseToCart = (course: Course) => {
    addToCart({
      course_id: Number(course.id),
      name: course.name,
      price: Number(parsePrice(course.price) ?? 0),
      image: course.image ?? null,
      teacher_name: course.teacher_name ?? null,
      teacher_lastname: course.teacher_lastname ?? null,
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      <div className="w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10 py-8 space-y-6">
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Catalogo</div>
              <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">Cursos</h1>
              <p className="mt-2 text-gray-600">Agrega cursos al carrito y completa la compra cuando inicies sesion.</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M21 21l-4.3-4.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z" stroke="currentColor" strokeWidth="2" />
                </svg>
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="w-full sm:w-[360px] pl-10 pr-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 text-sm"
                  placeholder="Buscar por nombre, codigo o maestro..."
                />
              </div>

              <button
                className={classNames(
                  "px-4 py-2.5 rounded-xl font-extrabold",
                  cartItems.length === 0 ? "bg-white text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50" : "bg-blue-600 text-white hover:bg-blue-700"
                )}
                onClick={() => navigate("/checkout")}
              >
                Checkout ({cartItems.length})
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-white shadow-sm ring-1 ring-red-100 p-5">
            <div className="text-sm font-semibold text-red-700">{error}</div>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6 text-gray-600">Cargando...</div>
        ) : authRequired ? (
          <div className="rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-8">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Catalogo</div>
            <div className="mt-2 text-2xl font-extrabold tracking-tight text-gray-900">No autorizado</div>
            <div className="mt-2 text-gray-600">Inicia sesion para continuar.</div>
            <div className="mt-5 flex flex-col sm:flex-row gap-3">
              <button
                className="px-6 py-3 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
                onClick={() => {
                  localStorage.setItem("post_login_redirect", "/courses");
                  navigate("/login");
                }}
              >
                Iniciar sesion
              </button>
              <Link
                to="/register"
                className="px-6 py-3 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 text-center"
              >
                Crear cuenta
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((c) => {
              const courseId = Number(c.id);
              const inCart = cartCourseIds.has(courseId);
              const price = Number(parsePrice(c.price) ?? 0);
              const isFree = !Number.isFinite(price) || price <= 0;

              const payStatus = paymentByCourseId.get(courseId) || "";
              const enrolled = myCourseIds.has(courseId);
              const pending = payStatus === "pendiente";
              const subscribed = enrolled || payStatus === "pagado";
              const statusLabel = pending ? "pago pendiente" : subscribed ? "suscrito" : payStatus === "cancelado" ? "cancelado" : "";

              return (
                <CourseCard
                  key={c.id}
                  title={c.name}
                  teacherName={
                    c.teacher_name || c.teacher_lastname
                      ? `Maestro: ${(c.teacher_name || "")} ${(c.teacher_lastname || "")}`.trim()
                      : "Maestro: (sin asignar)"
                  }
                  priceLabel={priceLabelFrom(c.price)}
                  thumbnailUrl={c.image || null}
                  locked={false}
                  action={
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          className={classNames(
                            "px-4 py-2 rounded-xl font-extrabold ring-1 transition",
                            inCart || pending || subscribed
                              ? "bg-gray-50 text-gray-400 ring-gray-200 cursor-not-allowed"
                              : "bg-white text-gray-800 ring-gray-200 hover:bg-gray-50"
                          )}
                          disabled={inCart || pending || subscribed}
                          onClick={() => addCourseToCart(c)}
                        >
                          {subscribed ? "Suscrito" : pending ? "Pendiente" : inCart ? "En carrito" : "Agregar"}
                        </button>

                        <button
                          className={classNames(
                            "px-4 py-2 rounded-xl font-extrabold transition",
                            subscribed
                              ? "bg-blue-600 text-white hover:bg-blue-700"
                              : pending
                                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                                : "bg-blue-600 text-white hover:bg-blue-700"
                          )}
                          disabled={pending}
                          onClick={() => {
                            if (subscribed) {
                              navigate("/dashboard");
                              return;
                            }

                            if (!inCart) addCourseToCart(c);
                            navigate("/checkout");
                          }}
                        >
                          {subscribed ? "Entrar" : pending ? "Pago pendiente" : isFree ? "Inscribirme" : "Comprar"}
                        </button>
                      </div>

                      <div className="text-xs text-gray-500">
                        {c.code ? `Codigo: ${c.code}` : ""}
                        {c.classroom ? ` · Aula: ${c.classroom}` : ""}
                        {statusLabel ? ` · Estado: ${statusLabel}` : ""}
                      </div>
                    </div>
                  }
                />
              );
            })}

            {filtered.length === 0 && (
              <div className="col-span-full rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6 text-gray-600">
                No hay cursos que coincidan con tu busqueda.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}



