import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiDownload, apiRequest, ApiError, getAuthToken, subscribeAuthToken } from "../services/http";
import { profileRequest } from "../services/auth.service";

import DashboardLayout from "../components/dashboard/DashboardLayout";
import StatCard from "../components/dashboard/StatCard";
import AdminUsersSection from "../components/admin/AdminUsersSection";
import AdminReportsSection from "../components/admin/AdminReportsSection";
import Sparkline from "../components/dashboard/charts/Sparkline";
import { IconGrid, IconUser, IconBook, IconWallet, IconChart } from "../components/dashboard/icons";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import Avatar from "../components/ui/Avatar";
import EmptyState from "../components/ui/EmptyState";
import { useToast } from "../components/ui/ToastProvider";
import { emitAppEvent, subscribeAppEvent } from "../services/appEvents";

type TabKey = "dashboard" | "users" | "courses" | "payments" | "transactions" | "reports" | "profile";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}


function Modal({ open, title, children, onClose }: { open: boolean; title: string; children: React.ReactNode; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute inset-0 flex items-start justify-center p-4 sm:p-8 overflow-hidden">
        <div className="w-full max-w-4xl max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-4rem)] rounded-2xl bg-white shadow-xl ring-1 ring-black/5 dark:bg-slate-900 dark:ring-white/10 flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 dark:border-white/10 flex items-center justify-between">
            <div className="text-lg font-extrabold text-gray-900 dark:text-gray-200">{title}</div>
            <button className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800" onClick={onClose} aria-label="Cerrar">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="p-6 overflow-y-auto">{children}</div>
        </div>
      </div>
    </div>
  );
}
type AdminStats = {
  total_users: number;
  total_courses: number;
  total_payments: number;
  total_revenue: number;
};

type UserRow = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  phone?: string | null;
  created_at?: string;
};

type CourseRow = {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  teacher_id?: number | null;
  price?: number | null;
  payment_link?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  classroom?: string | null;
  teacher_first_name?: string | null;
  teacher_last_name?: string | null;
  teacher_email?: string | null;
  status?: string | null;
};

type PaymentRow = {
  id: number;
  student_id: number;
  course_id: number;
  amount: number;
  payment_date: string | null;
  payment_method: string;
  status: "pendiente" | "pagado" | "cancelado" | string;
  voucher_key?: string | null;
  voucher_filename?: string | null;
  first_name: string;
  last_name: string;
  email: string;
  course_name: string;
  course_code: string;
};

type CourseStudentRow = {
  student_id: number;
  first_name: string;
  last_name: string;
  email: string;
  enrollment_status: "activo" | "cancelado" | "completado" | string;
  payment_status: "pendiente" | "pagado" | "cancelado" | string;
};
function money(n: number) {
  const value = Number(n || 0);
  try {
    return new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(value);
  } catch {
    return `Q${value.toFixed(2)}`;
  }
}

function StatusPill({ status }: { status: string }) {
  const style =
    status === "pagado" || status === "activo"
      ? "bg-green-50 text-green-700 ring-green-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/20"
      : status === "pendiente"
        ? "bg-amber-50 text-amber-800 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20"
        : status === "cancelado"
          ? "bg-red-50 text-red-700 ring-red-100 dark:bg-red-500/10 dark:text-red-200 dark:ring-red-500/20"
          : status === "completado"
            ? "bg-blue-50 text-blue-700 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20"
            : "bg-gray-50 text-gray-800 ring-gray-100 dark:bg-slate-800 dark:text-gray-200 dark:ring-white/10";

  return (
    <span className={classNames("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ring-1", style)}>
      {status}
    </span>
  );
}


type TxState = "autorizado" | "rechazado" | "pendiente";

function txStateFromPaymentStatus(status: string): TxState {
  const s = String(status || "").toLowerCase().trim();
  if (s === "pagado") return "autorizado";
  if (s === "cancelado") return "rechazado";
  return "pendiente";
}

function TxStatePill({ state }: { state: TxState }) {
  const style =
    state === "autorizado"
      ? "bg-emerald-50 text-emerald-800 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/20"
      : state === "rechazado"
        ? "bg-red-50 text-red-800 ring-red-100 dark:bg-red-500/10 dark:text-red-200 dark:ring-red-500/20"
        : "bg-amber-50 text-amber-900 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20";

  return (
    <span className={classNames("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ring-1", style)}>
      {state}
    </span>
  );
}

function AdminTransactionsSection({
  payments,
  loading,
  error,
}: {
  payments: PaymentRow[];
  loading: boolean;
  error: string;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | TxState>("todos");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const rows = useMemo(() => {
    const base = Array.isArray(payments) ? payments : [];
    const copy = [...base];
    copy.sort((a, b) => Number(b.id) - Number(a.id));
    return copy.map((p) => ({ ...p, tx_state: txStateFromPaymentStatus(p.status) }));
  }, [payments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      const okState = statusFilter === "todos" ? true : (r as any).tx_state === statusFilter;
      if (!okState) return false;
      if (!q) return true;
      const name = `${String(r.first_name || "")} ${String(r.last_name || "")}`.trim().toLowerCase();
      const email = String(r.email || "").trim().toLowerCase();
      const idStr = String(r.id || "");
      const course = `${String(r.course_name || "")} ${String(r.course_code || "")}`.trim().toLowerCase();
      return name.includes(q) || email.includes(q) || idStr.includes(q) || course.includes(q);
    });
  }, [rows, query, statusFilter]);

  useEffect(() => setPage(1), [query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page]);

  const pageButtons = useMemo(() => {
    const tp = totalPages;
    const cur = page;
    const out: Array<number | "..."> = [];
    if (tp <= 7) {
      for (let i = 1; i <= tp; i++) out.push(i);
      return out;
    }
    out.push(1);
    const left = Math.max(2, cur - 2);
    const right = Math.min(tp - 1, cur + 2);
    if (left > 2) out.push("...");
    for (let i = left; i <= right; i++) out.push(i);
    if (right < tp - 1) out.push("...");
    out.push(tp);
    return out;
  }, [page, totalPages]);

  return (
    <div className="w-full">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Pagos</div>
          <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-200">Transacciones</div>
          <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            Consulta el estado (autorizado o rechazado) y el numero de transaccion.
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por ID, estudiante, correo o curso..."
            className="w-full sm:w-[360px] rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 shadow-sm outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:bg-slate-900 dark:border-white/10 dark:text-gray-100 dark:focus:ring-blue-500/20"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-extrabold text-gray-900 shadow-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:bg-slate-900 dark:border-white/10 dark:text-gray-100 dark:focus:ring-blue-500/20"
          >
            <option value="todos">Todos</option>
            <option value="autorizado">Autorizado</option>
            <option value="rechazado">Rechazado</option>
            <option value="pendiente">Pendiente</option>
          </select>

          <div className="rounded-2xl bg-gray-50 px-4 py-2.5 text-sm font-extrabold text-gray-900 ring-1 ring-gray-200 dark:bg-slate-900 dark:text-gray-100 dark:ring-white/10">
            {filtered.length} {filtered.length === 1 ? "registro" : "registros"}
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 overflow-hidden dark:bg-slate-950 dark:ring-white/10">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-slate-900 dark:text-gray-400">
              <tr>
                <th className="px-5 py-3 text-left font-extrabold">Numero</th>
                <th className="px-5 py-3 text-left font-extrabold">Estudiante</th>
                <th className="px-5 py-3 text-left font-extrabold">Correo</th>
                <th className="px-5 py-3 text-left font-extrabold">Estado</th>
                <th className="px-5 py-3 text-left font-extrabold">Fecha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/10">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-gray-600 dark:text-gray-300">Cargando transacciones...</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-red-700 font-bold">{error}</td>
                </tr>
              ) : pageRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6">
                    <EmptyState title="Sin transacciones" description="Aun no hay pagos registrados para mostrar." compact />
                  </td>
                </tr>
              ) : (
                pageRows.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/60 transition dark:hover:bg-white/5">
                    <td className="px-5 py-4">
                      <div className="font-extrabold text-gray-900 dark:text-gray-100">#{p.id}</div>
                      <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                        {(p.payment_method || "").toUpperCase()} · {p.course_code}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-extrabold text-gray-900 dark:text-gray-100">
                        {String(p.first_name || "").trim()} {String(p.last_name || "").trim()}
                      </div>
                      <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 truncate max-w-[420px]">{p.course_name}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-gray-900 dark:text-gray-100">{p.email}</div>
                    </td>
                    <td className="px-5 py-4">
                      <TxStatePill state={(p as any).tx_state as TxState} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-gray-700 dark:text-gray-300">{formatDateTimeShort(p.payment_date)}</div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > pageSize && !loading && !error && (
          <div className="px-5 py-4 border-t border-gray-100 dark:border-white/10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-gray-600 dark:text-gray-300">
              Pagina <span className="font-extrabold text-gray-900 dark:text-gray-100">{page}</span> de{" "}
              <span className="font-extrabold text-gray-900 dark:text-gray-100">{totalPages}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                className="px-3.5 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50 transition dark:bg-slate-900 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-800"
                onClick={() => setPage((p2) => Math.max(1, p2 - 1))}
                disabled={page <= 1}
              >
                ← Anterior
              </button>

              {pageButtons.map((b, idx) =>
                b === "..." ? (
                  <span key={`dots-${idx}`} className="px-2 text-gray-400">
                    ...
                  </span>
                ) : (
                  <button
                    key={b}
                    onClick={() => setPage(b)}
                    className={classNames(
                      "min-w-10 px-3.5 py-2 rounded-xl text-sm font-extrabold ring-1 transition",
                      b === page
                        ? "bg-blue-600 text-white ring-blue-600"
                        : "bg-white text-gray-800 ring-gray-200 hover:bg-gray-50 dark:bg-slate-900 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-800"
                    )}
                  >
                    {b}
                  </button>
                )
              )}

              <button
                className="px-3.5 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50 transition dark:bg-slate-900 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-800"
                onClick={() => setPage((p2) => Math.min(totalPages, p2 + 1))}
                disabled={page >= totalPages}
              >
                Siguiente →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
function formatDateTimeShort(value: any) {
  if (!value) return "-";
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return "-";
  try {
    return new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeStyle: "short" }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

function formatPts(value: any) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "-";
  const s = Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
  return `${s} pts`;
}

type TaskState = "activa" | "vencida" | "borrador";

function taskStateFromAssignment(a: any): TaskState {
  const raw = String(a?.status || a?.state || "").toLowerCase();
  if (raw === "draft" || raw === "borrador") return "borrador";

  const due = a?.due_at || a?.due_date || a?.due;
  if (due) {
    const d = new Date(String(due));
    if (!Number.isNaN(d.getTime()) && d.getTime() < Date.now()) return "vencida";
  }

  return "activa";
}

function TaskStatePill({ state }: { state: TaskState }) {
  const style =
    state === "activa"
      ? "bg-blue-50 text-blue-700 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20"
      : state === "vencida"
        ? "bg-amber-50 text-amber-800 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20"
        : "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-gray-200 dark:ring-white/10";

  const label = state === "activa" ? "Activa" : state === "vencida" ? "Vencida" : "Borrador";

  return (
    <span className={classNames("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ring-1", style)}>
      {label}
    </span>
  );
}
function monthKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function seriesByMonth(dates: Array<string | null | undefined>, months = 6) {
  const now = new Date();
  const keys: string[] = [];
  const map = new Map<string, number>();

  for (let i = months - 1; i >= 0; i--) {
    const x = new Date(now);
    x.setMonth(now.getMonth() - i);
    const k = monthKey(x);
    keys.push(k);
    map.set(k, 0);
  for (const s of dates) {
    if (!s) continue;
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) continue;
    const k = monthKey(d);
    if (map.has(k)) map.set(k, (map.get(k) || 0) + 1);
  }
  }

  return { keys, values: keys.map((k) => map.get(k) || 0) };
}

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [token, setToken] = useState<string | null>(() => getAuthToken());

  useEffect(() => subscribeAuthToken((t) => setToken(t)), []);
  useEffect(() => {
    if (!token) navigate("/login", { replace: true });
  }, [token, navigate]);
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");

  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [profile, setProfile] = useState<any>(null);
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [profileEditSaving, setProfileEditSaving] = useState(false);
  const [profileEditDraft, setProfileEditDraft] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
  });

  const [resetPassOpen, setResetPassOpen] = useState(false);
  const [resetPassLoading, setResetPassLoading] = useState(false);

  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");
  const [stats, setStats] = useState<AdminStats | null>(null);

  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [users, setUsers] = useState<UserRow[]>([]);


  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState("");
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [courseQuery, setCourseQuery] = useState("");
  const [coursePage, setCoursePage] = useState(1);

  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [paymentsError, setPaymentsError] = useState("");
  const [payments, setPayments] = useState<PaymentRow[]>([]);

  const [notice, setNotice] = useState("");
  const [courseStudentsOpen, setCourseStudentsOpen] = useState(false);
  const [courseStudentsCourse, setCourseStudentsCourse] = useState<CourseRow | null>(null);
  const [courseStudentsLoading, setCourseStudentsLoading] = useState(false);
  const [courseStudentsError, setCourseStudentsError] = useState("");
  const [courseStudents, setCourseStudents] = useState<CourseStudentRow[]>([]);
  const [expelOpen, setExpelOpen] = useState(false);
  const [expelLoading, setExpelLoading] = useState(false);
  const [expelCourseId, setExpelCourseId] = useState<number | null>(null);
  const [expelStudent, setExpelStudent] = useState<CourseStudentRow | null>(null);
  const [deleteCourseOpen, setDeleteCourseOpen] = useState(false);
  const [deleteCourseLoading, setDeleteCourseLoading] = useState(false);
  const [deleteCourseTarget, setDeleteCourseTarget] = useState<CourseRow | null>(null);

  const [courseContentOpen, setCourseContentOpen] = useState(false);
  const [courseContentCourse, setCourseContentCourse] = useState<CourseRow | null>(null);
  const [courseContentLoading, setCourseContentLoading] = useState(false);
  const [courseContentError, setCourseContentError] = useState("");
  const [courseContentAssignments, setCourseContentAssignments] = useState<any[]>([]);
  const [courseContentMaterials, setCourseContentMaterials] = useState<any[]>([]);
  const [courseContentQuizzes, setCourseContentQuizzes] = useState<any[]>([]);

  const [pricingOpen, setPricingOpen] = useState(false);
  const [pricingCourse, setPricingCourse] = useState<CourseRow | null>(null);
  const [pricingSaving, setPricingSaving] = useState(false);
  const [pricingError, setPricingError] = useState("");
  const [pricingDraft, setPricingDraft] = useState({ price: "", payment_link: "" });

  const [savingUserRoleId, setSavingUserRoleId] = useState<number | null>(null);
  const [savingPaymentId, setSavingPaymentId] = useState<number | null>(null);
  const [downloadingVoucherId, setDownloadingVoucherId] = useState<number | null>(null);
  const coursePageSize = 10;

  const filteredCourses = useMemo(() => {
    const q = courseQuery.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((c) => {
      const teacherName = `${c.teacher_first_name || ""} ${c.teacher_last_name || ""}`.trim();
      const hay = `${c.name || ""} ${c.code || ""} ${teacherName} ${c.teacher_email || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [courses, courseQuery]);

  const courseTotalPages = Math.max(1, Math.ceil(filteredCourses.length / coursePageSize));

  useEffect(() => {
    setCoursePage(1);
  }, [courseQuery]);

  useEffect(() => {
    if (coursePage > courseTotalPages) setCoursePage(courseTotalPages);
  }, [coursePage, courseTotalPages]);

  const pagedCourses = useMemo(() => {
    const start = (coursePage - 1) * coursePageSize;
    return filteredCourses.slice(start, start + coursePageSize);
  }, [filteredCourses, coursePage]);

  const coursePageButtons = useMemo(() => {
    const totalPages = courseTotalPages;
    const page = coursePage;

    const out: Array<number | "..."> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) out.push(i);
      return out;
    }

    const push = (v: number | "...") => out.push(v);
    push(1);

    const left = Math.max(2, page - 1);
    const right = Math.min(totalPages - 1, page + 1);

    if (left > 2) push("...");
    for (let i = left; i <= right; i++) push(i);
    if (right < totalPages - 1) push("...");

    push(totalPages);
    return out;
  }, [courseTotalPages, coursePage]);

  const sidebarItems = useMemo(
    () => [
      { id: "dashboard", label: "Dashboard", icon: IconGrid },
      { id: "users", label: "Usuarios", icon: IconUser },
      { id: "courses", label: "Cursos", icon: IconBook },
      { id: "payments", label: "Pagos", icon: IconWallet },
      { id: "transactions", label: "Transacciones", icon: IconWallet },
      { id: "reports", label: "Reportes", icon: IconChart },
      { id: "profile", label: "Perfil", icon: IconUser },
    ],
    []
  );

  const refreshProfile = async () => {
    setProfileLoading(true);
    setProfileError("");
    try {
      const res = await profileRequest();
      const u = (res.data as any)?.user ?? null;
      setProfile(u);

      const role = String(u?.role || "").toLowerCase();
      if (role && role !== "admin") {
        if (role === "teacher" || role === "maestro") navigate("/teacher", { replace: true });
        else navigate("/dashboard", { replace: true });
      }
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

  
  const openEditProfile = () => {
    const row = users.find((u) => Number(u.id) === Number(profile?.id));
    setProfileEditDraft({
      first_name: String(profile?.first_name || ""),
      last_name: String(profile?.last_name || ""),
      email: String(profile?.email || ""),
      phone: String((row as any)?.phone || ""),
    });
    setProfileEditOpen(true);
  };

  const saveProfileEdit = async () => {
    if (!profile?.id) return;

    const payload = {
      first_name: String(profileEditDraft.first_name || "").trim(),
      last_name: String(profileEditDraft.last_name || "").trim(),
      email: String(profileEditDraft.email || "").trim(),
      phone: String(profileEditDraft.phone || "").trim() || null,
    };

    if (!payload.first_name || !payload.last_name || !payload.email) {
      toast({ title: "Campos incompletos", description: "Nombre, apellido y correo son obligatorios.", variant: "error" });
      return;
    }

    setProfileEditSaving(true);
    try {
      await apiRequest(`/api/auth/users/${profile.id}`, { method: "PUT", body: payload });
      toast({ title: "Perfil actualizado", description: "Tus datos se guardaron correctamente.", variant: "success" });
      setProfileEditOpen(false);
      await refreshProfile();
      emitAppEvent("users_changed");
      refreshUsers().catch(() => null);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo actualizar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo actualizar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      setProfileEditSaving(false);
    }
  };

  const sendPasswordResetToSelf = async () => {
    const email = String(profile?.email || "").trim();
    if (!email) return;

    setResetPassLoading(true);
    try {
      await apiRequest("/api/auth/forgot-password", { method: "POST", body: { email } });
      toast({ title: "Enlace enviado", description: "Revisa tu correo para restablecer tu contraseña.", variant: "success" });
      setResetPassOpen(false);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo enviar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo enviar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      setResetPassLoading(false);
    }
  };
const refreshStats = async () => {
    setStatsLoading(true);
    setStatsError("");
    try {
      const res = await apiRequest("/api/admin/stats");
      setStats(res.data as AdminStats);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setStatsError(body?.message || "No se pudieron cargar estadisticas");
      } else {
        setStatsError("No se pudieron cargar estadisticas");
      }
    } finally {
      setStatsLoading(false);
    }
  };

  const refreshUsers = async () => {
    setUsersLoading(true);
    setUsersError("");
    try {
      const res = await apiRequest("/api/admin/users");
      setUsers(Array.isArray(res.data) ? (res.data as UserRow[]) : []);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setUsersError(body?.message || "No se pudieron cargar usuarios");
      } else {
        setUsersError("No se pudieron cargar usuarios");
      }
    } finally {
      setUsersLoading(false);
    }
  };
  const refreshCourses = async () => {
    setCoursesLoading(true);
    setCoursesError("");
    try {
      const res = await apiRequest("/api/admin/courses");
      const list = Array.isArray(res.data) ? (res.data as CourseRow[]) : [];
      setCourses(list.filter((c) => String((c as any).status || "").toLowerCase() !== "cancelado"));
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setCoursesError(body?.message || "No se pudieron cargar cursos");
      } else {
        setCoursesError("No se pudieron cargar cursos");
      }
    } finally {
      setCoursesLoading(false);
    }
  };

  const refreshPayments = async () => {
    setPaymentsLoading(true);
    setPaymentsError("");
    try {
      const res = await apiRequest("/api/admin/payments");
      setPayments(Array.isArray(res.data) ? (res.data as PaymentRow[]) : []);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setPaymentsError(body?.message || "No se pudieron cargar pagos");
      } else {
        setPaymentsError("No se pudieron cargar pagos");
      }
    } finally {
      setPaymentsLoading(false);
    }
  };
  const loadCourseStudents = async (course: CourseRow) => {
    setCourseStudentsOpen(true);
    setCourseStudentsCourse(course);
    setCourseStudentsLoading(true);
    setCourseStudentsError("");
    setCourseStudents([]);
    try {
      const res = await apiRequest(`/api/courses/${course.id}/students`);
      const list = Array.isArray(res.data) ? (res.data as CourseStudentRow[]) : [];
      setCourseStudents(list.filter((st) => String(st.enrollment_status || "").toLowerCase() !== "cancelado"));
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setCourseStudentsError(body?.message || "No se pudieron cargar estudiantes");
      } else {
        setCourseStudentsError("No se pudieron cargar estudiantes");
      }
    } finally {
      setCourseStudentsLoading(false);
    }
  };

  const loadCourseContent = async (course: CourseRow) => {
    setCourseContentOpen(true);
    setCourseContentCourse(course);
    setCourseContentLoading(true);
    setCourseContentError("");
    setCourseContentAssignments([]);
    setCourseContentMaterials([]);
    setCourseContentQuizzes([]);
    try {
      const [asg, mat, qz] = await Promise.all([
        apiRequest(`/api/courses/${course.id}/assignments`),
        apiRequest(`/api/courses/${course.id}/materials`),
        apiRequest(`/api/courses/${course.id}/quizzes`),
      ]);
      setCourseContentAssignments(Array.isArray(asg.data) ? (asg.data as any[]) : []);
      setCourseContentMaterials(Array.isArray(mat.data) ? (mat.data as any[]) : []);
      setCourseContentQuizzes(Array.isArray(qz.data) ? (qz.data as any[]) : []);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setCourseContentError(body?.message || "No se pudo cargar el contenido");
      } else {
        setCourseContentError("No se pudo cargar el contenido");
      }
    } finally {
      setCourseContentLoading(false);
    }
  };

  const openPricing = (course: CourseRow) => {
    setPricingCourse(course);
    setPricingError("");
    setPricingDraft({
      price: course.price === null || course.price === undefined ? "" : String(course.price),
      payment_link: String((course as any).payment_link || ""),
    });
    setPricingOpen(true);
  };

  const savePricing = async () => {
    if (!pricingCourse) return;

    const priceRaw = pricingDraft.price.trim();
    const linkRaw = pricingDraft.payment_link.trim();

    let price: number | null = null;
    if (priceRaw !== "") {
      const n = Number(priceRaw);
      if (!Number.isFinite(n) || n < 0) {
        setPricingError("Precio invalido");
        return;
      }
      price = n;
    }

    if (price !== null && price > 0 && !linkRaw) {
      setPricingError("Si el curso tiene precio, debes configurar el link de pago.");
      return;
    }

    setPricingSaving(true);
    setPricingError("");
    try {
      await apiRequest(`/api/admin/courses/${pricingCourse.id}/pricing`, {
        method: "PUT",
        body: { price, payment_link: linkRaw || null },
      });
      toast({ title: "Curso actualizado", description: "Precio/link guardados.", variant: "success" });
      setPricingOpen(false);
      setPricingCourse(null);
      await refreshCourses();
      emitAppEvent("courses_changed");
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setPricingError(String(body?.message || "No se pudo guardar"));
      } else {
        setPricingError("No se pudo guardar");
      }
    } finally {
      setPricingSaving(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    refreshProfile();
    refreshStats();
    refreshUsers();
    refreshCourses();
    refreshPayments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const off1 = subscribeAppEvent("courses_changed", () => {
      refreshCourses().catch(() => null);
      refreshStats().catch(() => null);
    });
    const off2 = subscribeAppEvent("enrollments_changed", () => {
      refreshStats().catch(() => null);
      if (courseStudentsOpen && courseStudentsCourse) loadCourseStudents(courseStudentsCourse).catch(() => null);
    });
    const off3 = subscribeAppEvent("users_changed", () => {
      refreshUsers().catch(() => null);
      refreshStats().catch(() => null);
    });
    const off4 = subscribeAppEvent("payments_changed", () => {
      refreshPayments().catch(() => null);
      refreshStats().catch(() => null);
    });
    return () => {
      off1();
      off2();
      off3();
      off4();
    };
  }, [courseStudentsOpen, courseStudentsCourse]);

  useEffect(() => {
    const run = () => {
      refreshStats().catch(() => null);
      if (activeTab === "users") refreshUsers().catch(() => null);
      if (activeTab === "courses") refreshCourses().catch(() => null);
      if (activeTab === "payments") refreshPayments().catch(() => null);
      if (activeTab === "profile") refreshProfile().catch(() => null);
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
  }, [activeTab]);
  const onChangeUserRole = async (userId: number, role: string) => {
    setNotice("");
    setSavingUserRoleId(userId);
    try {
      await apiRequest(`/api/admin/users/${userId}/role`, {
        method: "PUT",
        body: { role },
      });
      toast({
        title: "Rol actualizado",
        description: "El usuario debe volver a iniciar sesion para ver el cambio.",
        variant: "success",
      });
      emitAppEvent("users_changed");
      await refreshUsers();
      await refreshStats();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({
          title: "No se pudo actualizar el rol",
          description: String(body?.message || "Intenta de nuevo"),
          variant: "error",
        });
      } else {
        toast({ title: "No se pudo actualizar el rol", description: "Intenta de nuevo", variant: "error" });
      }
      throw err;
    } finally {
      setSavingUserRoleId(null);
    }
  };


  const onUpdateUserInfo = async (
    userId: number,
    payload: { first_name: string; last_name: string; phone?: string | null; email: string }
  ) => {
    setNotice("");
    try {
      await apiRequest(`/api/auth/users/${userId}`, {
        method: "PUT",
        body: payload,
      });
      toast({
        title: "Usuario actualizado",
        description: "Los datos del usuario fueron actualizados.",
        variant: "success",
      });
      emitAppEvent("users_changed");
      await refreshUsers();
      await refreshStats();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({
          title: "No se pudo actualizar",
          description: String(body?.message || "Intenta de nuevo"),
          variant: "error",
        });
      } else {
        toast({ title: "No se pudo actualizar", description: "Intenta de nuevo", variant: "error" });
      }
      throw err;
    }
  };

  const onDeleteUserAdmin = async (userId: number) => {
    setNotice("");
    try {
      await apiRequest(`/api/auth/users/${userId}`, { method: "DELETE" });
      toast({
        title: "Usuario eliminado",
        description: "El usuario fue eliminado correctamente.",
        variant: "success",
      });
      emitAppEvent("users_changed");
      await refreshUsers();
      await refreshStats();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({
          title: "No se pudo eliminar",
          description: String(body?.message || "Intenta de nuevo"),
          variant: "error",
        });
      } else {
        toast({ title: "No se pudo eliminar", description: "Intenta de nuevo", variant: "error" });
      }
      throw err;
    }
  };

  const onConfirmPayment = async (paymentId: number) => {
    setNotice("");
    setSavingPaymentId(paymentId);
    try {
      await apiRequest(`/api/course-payments/${paymentId}`, { method: "PUT" });
      toast({
        title: "Pago confirmado",
        description: "Pago confirmado y la inscripcion fue creada.",
        variant: "success",
      });
      emitAppEvent("payments_changed");
      emitAppEvent("enrollments_changed");
      await refreshPayments();
      await refreshStats();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({
          title: "No se pudo confirmar",
          description: String(body?.message || "Intenta de nuevo"),
          variant: "error",
        });
      } else {
        toast({ title: "No se pudo confirmar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      setSavingPaymentId(null);
    }
  };

  const onCancelPayment = async (paymentId: number) => {
    setNotice("");
    setSavingPaymentId(paymentId);
    try {
      await apiRequest(`/api/course-payments/${paymentId}/cancel`, { method: "PUT" });
      toast({ title: "Pago cancelado", description: "El pago fue cancelado.", variant: "success" });
      emitAppEvent("payments_changed");
      await refreshPayments();
      await refreshStats();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({
          title: "No se pudo cancelar",
          description: String(body?.message || "Intenta de nuevo"),
          variant: "error",
        });
      } else {
        toast({ title: "No se pudo cancelar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      setSavingPaymentId(null);
    }
  };

  const onDownloadPaymentVoucher = async (p: PaymentRow) => {
    if (!p.voucher_key) return;
    setDownloadingVoucherId(p.id);
    try {
      const { blob, filename } = await apiDownload(`/api/uploads/payment-voucher/${p.id}`, { method: "GET" });
      const suggested = filename || p.voucher_filename || `voucher-${p.id}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = suggested;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: "Voucher descargado", description: suggested, variant: "success" });
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo descargar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo descargar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      setDownloadingVoucherId(null);
    }
  };
  const onDeleteCourse = async (courseId: number) => {
    setNotice("");
    setDeleteCourseLoading(true);
    try {
      await apiRequest(`/api/courses/${courseId}`, { method: "DELETE" });
      toast({ title: "Curso eliminado", description: "El curso fue eliminado correctamente.", variant: "success" });
      emitAppEvent("courses_changed");
      emitAppEvent("enrollments_changed");
      await refreshCourses();
      await refreshStats();
      setDeleteCourseOpen(false);
      setDeleteCourseTarget(null);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo eliminar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo eliminar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      setDeleteCourseLoading(false);
    }
  };

  const paymentsPaid = useMemo(() => payments.filter((p) => p.status === "pagado"), [payments]);

  const pendingPayments = useMemo(
    () => payments.filter((p) => String(p.status || "").toLowerCase() === "pendiente"),
    [payments]
  );

  const lastUsers = useMemo(() => {
    const copy = [...users];
    copy.sort((a, b) => {
      const ta = a.created_at ? new Date(String(a.created_at)).getTime() : 0;
      const tb = b.created_at ? new Date(String(b.created_at)).getTime() : 0;
      return tb - ta;
    });
    return copy.slice(0, 6);
  }, [users]);

  const lastPayments = useMemo(() => {
    const copy = [...payments];
    copy.sort((a, b) => {
      const ta = a.payment_date ? new Date(String(a.payment_date)).getTime() : 0;
      const tb = b.payment_date ? new Date(String(b.payment_date)).getTime() : 0;
      return tb - ta;
    });
    return copy.slice(0, 6);
  }, [payments]);

  const coursesById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const topCoursesByPayments = useMemo(() => {
    const map = new Map<number, number>();
    for (const p of paymentsPaid) {
      map.set(p.course_id, (map.get(p.course_id) || 0) + 1);
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([courseId, count]) => ({ courseId, count, course: coursesById.get(courseId) }));
  }, [paymentsPaid, coursesById]);


  const paymentsSeries = useMemo(
    () => seriesByMonth(paymentsPaid.map((p) => p.payment_date), 8),
    [paymentsPaid]
  );

  const coursesSeries = useMemo(
    () => seriesByMonth(courses.map((c) => c.start_date), 8),
    [courses]
  );

  const usersSeries = useMemo(
    () => seriesByMonth(users.map((u) => u.created_at), 8),
    [users]
  );

  return (
    <DashboardLayout title="Admin" items={sidebarItems} activeId={activeTab} onSelect={(id) => setActiveTab(id as TabKey)}>
      <div className="space-y-6">
        {(statsError || usersError || coursesError || paymentsError || profileError) && (
          <div className="rounded-2xl bg-white shadow-sm ring-1 ring-red-100 p-5">
            <div className="text-sm font-bold text-red-700">{statsError || usersError || coursesError || paymentsError || profileError}</div>
          </div>
        )}

        {notice && (
          <div className="rounded-2xl bg-white shadow-sm ring-1 ring-blue-100 p-5">
            <div className="text-sm font-semibold text-gray-800">{notice}</div>
          </div>
        )}

        {activeTab === "dashboard" && (
        <>
        {/* Header */}
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6 dark:bg-slate-900 dark:ring-white/10 overflow-hidden">
          <div className="relative">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-blue-50/80 via-white to-white dark:from-blue-500/10 dark:via-slate-900 dark:to-slate-900" />
            <div className="relative flex flex-col xl:flex-row xl:items-end xl:justify-between gap-6">
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Panel de administración</div>
                <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">
                  {profileLoading ? "Cargando..." : "Hola, " + (((profile?.first_name || "").trim()) || "Admin")}
                </h1>
                <p className="mt-2 text-sm sm:text-base text-gray-600 dark:text-gray-300 max-w-2xl">
                  Monitorea la actividad del sistema, gestiona usuarios, revisa pagos y supervisa cursos.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-white/80 text-gray-900 ring-1 ring-gray-200 px-3 py-1 text-xs font-extrabold dark:bg-slate-950/60 dark:text-gray-100 dark:ring-white/10">
                    Pendientes: {pendingPayments.length}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 px-3 py-1 text-xs font-extrabold dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                    Pagos pagados: {paymentsPaid.length}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-gray-50 text-gray-800 ring-1 ring-gray-200 px-3 py-1 text-xs font-extrabold dark:bg-slate-950/50 dark:text-gray-200 dark:ring-white/10">
                    Cursos: {courses.length}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 shadow-sm ring-1 ring-blue-700/20 disabled:opacity-60"
                  onClick={() => {
                    refreshStats();
                    refreshUsers();
                    refreshCourses();
                    refreshPayments();
                  }}
                  disabled={statsLoading || usersLoading || coursesLoading || paymentsLoading}
                >
                  {(statsLoading || usersLoading || coursesLoading || paymentsLoading) ? "Actualizando..." : "Actualizar"}
                </button>
                <button
                  className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                  onClick={() => setActiveTab("payments")}
                >
                  Ver pagos
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Usuarios"
            value={stats ? String(stats.total_users) : "-"}
            hint="Totales"
            tone="blue"
            icon={IconUser({ className: "w-5 h-5 text-blue-700 dark:text-blue-200" })}
            badgeText="Live"
          />
          <StatCard
            label="Cursos"
            value={stats ? String(stats.total_courses) : "-"}
            hint="Totales"
            tone="amber"
            icon={IconBook({ className: "w-5 h-5 text-amber-800 dark:text-amber-200" })}
            badgeText="Live"
          />
          <StatCard
            label="Pagos"
            value={stats ? String(stats.total_payments) : "-"}
            hint="Registros"
            tone="amber"
            icon={IconWallet({ className: "w-5 h-5 text-amber-800 dark:text-amber-200" })}
            badgeText="Live"
          />
          <StatCard
            label="Ingresos"
            value={stats ? money(stats.total_revenue) : "-"}
            hint="Pagados"
            tone="green"
            icon={IconWallet({ className: "w-5 h-5 text-emerald-700 dark:text-emerald-200" })}
            badgeText="Live"
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(() => {
            const flat = paymentsSeries.values.every((v) => v === 0);
            return (
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-5 dark:bg-slate-900 dark:ring-white/10">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Pagos por mes</div>
                    <div className="mt-1 text-lg font-extrabold text-gray-900 dark:text-gray-100">Últimos {paymentsSeries.values.length} meses</div>
                    <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Solo pagos con estado <span className="font-bold">pagado</span>.</div>
                  </div>
                  <div className="shrink-0">
                    <Sparkline values={paymentsSeries.values} strokeClassName="stroke-blue-600" />
                  </div>
                </div>
                {flat ? (
                  <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
                    Aún no hay datos suficientes para mostrar una tendencia.
                  </div>
                ) : null}
              </div>
            );
          })()}

          {(() => {
            const flat = coursesSeries.values.every((v) => v === 0);
            return (
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-5 dark:bg-slate-900 dark:ring-white/10">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Cursos creados</div>
                    <div className="mt-1 text-lg font-extrabold text-gray-900 dark:text-gray-100">Tendencia</div>
                    <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Basado en fechas disponibles del curso.</div>
                  </div>
                  <div className="shrink-0">
                    <Sparkline values={coursesSeries.values} strokeClassName="stroke-blue-600" />
                  </div>
                </div>
                {flat ? (
                  <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
                    Aún no hay datos suficientes para mostrar una tendencia.
                  </div>
                ) : null}
              </div>
            );
          })()}

          {(() => {
            const flat = usersSeries.values.every((v) => v === 0);
            return (
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-5 dark:bg-slate-900 dark:ring-white/10">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Crecimiento</div>
                    <div className="mt-1 text-lg font-extrabold text-gray-900 dark:text-gray-100">Usuarios</div>
                    <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Registros recientes en la plataforma.</div>
                  </div>
                  <div className="shrink-0">
                    <Sparkline values={usersSeries.values} strokeClassName="stroke-blue-600" />
                  </div>
                </div>
                {flat ? (
                  <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
                    Si el endpoint no envía <span className="font-bold">created_at</span>, esta gráfica quedará plana.
                  </div>
                ) : null}
              </div>
            );
          })()}
        </div>

        {activeTab === "dashboard" && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6 dark:bg-slate-900 dark:ring-white/10">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Actividad reciente</div>
                  <div className="mt-1 text-xl font-extrabold text-gray-900 dark:text-gray-100">Movimientos del sistema</div>
                  <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Últimos usuarios registrados y pagos.</div>
                </div>
                <button className="px-3 py-2 rounded-xl bg-gray-50 text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800" onClick={() => { refreshUsers(); refreshPayments(); }}>
                  Refrescar
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="min-w-0">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">Últimos usuarios</div>
                    <button className="text-sm font-bold text-blue-700 hover:underline dark:text-blue-200" onClick={() => setActiveTab("users")}>Ver todos</button>
                  </div>
                  {usersLoading ? (
                    <div className="mt-3 text-sm text-gray-600 dark:text-gray-300">Cargando...</div>
                  ) : lastUsers.length === 0 ? (
                    <div className="mt-3 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">Aún no hay usuarios recientes.</div>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {lastUsers.map((u) => {
                        const name = (String(u.first_name || "") + " " + String(u.last_name || "")).trim();
                        const initials = (String(u.first_name || "U")[0] || "U") + (String(u.last_name || "")[0] || "");
                        return (
                          <div key={u.id} className="flex items-center justify-between gap-3 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-3 dark:bg-slate-950/40 dark:ring-white/10">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20 flex items-center justify-center font-extrabold">{initials.toUpperCase()}</div>
                              <div className="min-w-0">
                                <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100 truncate">{name || "(Sin nombre)"}</div>
                                <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{u.email}</div>
                              </div>
                            </div>
                            <div className="text-xs font-bold text-gray-500 dark:text-gray-400">{u.created_at ? new Date(String(u.created_at)).toLocaleDateString() : ""}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">Últimos pagos</div>
                    <button className="text-sm font-bold text-blue-700 hover:underline dark:text-blue-200" onClick={() => setActiveTab("payments")}>Ver todos</button>
                  </div>
                  {paymentsLoading ? (
                    <div className="mt-3 text-sm text-gray-600 dark:text-gray-300">Cargando...</div>
                  ) : lastPayments.length === 0 ? (
                    <div className="mt-3 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">Aún no hay pagos recientes.</div>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {lastPayments.map((p) => (
                        <div key={p.id} className="flex items-center justify-between gap-3 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-3 dark:bg-slate-950/40 dark:ring-white/10">
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100 truncate">{p.first_name} {p.last_name}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{p.course_name}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{money(Number(p.amount || 0))}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">{p.payment_date ? new Date(String(p.payment_date)).toLocaleDateString() : ""}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6 dark:bg-slate-900 dark:ring-white/10">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Alertas</div>
              <div className="mt-1 text-xl font-extrabold text-gray-900 dark:text-gray-100">Revisión rápida</div>
              <div className="mt-4 space-y-3">
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-950/40 dark:ring-white/10">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Pagos pendientes</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-100">{pendingPayments.length}</div>
                  <div className="mt-2 text-sm text-gray-600 dark:text-gray-300">Confirma pagos para desbloquear cursos.</div>
                </div>

                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-950/40 dark:ring-white/10">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Cursos con más pagos</div>
                  {topCoursesByPayments.length === 0 ? (
                    <div className="mt-2 text-sm text-gray-600 dark:text-gray-300">Aún no hay pagos pagados por curso.</div>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {topCoursesByPayments.map((x) => (
                        <div key={x.courseId} className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100 truncate">{x.course?.name || ("Curso #" + x.courseId)}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{x.course?.code || ""}</div>
                          </div>
                          <div className="shrink-0 text-xs font-extrabold rounded-full bg-white ring-1 ring-gray-200 px-3 py-1 dark:bg-slate-900 dark:ring-white/10 dark:text-gray-100">{x.count}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        </>
        )}

        {/* Tabs */}
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
          <div className="px-6 pt-5">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "dashboard", label: "Resumen" },
                  { id: "users", label: "Usuarios" },
                  { id: "courses", label: "Cursos" },
                  { id: "payments", label: "Pagos" },
                  { id: "transactions", label: "Transacciones" },
                  { id: "reports", label: "Reportes" },
                  { id: "profile", label: "Perfil" },
                ] as const
              ).map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={classNames(
                      "px-3.5 py-2.5 rounded-xl text-sm font-extrabold transition",
                      active ? "bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20" : "text-gray-800 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-slate-800"
                    )}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-6 pb-6 pt-4">
            {activeTab === "dashboard" && (
              <div className="text-gray-600">
                Usa el menu para administrar usuarios, cursos y pagos.
              </div>
            )}

            {activeTab === "users" && (
              <AdminUsersSection
                users={users as any}
                loading={usersLoading}
                error={usersError}
                savingUserRoleId={savingUserRoleId}
                onSaveRole={onChangeUserRole}
                onUpdateInfo={onUpdateUserInfo}
                onDeleteUser={onDeleteUserAdmin}
              />
            )}

                        {activeTab === "courses" && (
              <div className="space-y-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200">Cursos</div>
                    <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Vista general de cursos en la plataforma.</div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                    <div className="relative">
                      <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none">
                        <path d="M21 21l-4.3-4.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        <path d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z" stroke="currentColor" strokeWidth="2" />
                      </svg>
                      <input
                        value={courseQuery}
                        onChange={(e) => setCourseQuery(e.target.value)}
                        placeholder="Buscar por nombre, codigo o maestro..."
                        className="w-full sm:w-[380px] rounded-xl bg-white ring-1 ring-gray-200 px-10 py-2.5 text-sm font-semibold text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
                      />
                    </div>

                    <div className="inline-flex items-center gap-2 rounded-xl bg-gray-50 ring-1 ring-gray-200 px-3 py-2 text-sm font-extrabold text-gray-900 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10">
                      <span>{filteredCourses.length}</span>
                      <span className="text-gray-500 dark:text-gray-400 font-semibold">/ {courses.length}</span>
                    </div>
                  </div>
                </div>

                {coursesLoading && <div className="text-gray-600 dark:text-gray-300">Cargando cursos...</div>}
                {coursesError && <div className="text-red-700 font-semibold">{coursesError}</div>}

                {!coursesLoading && !coursesError && courses.length === 0 && (
                  <div className="rounded-2xl bg-white ring-1 ring-gray-200 p-10 text-center shadow-sm dark:bg-slate-950/40 dark:ring-white/10">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                      <IconBook className="h-6 w-6" />
                    </div>
                    <div className="mt-4 text-base font-extrabold text-gray-900 dark:text-gray-100">Aun no hay cursos</div>
                    <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Cuando los maestros creen cursos, apareceran aqui.</div>
                  </div>
                )}

                {!coursesLoading && !coursesError && courses.length > 0 && (
                  <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-gray-200 shadow-sm dark:bg-slate-950/40 dark:ring-white/10">
                    {filteredCourses.length === 0 ? (
                      <div className="p-10 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                          <IconBook className="h-6 w-6" />
                        </div>
                        <div className="mt-4 text-base font-extrabold text-gray-900 dark:text-gray-100">No hay resultados</div>
                        <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Prueba con otro nombre, codigo o maestro.</div>
                        <button
                          className="mt-5 inline-flex items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-gray-900 ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                          onClick={() => setCourseQuery("")}
                        >
                          Limpiar busqueda
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="overflow-x-auto">
                          <table className="min-w-full text-sm">
                            <thead className="bg-gray-50/70 dark:bg-slate-900/40">
                              <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                                <th className="py-3 px-4">Curso</th>
                                <th className="py-3 pr-6">Codigo</th>
                                <th className="py-3 pr-6">Maestro</th>
                                <th className="py-3 pr-6">Precio</th>
                                <th className="py-3 pr-6">Aula</th>
                                <th className="py-3 pr-4">Acciones</th>
                              </tr>
                            </thead>
                            <tbody>
                              {pagedCourses.map((c) => {
                                const teacherName = c.teacher_first_name
                                  ? `${c.teacher_first_name} ${c.teacher_last_name || ""}`.trim()
                                  : "-";
                                const isFree = Number(c.price || 0) === 0;

                                return (
                                  <tr
                                    key={c.id}
                                    className="border-b border-gray-100 dark:border-white/10 last:border-0 hover:bg-gray-50/70 dark:hover:bg-slate-900/40 transition-colors"
                                  >
                                    <td className="py-4 px-4">
                                      <div className="flex items-start gap-3">
                                        <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                                          <IconBook className="h-5 w-5" />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="font-extrabold text-gray-900 dark:text-gray-100 truncate">{c.name}</div>
                                          <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Codigo: {c.code}</div>
                                        </div>
                                      </div>
                                    </td>

                                    <td className="py-4 pr-6">
                                      <span className="inline-flex items-center rounded-full bg-gray-50 px-2.5 py-1 text-xs font-extrabold text-gray-900 ring-1 ring-gray-200 dark:bg-slate-900/40 dark:text-gray-100 dark:ring-white/10">
                                        {c.code}
                                      </span>
                                    </td>

                                    <td className="py-4 pr-6">
                                      <div className="font-bold text-gray-900 dark:text-gray-100">{teacherName}</div>
                                      {c.teacher_email ? (
                                        <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{c.teacher_email}</div>
                                      ) : (
                                        <div className="mt-0.5 text-xs text-gray-400">-</div>
                                      )}
                                    </td>

                                    <td className="py-4 pr-6">
                                      {isFree ? (
                                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/20">
                                          Gratis
                                        </span>
                                      ) : (
                                        <div className="font-extrabold text-gray-900 dark:text-gray-100">{money(Number(c.price || 0))}</div>
                                      )}
                                    </td>

                                    <td className="py-4 pr-6 text-gray-700 dark:text-gray-300 font-semibold">{c.classroom || "-"}</td>

                                    <td className="py-4 pr-4">
                                      <div className="flex flex-wrap items-center justify-end gap-2">
                                        <button
                                          className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
                                          onClick={() => loadCourseStudents(c)}
                                        >
                                          Estudiantes
                                        </button>
                                        <button
                                          className="px-4 py-2 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                                          onClick={() => loadCourseContent(c)}
                                        >
                                          Contenido
                                        </button>
                                        <button
                                          className="px-4 py-2 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                                          onClick={() => openPricing(c)}
                                        >
                                          Pago
                                        </button>
                                        <button
                                          className="px-4 py-2 rounded-xl bg-red-600 text-white font-extrabold hover:bg-red-700"
                                          onClick={() => {
                                            setDeleteCourseTarget(c);
                                            setDeleteCourseOpen(true);
                                          }}
                                        >
                                          Eliminar
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {filteredCourses.length > coursePageSize && (
                          <div className="border-t border-gray-100 dark:border-white/10 px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="text-sm font-semibold text-gray-600 dark:text-gray-300">Pagina {coursePage} de {courseTotalPages}</div>
                            <div className="flex items-center gap-2">
                              <button
                                className="px-3 py-2 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:hover:bg-white dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                                onClick={() => setCoursePage((v) => Math.max(1, v - 1))}
                                disabled={coursePage <= 1}
                              >
                                ← Anterior
                              </button>

                              <div className="flex items-center gap-1">
                                {coursePageButtons.map((b, i) =>
                                  b === "..." ? (
                                    <span key={"dots-" + i} className="px-2 text-sm font-extrabold text-gray-400">…</span>
                                  ) : (
                                    <button
                                      key={"p-" + b}
                                      onClick={() => setCoursePage(Number(b))}
                                      className={
                                        "min-w-[40px] px-3 py-2 rounded-xl text-sm font-extrabold ring-1 transition " +
                                        (Number(b) === coursePage
                                          ? "bg-blue-600 text-white ring-blue-700/20 shadow-sm"
                                          : "bg-white text-gray-900 ring-gray-200 hover:bg-gray-50 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800")
                                      }
                                    >
                                      {b}
                                    </button>
                                  )
                                )}
                              </div>

                              <button
                                className="px-3 py-2 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:hover:bg-white dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                                onClick={() => setCoursePage((v) => Math.min(courseTotalPages, v + 1))}
                                disabled={coursePage >= courseTotalPages}
                              >
                                Siguiente →
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
{activeTab === "payments" && (
              <div>
                <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200">Pagos</div>
                <div className="mt-1 text-sm text-gray-600">Confirma o cancela pagos. Al confirmar se crea el enrollment.</div>

                {paymentsLoading && <div className="mt-4 text-gray-600">Cargando pagos...</div>}
                {paymentsError && <div className="mt-4 text-red-700 font-semibold">{paymentsError}</div>}

                {!paymentsLoading && !paymentsError && payments.length === 0 && (
                  <div className="mt-4 text-gray-600">Sin pagos.</div>
                )}

                {!paymentsLoading && !paymentsError && payments.length > 0 && (
                  <div className="mt-4 overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                          <th className="py-3 pr-6">Estudiante</th>
                          <th className="py-3 pr-6">Curso</th>
                          <th className="py-3 pr-6">Monto</th>
                          <th className="py-3 pr-6">Metodo</th>
                          <th className="py-3 pr-6">Fecha</th>
                          <th className="py-3 pr-6">Estado</th>
                          <th className="py-3">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.map((p) => (
                          <tr key={p.id} className="border-b border-gray-100 dark:border-white/10 last:border-0">
                            <td className="py-3 pr-6 text-gray-900 dark:text-gray-200 font-semibold">
                              {p.first_name} {p.last_name}
                              <div className="text-xs text-gray-500">{p.email}</div>
                            </td>
                            <td className="py-3 pr-6 text-gray-700 dark:text-gray-300">
                              {p.course_name}
                              <div className="text-xs text-gray-500">{p.course_code}</div>
                            </td>
                            <td className="py-3 pr-6 text-gray-700 dark:text-gray-300 font-semibold">{money(p.amount)}</td>
                            <td className="py-3 pr-6 text-gray-700 dark:text-gray-300">{p.payment_method}</td>
                            <td className="py-3 pr-6 text-gray-700 dark:text-gray-300">
                              {p.payment_date ? new Date(p.payment_date).toLocaleString() : "-"}
                            </td>
                            <td className="py-3 pr-6"><StatusPill status={p.status} /></td>
                            <td className="py-3">
                              <div className="flex gap-2">
                                {p.voucher_key && (
                                  <button
                                    className="px-4 py-2 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                                    disabled={savingPaymentId === p.id || downloadingVoucherId === p.id}
                                    onClick={() => onDownloadPaymentVoucher(p)}
                                  >{downloadingVoucherId === p.id ? "Bajando..." : "Voucher"}</button>
                                )}
                                <button
                                  className="px-4 py-2 rounded-xl bg-green-600 text-white font-extrabold hover:bg-green-700 disabled:opacity-50"
                                  disabled={p.status === "pagado" || savingPaymentId === p.id}
                                  onClick={() => onConfirmPayment(p.id)}
                                >{savingPaymentId === p.id ? "Procesando..." : "Confirmar"}</button>
                                <button
                                  className="px-4 py-2 rounded-xl bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-50"
                                  disabled={p.status === "cancelado" || savingPaymentId === p.id}
                                  onClick={() => onCancelPayment(p.id)}
                                >{savingPaymentId === p.id ? "Procesando..." : "Cancelar"}</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}


            
            {activeTab === "transactions" && (
              <div>
                <AdminTransactionsSection payments={payments} loading={paymentsLoading} error={paymentsError} />
              </div>
            )}
{activeTab === "reports" && (
              <div>
                {(usersLoading || coursesLoading || paymentsLoading) && (
                  <div className="mt-3 text-gray-600 dark:text-gray-300">Cargando reportes...</div>
                )}
                {!(usersLoading || coursesLoading || paymentsLoading) && (
                  <AdminReportsSection users={users as any} courses={courses as any} payments={payments as any} />
                )}
              </div>
            )}
            {activeTab === "profile" && (
              <div>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Cuenta</div>
                    <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-200">Perfil del administrador</div>
                    <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                      Gestiona tu información personal y opciones de seguridad.
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                      onClick={openEditProfile}
                      disabled={profileLoading || !!profileError || !profile}
                    >
                      Editar perfil
                    </button>
                    <button
                      className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60"
                      onClick={() => setResetPassOpen(true)}
                      disabled={profileLoading || !!profileError || !profile}
                    >
                      Cambiar contraseña
                    </button>
                  </div>
                </div>

                {profileLoading && <div className="mt-4 text-gray-600 dark:text-gray-300">Cargando perfil...</div>}
                {profileError && <div className="mt-4 text-red-700 font-semibold">{profileError}</div>}

                {!profileLoading && !profileError && profile && (
                  <>
                    <div className="mt-6 rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-6 dark:bg-slate-950 dark:ring-white/10">
                      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-4">
                          <Avatar name={`${profile.first_name || ""} ${profile.last_name || ""}`.trim()} size={56} />
                          <div className="min-w-0">
                            <div className="text-xl font-extrabold text-gray-900 dark:text-gray-100 truncate">
                              {profile.first_name} {profile.last_name}
                            </div>
                            <div className="mt-0.5 text-sm text-gray-600 dark:text-gray-300 truncate">{profile.email}</div>
                            <div className="mt-2">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ring-1 bg-blue-50 text-blue-700 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                                {String(profile.role || "").toLowerCase()}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-900/40 dark:ring-white/10">
                            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Último acceso</div>
                            <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">
                              {profile.iat ? formatDateTimeShort(new Date(Number(profile.iat) * 1000).toISOString()) : "-"}
                            </div>
                          </div>
                          <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-900/40 dark:ring-white/10">
                            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Expira</div>
                            <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">
                              {profile.exp ? formatDateTimeShort(new Date(Number(profile.exp) * 1000).toISOString()) : "-"}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-1 xl:grid-cols-3 gap-6">
                      <div className="xl:col-span-2 space-y-6">
                        <div className="rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-6 dark:bg-slate-950 dark:ring-white/10">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Información</div>
                              <div className="mt-1 text-lg font-extrabold text-gray-900 dark:text-gray-100">Datos del perfil</div>
                              <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Datos usados para identificación y notificaciones.</div>
                            </div>
                            <button
                              className="px-4 py-2 rounded-xl bg-gray-50 text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-100 dark:bg-slate-900/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                              onClick={openEditProfile}
                            >
                              Editar
                            </button>
                          </div>

                          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-900/40 dark:ring-white/10">
                              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Nombre</div>
                              <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">{profile.first_name}</div>
                            </div>
                            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-900/40 dark:ring-white/10">
                              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Apellido</div>
                              <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">{profile.last_name}</div>
                            </div>
                            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-900/40 dark:ring-white/10">
                              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Correo</div>
                              <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">{profile.email}</div>
                            </div>
                            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-900/40 dark:ring-white/10">
                              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Teléfono</div>
                              <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">
                                {String(users.find((u) => Number(u.id) === Number(profile.id))?.phone || "-")}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-6 dark:bg-slate-950 dark:ring-white/10">
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Actividad</div>
                          <div className="mt-1 text-lg font-extrabold text-gray-900 dark:text-gray-100">Estado de la cuenta</div>
                          <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Información basada en la sesión actual.</div>

                          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-900/40 dark:ring-white/10">
                              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Último acceso</div>
                              <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">
                                {profile.iat ? formatDateTimeShort(new Date(Number(profile.iat) * 1000).toISOString()) : "-"}
                              </div>
                            </div>
                            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-900/40 dark:ring-white/10">
                              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Cuenta creada</div>
                              <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">No disponible</div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-6">
                        <div className="rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-6 dark:bg-slate-950 dark:ring-white/10">
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Seguridad</div>
                          <div className="mt-1 text-lg font-extrabold text-gray-900 dark:text-gray-100">Contraseña</div>
                          <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Te enviaremos un enlace de cambio al correo del administrador.</div>

                          <button
                            className="mt-4 w-full px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
                            onClick={() => setResetPassOpen(true)}
                          >
                            Enviar enlace de cambio
                          </button>
                        </div>

                        <div className="rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-6 dark:bg-slate-950 dark:ring-white/10">
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Sesiones</div>
                          <div className="mt-1 text-lg font-extrabold text-gray-900 dark:text-gray-100">Sesiones activas</div>
                          <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Por ahora solo se muestra la sesión actual.</div>

                          <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-900/40 dark:ring-white/10">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">Sesión actual</div>
                                <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 break-words">
                                  {typeof navigator !== "undefined" ? navigator.userAgent : "-"}
                                </div>
                              </div>
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ring-1 bg-emerald-50 text-emerald-800 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/20">
                                Activa
                              </span>
                            </div>
                          </div>

                          <button
                            className="mt-4 w-full px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-60 dark:bg-slate-900/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                            disabled
                          >
                            Cerrar otras sesiones (próximamente)
                          </button>
                        </div>
                      </div>
                    </div>

                    <Modal open={profileEditOpen} title="Editar perfil" onClose={() => setProfileEditOpen(false)}>
                      <div className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Nombre</div>
                            <input
                              className="mt-1 w-full rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 shadow-sm outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:bg-slate-900 dark:border-white/10 dark:text-gray-100 dark:focus:ring-blue-500/20"
                              value={profileEditDraft.first_name}
                              onChange={(e) => setProfileEditDraft((d: any) => ({ ...d, first_name: e.target.value }))}
                              placeholder="Nombre"
                            />
                          </div>
                          <div>
                            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Apellido</div>
                            <input
                              className="mt-1 w-full rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 shadow-sm outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:bg-slate-900 dark:border-white/10 dark:text-gray-100 dark:focus:ring-blue-500/20"
                              value={profileEditDraft.last_name}
                              onChange={(e) => setProfileEditDraft((d: any) => ({ ...d, last_name: e.target.value }))}
                              placeholder="Apellido"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Correo</div>
                            <input
                              className="mt-1 w-full rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 shadow-sm outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:bg-slate-900 dark:border-white/10 dark:text-gray-100 dark:focus:ring-blue-500/20"
                              value={profileEditDraft.email}
                              onChange={(e) => setProfileEditDraft((d: any) => ({ ...d, email: e.target.value }))}
                              placeholder="correo@ejemplo.com"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Teléfono</div>
                            <input
                              className="mt-1 w-full rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 shadow-sm outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:bg-slate-900 dark:border-white/10 dark:text-gray-100 dark:focus:ring-blue-500/20"
                              value={profileEditDraft.phone}
                              onChange={(e) => setProfileEditDraft((d: any) => ({ ...d, phone: e.target.value }))}
                              placeholder="(opcional)"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                          <button
                            className="px-5 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-60 transition dark:bg-slate-800 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-700"
                            onClick={() => setProfileEditOpen(false)}
                            disabled={profileEditSaving}
                          >
                            Cancelar
                          </button>
                          <button
                            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60 transition"
                            onClick={saveProfileEdit}
                            disabled={profileEditSaving}
                          >
                            {profileEditSaving ? "Guardando..." : "Guardar cambios"}
                          </button>
                        </div>
                      </div>
                    </Modal>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <Modal
        open={courseContentOpen}
        title={courseContentCourse ? `Contenido: ${courseContentCourse.name}` : "Contenido del curso"}
        onClose={() => {
          setCourseContentOpen(false);
          setCourseContentCourse(null);
          setCourseContentError("");
          setCourseContentAssignments([]);
          setCourseContentMaterials([]);
          setCourseContentQuizzes([]);
        }}
      >
        {courseContentLoading && <div className="text-gray-600">Cargando contenido...</div>}
        {courseContentError && <div className="text-red-700 font-semibold">{courseContentError}</div>}

                {!courseContentLoading && !courseContentError && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 flex items-center justify-between dark:bg-slate-950/40 dark:ring-white/10">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Tareas</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-100">{courseContentAssignments.length}</div>
                </div>
                <div className="h-11 w-11 rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 flex items-center justify-center dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                  <IconBook className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 flex items-center justify-between dark:bg-slate-950/40 dark:ring-white/10">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Materiales</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-100">{courseContentMaterials.length}</div>
                </div>
                <div className="h-11 w-11 rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 flex items-center justify-center dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
                    <path d="M7 3h10v18H7V3Z" stroke="currentColor" strokeWidth="2" />
                    <path d="M9 7h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M9 11h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M9 15h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
              </div>

              <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 flex items-center justify-between dark:bg-slate-950/40 dark:ring-white/10">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Quizzes</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-100">{courseContentQuizzes.length}</div>
                </div>
                <div className="h-11 w-11 rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 flex items-center justify-center dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
                    <path d="M12 3l8 4v10l-8 4-8-4V7l8-4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M9.5 12l1.7 1.7L14.8 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-gray-200 shadow-sm dark:bg-slate-950/40 dark:ring-white/10">
              <div className="px-5 py-4 border-b border-gray-100 dark:border-white/10 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Tareas</div>
                  <div className="mt-1 text-base font-extrabold text-gray-900 dark:text-gray-100">Publicadas</div>
                </div>
                <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{courseContentAssignments.length}</div>
              </div>

              {courseContentAssignments.length === 0 ? (
                <div className="p-8 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                    <IconBook className="h-6 w-6" />
                  </div>
                  <div className="mt-4 text-sm font-extrabold text-gray-900 dark:text-gray-100">Aun no hay tareas</div>
                  <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Cuando se publiquen tareas, apareceran en este listado.</div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50/70 dark:bg-slate-900/40">
                      <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                        <th className="py-3 px-5">Titulo</th>
                        <th className="py-3 pr-6">Estado</th>
                        <th className="py-3 pr-6">Entrega</th>
                        <th className="py-3 pr-5 text-right">Puntos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {courseContentAssignments.map((a: any) => {
                        const state = taskStateFromAssignment(a);
                        const due = a.due_at || a.due_date || a.due;
                        return (
                          <tr key={a.id} className="border-b border-gray-100 dark:border-white/10 last:border-0 hover:bg-gray-50/70 dark:hover:bg-slate-900/40 transition-colors">
                            <td className="py-4 px-5 text-gray-900 dark:text-gray-100 font-extrabold">{a.title || a.name || "(Sin titulo)"}</td>
                            <td className="py-4 pr-6"><TaskStatePill state={state} /></td>
                            <td className="py-4 pr-6 text-gray-700 dark:text-gray-300 font-semibold">{formatDateTimeShort(due)}</td>
                            <td className="py-4 pr-5 text-right text-gray-900 dark:text-gray-100 font-extrabold">{formatPts(a.points)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-gray-200 shadow-sm dark:bg-slate-950/40 dark:ring-white/10">
              <div className="px-5 py-4 border-b border-gray-100 dark:border-white/10 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Materiales</div>
                  <div className="mt-1 text-base font-extrabold text-gray-900 dark:text-gray-100">Publicados</div>
                </div>
                <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{courseContentMaterials.length}</div>
              </div>

              {courseContentMaterials.length === 0 ? (
                <div className="p-8 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
                    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none">
                      <path d="M7 3h10v18H7V3Z" stroke="currentColor" strokeWidth="2" />
                      <path d="M9 7h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      <path d="M9 11h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      <path d="M9 15h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </div>
                  <div className="mt-4 text-sm font-extrabold text-gray-900 dark:text-gray-100">Aun no hay materiales</div>
                  <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Cuando se publiquen materiales, apareceran en este listado.</div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50/70 dark:bg-slate-900/40">
                      <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                        <th className="py-3 px-5">Titulo</th>
                        <th className="py-3 pr-5">Recurso</th>
                      </tr>
                    </thead>
                    <tbody>
                      {courseContentMaterials.map((m: any) => {
                        const url = m.file_url || m.link_url || m.url || "";
                        const kind = m.file_url ? "Archivo" : m.link_url ? "Link" : url ? "Recurso" : "-";

                        return (
                          <tr key={m.id} className="border-b border-gray-100 dark:border-white/10 last:border-0 hover:bg-gray-50/70 dark:hover:bg-slate-900/40 transition-colors">
                            <td className="py-4 px-5 text-gray-900 dark:text-gray-100 font-extrabold">{m.title || m.name || "(Sin titulo)"}</td>
                            <td className="py-4 pr-5">
                              {url ? (
                                <div className="flex items-center gap-3">
                                  <span className="inline-flex items-center rounded-full bg-gray-50 px-2.5 py-1 text-xs font-extrabold text-gray-900 ring-1 ring-gray-200 dark:bg-slate-900/40 dark:text-gray-100 dark:ring-white/10">
                                    {kind}
                                  </span>
                                  <a className="text-blue-700 dark:text-blue-300 font-extrabold hover:underline" href={url} target="_blank" rel="noreferrer">
                                    Abrir
                                  </a>
                                  <span className="hidden md:inline text-xs text-gray-500 dark:text-gray-400 truncate max-w-[420px]">{url}</span>
                                </div>
                              ) : (
                                <span className="text-gray-600 dark:text-gray-300">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={courseStudentsOpen}
        title={courseStudentsCourse ? `Estudiantes: ${courseStudentsCourse.name}` : "Estudiantes"}
        onClose={() => {
          setCourseStudentsOpen(false);
          setCourseStudentsCourse(null);
          setCourseStudentsError("");
          setCourseStudents([]);
        }}
      >
        {courseStudentsLoading && <div className="text-gray-600 dark:text-gray-300">Cargando estudiantes...</div>}
        {courseStudentsError && <div className="text-red-700 font-semibold">{courseStudentsError}</div>}

        {!courseStudentsLoading && !courseStudentsError && courseStudents.length === 0 && (
          <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-8 text-center dark:bg-slate-950/40 dark:ring-white/10">
            <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">Sin estudiantes</div>
            <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">No hay alumnos activos en este curso.</div>
          </div>
        )}

        {!courseStudentsLoading && !courseStudentsError && courseStudents.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50/70 dark:bg-slate-900/40">
                <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                  <th className="py-3 pr-6">Estudiante</th>
                  <th className="py-3 pr-6">Correo</th>
                  <th className="py-3 pr-6">Inscripcion</th>
                  <th className="py-3 pr-6">Pago</th>
                  <th className="py-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {courseStudents.map((st) => (
                  <tr key={st.student_id} className="border-b border-gray-100 dark:border-white/10 last:border-0 hover:bg-gray-50/70 dark:hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 pr-6 text-gray-900 dark:text-gray-200 font-semibold">{st.first_name} {st.last_name}</td>
                    <td className="py-3 pr-6 text-gray-700 dark:text-gray-300">{st.email}</td>
                    <td className="py-3 pr-6"><StatusPill status={st.enrollment_status} /></td>
                    <td className="py-3 pr-6"><StatusPill status={st.payment_status} /></td>
                    <td className="py-3">
                      <button
                        className="px-4 py-2 rounded-xl bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-50"
                        disabled={String(st.enrollment_status || "").toLowerCase() !== "activo" || !courseStudentsCourse}
                        onClick={() => {
                          if (!courseStudentsCourse) return;
                          setExpelCourseId(courseStudentsCourse.id);
                          setExpelStudent(st);
                          setExpelOpen(true);
                        }}
                      >
                        Expulsar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={expelOpen}
        title={expelStudent ? `Expulsar a ${expelStudent.first_name} ${expelStudent.last_name}` : "Expulsar estudiante"}
        description="Se cancelara la inscripcion del estudiante en este curso. Ya no podra acceder al contenido."
        confirmText="Expulsar"
        cancelText="Cancelar"
        danger
        loading={expelLoading}
        onClose={() => {
          if (expelLoading) return;
          setExpelOpen(false);
          setExpelStudent(null);
          setExpelCourseId(null);
        }}
        onConfirm={async () => {
          if (!expelCourseId || !expelStudent) return;
          setExpelLoading(true);
          try {
            await apiRequest(`/api/courses/${expelCourseId}/students/${expelStudent.student_id}`, { method: "DELETE" });
            emitAppEvent("enrollments_changed");
            toast({ title: "Expulsado", description: "El estudiante fue removido del curso.", variant: "success" });
            if (courseStudentsCourse) await loadCourseStudents(courseStudentsCourse);
            setExpelOpen(false);
            setExpelStudent(null);
            setExpelCourseId(null);
          } catch (err) {
            if (err instanceof ApiError) {
              const body = err.body as any;
              toast({ title: "No se pudo expulsar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
            } else {
              toast({ title: "No se pudo expulsar", description: "Intenta de nuevo", variant: "error" });
            }
          } finally {
            setExpelLoading(false);
          }
        }}
      />
      <Modal
        open={pricingOpen}
        title={pricingCourse ? `Pago: ${pricingCourse.name}` : "Pago"}
        onClose={() => {
          if (pricingSaving) return;
          setPricingOpen(false);
          setPricingCourse(null);
          setPricingError("");
        }}
      >
        <div className="space-y-4">
          {pricingError && <div className="text-sm font-bold text-red-700">{pricingError}</div>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Precio (GTQ)</div>
              <input
                className="mt-1 w-full rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 shadow-sm outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:bg-slate-900 dark:border-white/10 dark:text-gray-100 dark:focus:ring-blue-500/20"
                value={pricingDraft.price}
                onChange={(e) => setPricingDraft((d) => ({ ...d, price: e.target.value }))}
                placeholder="0 para gratis"
                inputMode="decimal"
                disabled={pricingSaving}
              />
            </label>

            <label className="block md:col-span-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Link de pago (EBI)</div>
              <input
                className="mt-1 w-full rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 shadow-sm outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:bg-slate-900 dark:border-white/10 dark:text-gray-100 dark:focus:ring-blue-500/20"
                value={pricingDraft.payment_link}
                onChange={(e) => setPricingDraft((d) => ({ ...d, payment_link: e.target.value }))}
                placeholder="https://link.ebi.com.gt/..."
                disabled={pricingSaving}
              />
              <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">Opcional si el curso es gratis.</div>
            </label>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              className="px-5 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-60 transition dark:bg-slate-800 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-700"
              onClick={() => {
                if (pricingSaving) return;
                setPricingOpen(false);
                setPricingCourse(null);
                setPricingError("");
              }}
              disabled={pricingSaving}
            >
              Cancelar
            </button>
            <button
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60 transition"
              onClick={savePricing}
              disabled={pricingSaving}
            >
              {pricingSaving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </div>
      </Modal>
      <ConfirmDialog
        open={deleteCourseOpen}
        title={deleteCourseTarget ? `Eliminar curso: ${deleteCourseTarget.name}` : "Eliminar curso"}
        description="Esta accion es permanente. Se eliminara el curso de la plataforma."
        confirmText="Eliminar"
        cancelText="Cancelar"
        danger
        loading={deleteCourseLoading}
        onClose={() => {
          if (deleteCourseLoading) return;
          setDeleteCourseOpen(false);
          setDeleteCourseTarget(null);
        }}
        onConfirm={async () => {
          if (!deleteCourseTarget) return;
          await onDeleteCourse(deleteCourseTarget.id);
        }}
      />
      <ConfirmDialog
        open={resetPassOpen}
        title="Cambiar contraseña"
        description={profile?.email ? `Enviaremos un enlace de restablecimiento a ${profile.email}.` : "Enviaremos un enlace de restablecimiento a tu correo."}
        confirmText="Enviar enlace"
        cancelText="Cancelar"
        loading={resetPassLoading}
        onClose={() => {
          if (resetPassLoading) return;
          setResetPassOpen(false);
        }}
        onConfirm={sendPasswordResetToSelf}
      />
    </DashboardLayout>
  );
}




























