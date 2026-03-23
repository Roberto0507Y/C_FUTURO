import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest, ApiError, getAuthToken, subscribeAuthToken } from "../services/http";
import { logoutRequest, profileRequest } from "../services/auth.service";

import DashboardLayout from "../components/dashboard/DashboardLayout";
import StatCard from "../components/dashboard/StatCard";
import CourseCard from "../components/dashboard/CourseCard";
import { IconGrid, IconBook, IconWallet, IconUser } from "../components/dashboard/icons";
import { addToCart } from "../services/cart";
import { subscribeAppEvent } from "../services/appEvents";
import EmptyState from "../components/ui/EmptyState";

type Course = {
  id: number;
  name: string;
  description?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  classroom?: string | null;
  price?: number | null;
  image?: string | null;
};

type PaymentRow = {
  id: number;
  course_id: number;
  amount: number;
  payment_date: string | null;
  payment_method: string;
  status: "pendiente" | "pagado" | "cancelado" | string;
  course_name?: string;
  course_code?: string;
};

type TabKey = "dashboard" | "courses" | "catalog" | "payments" | "profile";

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

function isFreePrice(raw: unknown): boolean {
  const n = parsePrice(raw);
  return n !== null && n <= 0;
}

function priceLabelFrom(raw: unknown) {
  const n = parsePrice(raw);
  if (n === null) return "Sin precio";
  if (n <= 0) return "Gratis";
  return money(n);
}

function StatusPill({ status }: { status: string }) {
  const style =
    status === "pagado"
      ? "bg-green-50 text-green-700 ring-green-100"
      : status === "pendiente"
        ? "bg-amber-50 text-amber-800 ring-amber-100"
        : status === "cancelado"
          ? "bg-red-50 text-red-700 ring-red-100"
          : "bg-gray-50 text-gray-800 ring-gray-100";

  return (
    <span className={classNames("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ring-1", style)}>
      {status}
    </span>
  );
}

export default function StudentDashboardPage() {
  const navigate = useNavigate();

  const [token, setToken] = useState<string | null>(() => getAuthToken());
  useEffect(() => subscribeAuthToken((t) => setToken(t)), []);

  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [courses, setCourses] = useState<Course[]>([]);
  const [catalog, setCatalog] = useState<Course[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [catalogQ, setCatalogQ] = useState("");
  const [payments, setPayments] = useState<PaymentRow[]>([]);

  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profile, setProfile] = useState<any>(null);

  const paymentByCourseId = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of payments) {
      const prev = map.get(p.course_id);       if (prev === "pagado") continue;       if (p.status === "pagado" || !prev) map.set(p.course_id, p.status);
    }
    return map;
  }, [payments]);

  const refreshData = async () => {
    setLoading(true);
    setError("");

    if (!token) {
      setError("No hay token. Inicia sesión.");
      setLoading(false);
      return;
    }

    try {
      const [cRes, pRes] = await Promise.all([
        apiRequest("/api/my-courses"),
        apiRequest("/api/my-payments"),
      ]);

      setCourses(Array.isArray(cRes.data) ? (cRes.data as Course[]) : []);
      setPayments(Array.isArray(pRes.data) ? (pRes.data as PaymentRow[]) : []);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError("Sesión expirada o token inválido. Inicia sesión.");
        } else {
          const body = err.body as any;
          setError(body?.message || "Error cargando dashboard");
        }
      } else {
        setError("Error cargando dashboard");
      }
    } finally {
      setLoading(false);
    }
  };

  const refreshCatalog = async () => {
    setCatalogLoading(true);
    setCatalogError("");
    try {
      const res = await apiRequest("/api/public/courses");
      setCatalog(Array.isArray(res.data) ? (res.data as Course[]) : []);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setCatalogError(body?.message || "No se pudo cargar el catalogo");
      } else {
        setCatalogError("No se pudo cargar el catalogo");
      }
      setCatalog([]);
    } finally {
      setCatalogLoading(false);
    }
  };
  const refreshProfile = async () => {
    setProfileLoading(true);
    setProfileError("");

    try {
      const res = await profileRequest();
      setProfile((res.data as any)?.user ?? null);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setProfileError(body?.message || "No se pudo cargar el perfil");
      } else {
        setProfileError("No se pudo cargar el perfil");
      }
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const off1 = subscribeAppEvent("enrollments_changed", () => {
      refreshData().catch(() => null);
    });
    const off2 = subscribeAppEvent("payments_changed", () => {
      refreshData().catch(() => null);
    });
    const off3 = subscribeAppEvent("courses_changed", () => {
      // afecta catalogo y el listado general
      if (activeTab === "catalog") refreshCatalog().catch(() => null);
    });
    return () => { off1(); off2(); off3(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, token]);

  useEffect(() => {
    const run = () => {
      if (!token) return;
      refreshData().catch(() => null);
      if (activeTab === "catalog") refreshCatalog().catch(() => null);
    };
    const onVis = () => {
      if (!document.hidden) run();
    };
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, activeTab]);

  useEffect(() => {
    if (activeTab === "profile") {
      refreshProfile();
    }
    if (activeTab === "catalog") {
      refreshCatalog();
    }
  }, [activeTab]);

  const sidebarItems = useMemo(
    () => [
      { id: "dashboard", label: "Dashboard", icon: IconGrid },
      { id: "courses", label: "Mis cursos", icon: IconBook },
      { id: "catalog", label: "Explorar", icon: IconBook },
      { id: "payments", label: "Pagos", icon: IconWallet },
      { id: "profile", label: "Perfil", icon: IconUser },
    ],
    []
  );

  const stats = useMemo(() => {
    const total = courses.length;
    const locked = courses.filter((c) => {
      const price = Number((c as any).price || 0);
      const isFree = !Number.isFinite(price) || price <= 0;
      if (isFree) return false;
      return (paymentByCourseId.get(c.id) || "pendiente") !== "pagado";
      }).length;
    const paid = payments.filter((p) => p.status === "pagado").reduce((s, p) => s + Number(p.amount || 0), 0);
    return { total, locked, paid };
  }, [courses, payments, paymentByCourseId]);

  const welcomeName = `${profile?.first_name || ""} ${profile?.last_name || ""}`.trim();

  return (
    <DashboardLayout
      title="Alumno"
      items={sidebarItems}
      activeId={activeTab}
      onSelect={(id) => setActiveTab(id as TabKey)}
    >
      {error && (
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-red-100 p-5">
          <div className="text-sm font-bold text-red-700">{error}</div>
          <div className="mt-2">
            <button className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700" onClick={() => navigate("/login")}>
              Ir a iniciar sesión
            </button>
          </div>
        </div>
      )}

      {!error && (
        <div className="space-y-6">
          {/* Hero */}
          <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Tu aprendizaje</div>
                <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
                  {welcomeName ? `Bienvenido, ${welcomeName}` : "Bienvenido"}
                </h1>
                <p className="mt-2 text-gray-600">
                  Continua donde lo dejaste. Los cursos se desbloquean automaticamente cuando el pago se confirma.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700"
                  onClick={refreshData}
                  disabled={loading}
                >
                  {loading ? "Actualizando..." : "Actualizar"}
                </button>
                <button
                  className="px-4 py-2 rounded-xl bg-white text-gray-800 font-bold ring-1 ring-gray-200 hover:bg-gray-50"
                  onClick={async () => {
                    await logoutRequest();
                    navigate("/login");
                  }}
                >
                  Cerrar sesión
                </button>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Cursos" value={String(stats.total)} hint="Inscritos" tone="blue" />
            <StatCard label="Bloqueados" value={String(stats.locked)} hint="Pendientes de pago" tone="amber" />
            <StatCard label="Pagos" value={money(stats.paid)} hint="Confirmados" tone="green" />
          </div>

          {/* Tabs */}
          <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
            <div className="px-6 pt-5">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "dashboard", label: "Resumen" },
                    { id: "courses", label: "Mis cursos" },
                    { id: "catalog", label: "Explorar" },
                    { id: "payments", label: "Pagos" },
                    { id: "profile", label: "Perfil" },
                  ] as const
                ).map((t) => {
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setActiveTab(t.id)}
                      className={classNames(
                        "px-3 py-2 rounded-xl text-sm font-extrabold",
                        active ? "bg-blue-50 text-blue-700 ring-1 ring-blue-100" : "text-gray-800 hover:bg-gray-50"
                      )}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-6 pb-6 pt-4">
              {loading && <div className="text-gray-600">Cargando...</div>}

              {!loading && activeTab === "dashboard" && (
                <div>
                  <div className="text-sm font-extrabold text-gray-900">Tu biblioteca</div>
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {courses.slice(0, 6).map((c) => {
                      const isFree = isFreePrice(c.price);
                      const status = paymentByCourseId.get(c.id) || "pendiente";
                      const unlocked = isFree || status === "pagado";
                      return (
                        <CourseCard
                          key={c.id}
                          title={c.name}
                          teacherName={c.classroom ? `Aula: ${c.classroom}` : undefined}
                          priceLabel={priceLabelFrom(c.price)}
                          thumbnailUrl={c.image || null}
                          locked={!unlocked}
                          lockedMessage="Este curso se desbloqueara despues de confirmar el pago."
                          action={
                            <button
                              className={classNames(
                                "w-full px-4 py-2 rounded-xl font-extrabold transition",
                                unlocked
                                  ? "bg-blue-600 text-white hover:bg-blue-700"
                                  : "bg-gray-100 text-gray-400 cursor-not-allowed"
                              )}
                              disabled={!unlocked}
                              onClick={() => navigate(`/course/${c.id}`)}
                            >
                              Entrar al curso
                            </button>
                          }
                        />
                      );
                    })}
                  </div>
                  {courses.length === 0 && (
                    <div className="mt-4">
                      <EmptyState
                        title="Aún no tienes cursos"
                        description="Cuando se confirme tu inscripción, tus cursos aparecerán aquí."
                        action={(
                          <button
                            type="button"
                            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 transition"
                            onClick={() => setActiveTab("catalog")}
                          >
                            Explorar cursos
                          </button>
                        )}
                      />
                    </div>
                  )}
                </div>
              )}

              {!loading && activeTab === "courses" && (
                <div>
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-extrabold text-gray-900">Mis cursos</div>
                    <div className="text-sm text-gray-600">{courses.length} en total</div>
                  </div>

                  {courses.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState
                        title="Aún no estás inscrito en cursos"
                        description="Explora el catálogo y agrega cursos al carrito para inscribirte."
                        action={(
                          <button
                            type="button"
                            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 transition"
                            onClick={() => setActiveTab("catalog")}
                          >
                            Ver catálogo
                          </button>
                        )}
                      />
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {courses.map((c) => {
                        const isFree = isFreePrice(c.price);
                        const status = paymentByCourseId.get(c.id) || "pendiente";
                        const unlocked = isFree || status === "pagado";
                        return (
                          <CourseCard
                            key={c.id}
                            title={c.name}
                            teacherName={c.description ? c.description : undefined}
                            priceLabel={priceLabelFrom(c.price)}
                            thumbnailUrl={c.image || null}
                            locked={!unlocked}
                            lockedMessage="Este curso se desbloqueara despues de confirmar el pago."
                            action={
                              <button
                                className={classNames(
                                  "w-full px-4 py-2 rounded-xl font-extrabold transition",
                                  unlocked
                                    ? "bg-blue-600 text-white hover:bg-blue-700"
                                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                                )}
                                disabled={!unlocked}
                                onClick={() => navigate(`/course/${c.id}`)}
                              >
                                Entrar al curso
                              </button>
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              
              {!loading && activeTab === "catalog" && (
                <div>
                  <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                    <div>
                      <div className="text-sm font-extrabold text-gray-900">Explorar cursos</div>
                      <div className="mt-1 text-sm text-gray-600">Agrega cursos al carrito y compra desde la pagina de Cursos.</div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="relative">
                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" width="18" height="18" viewBox="0 0 24 24" fill="none">
                          <path d="M21 21l-4.3-4.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                          <path d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z" stroke="currentColor" strokeWidth="2" />
                        </svg>
                        <input
                          value={catalogQ}
                          onChange={(e) => setCatalogQ(e.target.value)}
                          className="w-full sm:w-[360px] pl-10 pr-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 text-sm"
                          placeholder="Buscar cursos..."
                        />
                      </div>
                      <button
                        className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
                        onClick={() => navigate("/checkout")}
                      >
                        Ir a comprar
                      </button>
                    </div>
                  </div>

                  {catalogLoading && <div className="mt-4 text-gray-600">Cargando catalogo...</div>}
                  {catalogError && <div className="mt-4 text-red-700 font-semibold">{catalogError}</div>}

                  {!catalogLoading && !catalogError && (
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {catalog
                        .filter((c) => {
                          const term = catalogQ.trim().toLowerCase();
                          if (!term) return true;
                          return (`${c.name} ${c.description || ""}`.toLowerCase()).includes(term);
                        })
                        .map((c) => {
                          return (
                            <CourseCard
                              key={c.id}
                              title={c.name}
                              teacherName={c.description || undefined}
                              priceLabel={priceLabelFrom(c.price)}
                              thumbnailUrl={(c as any).image || null}
                              locked={false}
                              action={
                                <button
                                  className="w-full px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                                  onClick={() => {
                                    addToCart({
                                      course_id: c.id,
                                      name: c.name,
                                      price: Number(parsePrice(c.price) ?? 0),
                                      image: (c as any).image || null,
                                      teacher_name: null,
                                      teacher_lastname: null,
                                    });
                                    navigate("/checkout");
                                  }}
                                >
                                  Agregar al carrito
                                </button>
                              }
                            />
                          );
                        })}

                      {catalog.length === 0 && (
                        <div className="col-span-full">
                        <EmptyState
                          title="No hay cursos disponibles"
                          description="Vuelve más tarde, pronto habrá nuevos cursos publicados."
                          compact
                        />
                      </div>
                      )}
                    </div>
                  )}
                </div>
              )}
{!loading && activeTab === "payments" && (
                <div>
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-extrabold text-gray-900">Pagos</div>
                    <div className="text-sm text-gray-600">Historial</div>
                  </div>

                  {payments.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState
                        title="Aún no hay pagos"
                        description="Aquí verás tus pagos y el estado de confirmación."
                        compact
                      />
                    </div>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead>
                          <tr className="text-left text-gray-500 border-b">
                            <th className="py-3 pr-6">Curso</th>
                            <th className="py-3 pr-6">Monto</th>
                            <th className="py-3 pr-6">Método</th>
                            <th className="py-3 pr-6">Fecha</th>
                            <th className="py-3">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {payments.map((p) => (
                            <tr key={p.id} className="border-b last:border-0">
                              <td className="py-3 pr-6 text-gray-900 font-semibold">
                                {p.course_name || `Curso #${p.course_id}`}
                              </td>
                              <td className="py-3 pr-6 text-gray-700 font-semibold">{money(p.amount)}</td>
                              <td className="py-3 pr-6 text-gray-700">{p.payment_method}</td>
                              <td className="py-3 pr-6 text-gray-700">
                                {p.payment_date ? new Date(p.payment_date).toLocaleString() : "-"}
                              </td>
                              <td className="py-3"><StatusPill status={p.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {!loading && activeTab === "profile" && (
                <div>
                  <div className="text-sm font-extrabold text-gray-900">Perfil</div>

                  {profileLoading && <div className="mt-3 text-gray-600">Cargando perfil...</div>}
                  {profileError && <div className="mt-3 text-red-700 font-semibold">{profileError}</div>}

                  {!profileLoading && !profileError && (
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Nombre</div>
                        <div className="mt-2 text-lg font-extrabold text-gray-900">{profile?.first_name} {profile?.last_name}</div>
                      </div>
                      <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Correo</div>
                        <div className="mt-2 text-lg font-extrabold text-gray-900">{profile?.email}</div>
                      </div>
                      <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Rol</div>
                        <div className="mt-2 text-lg font-extrabold text-gray-900">{profile?.role}</div>
                      </div>
                      <div className="rounded-2xl bg-white ring-1 ring-gray-100 p-5">
                        <div className="text-sm font-extrabold text-gray-900">Seguridad</div>
                        <div className="mt-2 text-sm text-gray-600">
                          Si olvidaste tu contrasena, usa la opcion "Olvidaste tu contrasena" desde el login.
                        </div>
                        <div className="mt-3">
                          <button className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700" onClick={() => navigate("/forgot-password")}>
                            Recuperar contrasena
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
















