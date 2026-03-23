import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest, ApiError, getAuthToken, subscribeAuthToken } from "../services/http";

import DashboardLayout from "../components/dashboard/DashboardLayout";
import StatCard from "../components/dashboard/StatCard";
import CourseCard from "../components/dashboard/CourseCard";
import { IconGrid, IconBook, IconUser, IconWallet, IconSettings } from "../components/dashboard/icons";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import Avatar from "../components/ui/Avatar";
import { useToast } from "../components/ui/ToastProvider";
import EmptyState from "../components/ui/EmptyState";
import { emitAppEvent, subscribeAppEvent } from "../services/appEvents";

type Profile = {
  id: number;
  email: string;
  role: string;
  first_name?: string;
  last_name?: string;
  iat?: number;
  exp?: number;
};

type TeacherCourse = {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  teacher_id: number;
  start_date?: string | null;
  end_date?: string | null;
  capacity?: number | null;
  credits?: number | null;
  price?: number | null;
  classroom?: string | null;
  enrolled_count?: number;
  revenue?: number;
  image?: string | null;
};

type CourseStudentRow = {
  student_id: number;
  first_name: string;
  last_name: string;
  email: string;
  enrollment_status: "activo" | "cancelado" | "completado" | string;
  payment_status: "pendiente" | "pagado" | "cancelado" | string;
};

type CourseForm = {
  name: string;
  code: string;
  description: string;
  start_date: string;
  end_date: string;
  capacity: string;
  credits: string;
  price: string;
  classroom: string;
};

const emptyCourseForm = (): CourseForm => ({
  name: "",
  code: "",
  description: "",
  start_date: "",
  end_date: "",
  capacity: "",
  credits: "",
  price: "",
  classroom: "",
});

type TabKey = "dashboard" | "courses" | "create" | "students" | "payments" | "profile";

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

function StatusPill({ status }: { status: string }) {
  const style =
    status === "pagado" || status === "activo"
      ? "bg-green-50 text-green-700 ring-green-100"
      : status === "pendiente"
        ? "bg-amber-50 text-amber-800 ring-amber-100"
        : status === "cancelado"
          ? "bg-red-50 text-red-700 ring-red-100"
          : status === "completado"
            ? "bg-blue-50 text-blue-700 ring-blue-100"
          : "bg-gray-50 text-gray-800 ring-gray-100";

  return (
    <span className={classNames("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ring-1", style)}>
      {status}
    </span>
  );
}

function toCoursePayload(form: CourseForm) {
  return {
    name: form.name,
    code: form.code,
    description: form.description,
    start_date: form.start_date || null,
    end_date: form.end_date || null,
    capacity: form.capacity ? Number(form.capacity) : null,
    credits: form.credits ? Number(form.credits) : null,
    classroom: form.classroom || null,
  };
}

function Input({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</div>
      <input
        {...props}
        className={classNames(
          "mt-2 w-full rounded-xl bg-gray-50 border border-gray-200 px-3 py-2.5 text-sm",
          "focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300",
          props.className
        )}
      />
    </label>
  );
}

function Textarea({ label, ...props }: { label: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="block">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</div>
      <textarea
        {...props}
        className={classNames(
          "mt-2 w-full rounded-xl bg-gray-50 border border-gray-200 px-3 py-2.5 text-sm min-h-[110px]",
          "focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300",
          props.className
        )}
      />
    </label>
  );
}

function Modal({ open, title, children, onClose }: { open: boolean; title: string; children: React.ReactNode; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute inset-0 flex items-start justify-center p-4 sm:p-8 overflow-auto">
        <div className="w-full max-w-3xl rounded-2xl bg-white shadow-xl ring-1 ring-black/5">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="text-lg font-extrabold text-gray-900">{title}</div>
            <button className="p-2 rounded-xl hover:bg-gray-100" onClick={onClose} aria-label="Cerrar">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default function TeacherDashboardPage() {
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
  const [profile, setProfile] = useState<Profile | null>(null);
  const [resetPassOpen, setResetPassOpen] = useState(false);
  const [resetPassLoading, setResetPassLoading] = useState(false);

  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState("");
  const [courses, setCourses] = useState<TeacherCourse[]>([]);

  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [expelOpen, setExpelOpen] = useState(false);
  const [expelLoading, setExpelLoading] = useState(false);
  const [expelStudent, setExpelStudent] = useState<CourseStudentRow | null>(null);
  const [deleteCourseOpen, setDeleteCourseOpen] = useState(false);
  const [deleteCourseLoading, setDeleteCourseLoading] = useState(false);
  const [deleteCourseTarget, setDeleteCourseTarget] = useState<TeacherCourse | null>(null);

  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState("");
  const [students, setStudents] = useState<CourseStudentRow[]>([]);

  const [createForm, setCreateForm] = useState<CourseForm>(() => emptyCourseForm());

  const [createError, setCreateError] = useState("");
  const [createSaving, setCreateSaving] = useState(false);
  const [createImageFile, setCreateImageFile] = useState<File | null>(null);
  const [createImagePreview, setCreateImagePreview] = useState<string>("");
  const [createImageUploading, setCreateImageUploading] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editCourse, setEditCourse] = useState<TeacherCourse | null>(null);

  const [editForm, setEditForm] = useState<CourseForm>(() => emptyCourseForm());
  const [editError, setEditError] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState<string>("");
  const [editImageUploading, setEditImageUploading] = useState(false);
  const [editImageRemove, setEditImageRemove] = useState(false);

  const sidebarItems = useMemo(
    () => [
      { id: "dashboard", label: "Dashboard", icon: IconGrid },
      { id: "courses", label: "Mis cursos", icon: IconBook },
      { id: "create", label: "Crear curso", icon: IconSettings },
      { id: "students", label: "Estudiantes", icon: IconUser },
      { id: "payments", label: "Pagos", icon: IconWallet },
      { id: "profile", label: "Perfil", icon: IconUser },
    ],
    []
  );

  const stats = useMemo(() => {
    const totalCourses = courses.length;
    const totalStudents = courses.reduce((sum, c) => sum + Number(c.enrolled_count || 0), 0);
    const totalRevenue = courses.reduce((sum, c) => sum + Number(c.revenue || 0), 0);
    return { totalCourses, totalStudents, totalRevenue };
  }, [courses]);

  const refreshProfile = async () => {
    setProfileLoading(true);
    setProfileError("");
    try {
      const res = await apiRequest("/api/auth/profile");
      const u = (res.data as any)?.user;
      setProfile(u || null);

      const role = String(u?.role || "").toLowerCase();
      if (role && role !== "maestro" && role !== "teacher") {
        if (role === "admin") navigate("/admin", { replace: true });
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
  const refreshCourses = async () => {
    setCoursesLoading(true);
    setCoursesError("");
    try {
      const res = await apiRequest("/api/teacher/courses");
      const list = Array.isArray(res.data) ? (res.data as TeacherCourse[]) : [];
      setCourses(list.filter((c) => String((c as any).status || "").toLowerCase() !== "cancelado"));
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setCoursesError(body?.message || "No se pudieron cargar los cursos");
      } else {
        setCoursesError("No se pudieron cargar los cursos");
      }
    } finally {
      setCoursesLoading(false);
    }
  };


  useEffect(() => {
    const off1 = subscribeAppEvent("courses_changed", () => {
      refreshCourses().catch(() => null);
    });
    const off2 = subscribeAppEvent("enrollments_changed", () => {
      if (selectedCourseId) loadStudents(selectedCourseId).catch(() => null);
    });
    return () => {
      off1();
      off2();
    };
  }, [selectedCourseId]);

  useEffect(() => {
    if (!token) return;
    refreshProfile();
    refreshCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const run = () => {
      refreshCourses().catch(() => null);
      if (selectedCourseId) loadStudents(selectedCourseId).catch(() => null);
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
  }, [selectedCourseId]);

  const loadStudents = async (courseId: number) => {
    setStudentsLoading(true);
    setStudentsError("");
    setStudents([]);
    try {
      const res = await apiRequest(`/api/courses/${courseId}/students`);
      const list = Array.isArray(res.data) ? (res.data as CourseStudentRow[]) : [];
      setStudents(list.filter((st) => String(st.enrollment_status || "").toLowerCase() !== "cancelado"));
      setSelectedCourseId(courseId);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setStudentsError(body?.message || "No se pudieron cargar estudiantes");
      } else {
        setStudentsError("No se pudieron cargar estudiantes");
      }
    } finally {
      setStudentsLoading(false);
    }
  };

  const onCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateSaving(true);
    setCreateError("");

    try {
      const created = await apiRequest("/api/courses", {
        method: "POST",
        body: { ...toCoursePayload(createForm) },
      });

      const courseId = Number((created.data as any)?.courseId);

      // Si hay imagen, la subimos despues de crear el curso.
      if (createImageFile && Number.isFinite(courseId) && courseId > 0) {
        setCreateImageUploading(true);
        try {
          const fd = new FormData();
          fd.append("file", createImageFile, createImageFile.name);
          const up = await apiRequest("/api/uploads/courses", { method: "POST", body: fd });
          const imageUrl = String((up.data as any)?.url || "");
          if (!imageUrl) throw new Error("URL de imagen no recibida");

          await apiRequest(`/api/courses/${courseId}`, {
            method: "PUT",
            body: { image: imageUrl },
          });
        } catch {
          toast({
            title: "Curso creado",
            description: "No se pudo subir la imagen. Puedes agregarla desde Editar.",
            variant: "info",
          });
        } finally {
          setCreateImageUploading(false);
        }
      }

      setCreateForm(emptyCourseForm());
      setCreateImageFile(null);
      setCreateImagePreview("");
      await refreshCourses();
      toast({ title: "Curso creado", description: "Se creo correctamente.", variant: "success" });
      emitAppEvent("courses_changed");
      emitAppEvent("enrollments_changed");
      setActiveTab("courses");
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        const msg = String(body?.message || "No se pudo crear el curso");
        setCreateError(msg);
        toast({ title: "No se pudo crear", description: msg, variant: "error" });
      } else {
        setCreateError("No se pudo crear el curso");
        toast({ title: "No se pudo crear", description: "Intenta de nuevo.", variant: "error" });
      }
    } finally {
      setCreateSaving(false);
    }
  };
  const openEdit = (c: TeacherCourse) => {
    setEditCourse(c);
    setEditForm({
      name: c.name || "",
      code: c.code || "",
      description: c.description || "",
      start_date: (c.start_date || "").slice(0, 10),
      end_date: (c.end_date || "").slice(0, 10),
      capacity: c.capacity !== null && c.capacity !== undefined ? String(c.capacity) : "",
      credits: c.credits !== null && c.credits !== undefined ? String(c.credits) : "",
      price: c.price !== null && c.price !== undefined ? String(c.price) : "",
      classroom: c.classroom || "",
    });
    setEditOpen(true);
    setEditError("");
    setEditImageFile(null);
    setEditImageRemove(false);
    setEditImagePreview(c.image || "");
  };


  const onDeleteCourse = async (course: TeacherCourse) => {
    setDeleteCourseLoading(true);
    try {
      await apiRequest(`/api/courses/${course.id}`, { method: "DELETE" });
      toast({ title: "Curso eliminado", description: "El curso fue eliminado correctamente.", variant: "success" });
      await refreshCourses();
      emitAppEvent("courses_changed");
      emitAppEvent("enrollments_changed");

      // Close Edit modal if it was open for this course.
      setEditOpen(false);
      setEditCourse(null);
      setEditError("");
      setEditImageFile(null);
      setEditImageRemove(false);
      setEditImagePreview("");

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

  const onSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCourse) return;
    setEditSaving(true);
    setEditError("");

    try {
      let imageUrl: string | null = null;

      if (editImageFile) {
        setEditImageUploading(true);
        try {
          const fd = new FormData();
          fd.append("file", editImageFile, editImageFile.name);
          const up = await apiRequest("/api/uploads/courses", { method: "POST", body: fd });
          imageUrl = String((up.data as any)?.url || "");
          if (!imageUrl) throw new Error("URL de imagen no recibida");
        } finally {
          setEditImageUploading(false);
        }
      }

      const body: any = { ...toCoursePayload(editForm) };

      if (editImageRemove) {
        body.image = null;
      } else if (imageUrl) {
        body.image = imageUrl;
      }

      await apiRequest(`/api/courses/${editCourse.id}`, {
        method: "PUT",
        body,
      });

      setEditOpen(false);
      setEditCourse(null);
      setEditImageFile(null);
      setEditImageRemove(false);
      setEditImagePreview("");
      await refreshCourses();
      emitAppEvent("courses_changed");
      emitAppEvent("enrollments_changed");
      toast({ title: "Curso actualizado", description: "Cambios guardados correctamente.", variant: "success" });
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        const msg = String(body?.message || "No se pudo actualizar el curso");
        setEditError(msg);
        toast({ title: "No se pudo guardar", description: msg, variant: "error" });
      } else {
        setEditError("No se pudo actualizar el curso");
        toast({ title: "No se pudo guardar", description: "Intenta de nuevo.", variant: "error" });
      }
    } finally {
      setEditSaving(false);
    }
  };
  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  return (
    <DashboardLayout title="Maestro" items={sidebarItems} activeId={activeTab} onSelect={(id) => setActiveTab(id as TabKey)}>
      <div className="space-y-6">
        {(profileError || coursesError) && (
          <div className="rounded-2xl bg-white shadow-sm ring-1 ring-red-100 p-5">
            <div className="text-sm font-bold text-red-700">{profileError || coursesError}</div>
          </div>
        )}

        {/* Header */}
        {activeTab === "dashboard" && (
        <>
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Gestion del curso</div>
              <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
                {profileLoading ? "Cargando..." : `Hola, ${(profile?.first_name || "").trim()}`}
              </h1>
              <p className="mt-2 text-gray-600">Crea, edita y administra cursos como en una plataforma profesional.</p>
            </div>
            <div className="flex gap-2">
              <button
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
                onClick={refreshCourses}
                disabled={coursesLoading}
              >
                {coursesLoading ? "Actualizando..." : "Actualizar"}
              </button>
              <button
                className="px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                onClick={() => setActiveTab("create")}
              >
                Crear curso
              </button>
            </div>
          </div>
        </div>

        </>
        )}
        {/* Stats */}
        {activeTab === "dashboard" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Cursos" value={String(stats.totalCourses)} hint="Creados" tone="blue" />
          <StatCard label="Estudiantes" value={String(stats.totalStudents)} hint="Inscritos" tone="amber" />
          <StatCard label="Ingresos" value={money(stats.totalRevenue)} hint="Pagos confirmados" tone="green" />
        </div>

        )}
        {/* Content */}
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
          <div className="px-6 pt-5">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "dashboard", label: "Resumen" },
                  { id: "courses", label: "Mis cursos" },
                  { id: "create", label: "Crear" },
                  { id: "students", label: "Estudiantes" },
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
            {coursesLoading && <div className="text-gray-600">Cargando cursos...</div>}

            {!coursesLoading && activeTab === "dashboard" && (
              <div>                <div className="flex items-center justify-between">
                  <div className="text-sm font-extrabold text-gray-900">Cursos recientes</div>
                  <div className="text-sm text-gray-600">{courses.length} en total</div>
                </div>

                {courses.length === 0 ? (
                  <div className="mt-4 text-gray-600">Aun no has creado cursos.</div>
                ) : (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {courses.slice(0, 6).map((c) => (
                      <CourseCard
                        key={c.id}
                        title={c.name}
                        teacherName={c.code ? `Codigo: ${c.code}` : undefined}
                        priceLabel={priceLabelFrom(c.price)}
                        thumbnailUrl={c.image || null}
                        action={
                          <div className="grid grid-cols-1 gap-2">
                            <button
                              className="w-full px-4 py-2 rounded-xl bg-gray-900 text-white font-extrabold hover:bg-gray-950"
                              onClick={() => navigate(`/teacher/course/${c.id}?tab=tareas`)}
                            >
                              Crear tareas
                            </button>
                            <div className="flex gap-2">
                              <button
                                className="flex-1 px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
                                onClick={() => openEdit(c)}
                              >
                                Editar
                              </button>
                              <button
                                className="flex-1 px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                                onClick={() => {
                                  setActiveTab("students");
                                  loadStudents(c.id);
                                }}
                              >
                                Ver estudiantes
                              </button>
                            </div>
                          </div>
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {!coursesLoading && activeTab === "courses" && (
              <div>                <div className="flex items-center justify-between">
                  <div className="text-sm font-extrabold text-gray-900">Mis cursos</div>
                  <div className="text-sm text-gray-600">Gestión</div>
                </div>

                {courses.length === 0 ? (
                  <div className="mt-4">
                  <EmptyState
                    title="Aún no tienes cursos"
                    description="Crea tu primer curso para empezar a publicar contenido, tareas y calificaciones."
                    action={(
                      <button
                        className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 transition"
                        onClick={() => setActiveTab("create")}
                      >
                        Crear curso
                      </button>
                    )}
                  />
                </div>
                ) : (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {courses.map((c) => (
                      <div key={c.id} className="rounded-2xl bg-white ring-1 ring-gray-100 shadow-sm p-5">
                        <div className="mb-4 aspect-[16/9] rounded-2xl overflow-hidden bg-gradient-to-br from-blue-600 to-blue-500 ring-1 ring-gray-100">
                          {c.image ? (
                            <img src={c.image} alt={c.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-white/90 font-extrabold">
                              Portada del curso
                            </div>
                          )}
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-gray-900 font-extrabold tracking-tight truncate">{c.name}</div>
                            <div className="mt-1 text-sm text-gray-600">Codigo: {c.code}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-gray-500">Precio</div>
                            <div className="text-sm font-extrabold text-gray-900">{Number(c.price || 0) === 0 ? "Gratis" : money(Number(c.price || 0))}</div>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                          <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-3">
                            <div className="text-xs text-gray-500 font-semibold uppercase tracking-wide">Inscritos</div>
                            <div className="mt-1 text-lg font-extrabold text-gray-900">{Number(c.enrolled_count || 0)}</div>
                          </div>
                          <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-3">
                            <div className="text-xs text-gray-500 font-semibold uppercase tracking-wide">Ingresos</div>
                            <div className="mt-1 text-lg font-extrabold text-gray-900">{money(Number(c.revenue || 0))}</div>
                          </div>
                        </div>
                        <div className="mt-4 grid grid-cols-1 gap-2">
                          <button
                            className="w-full px-4 py-2 rounded-xl bg-gray-900 text-white font-extrabold hover:bg-gray-950"
                            onClick={() => navigate(`/teacher/course/${c.id}`)}
                          >
                            Abrir aula
                          </button>
                          <div className="flex gap-2">
                            <button className="flex-1 px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700" onClick={() => openEdit(c)}>
                              Editar
                            </button>
                            <button
                              className="flex-1 px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                              onClick={() => {
                                setActiveTab("students");
                                loadStudents(c.id);
                              }}
                            >
                              Estudiantes
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "create" && (
              <div className="max-w-3xl">
                <div className="text-sm font-extrabold text-gray-900">Crear curso</div>
                <p className="mt-1 text-sm text-gray-600">Define el precio, fechas y capacidad. Puedes marcarlo como gratis.</p>

                {createError && <div className="mt-4 text-sm font-semibold text-red-700">{createError}</div>}

                <form className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4" onSubmit={onCreateCourse}>
                  <Input label="Nombre" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} required />
                  <Input label="Codigo" value={createForm.code} onChange={(e) => setCreateForm({ ...createForm, code: e.target.value })} required />
                  <Input label="Inicio" type="date" value={createForm.start_date} onChange={(e) => setCreateForm({ ...createForm, start_date: e.target.value })} />
                  <Input label="Fin" type="date" value={createForm.end_date} onChange={(e) => setCreateForm({ ...createForm, end_date: e.target.value })} />
                  <Input label="Aula" value={createForm.classroom} onChange={(e) => setCreateForm({ ...createForm, classroom: e.target.value })} />
                  <div className="sm:col-span-2 rounded-2xl bg-white ring-1 ring-gray-100 shadow-sm p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-extrabold text-gray-900">Imagen del curso</div>
                        <div className="mt-1 text-xs text-gray-600">PNG/JPG/WebP (max 5MB). Se mostrara en las tarjetas del catalogo.</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {createImageUploading && <div className="text-xs font-semibold text-gray-600">Subiendo...</div>}
                        <label className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 cursor-pointer">
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files && e.target.files[0];
                              if (!f) return;
                              setCreateImageFile(f);
                              setCreateImagePreview(URL.createObjectURL(f));
                            }}
                          />
                          {createImageFile ? "Cambiar" : "Subir"}
                        </label>
                        {createImageFile && (
                          <button
                            type="button"
                            className="px-4 py-2 rounded-xl bg-white text-red-700 font-extrabold ring-1 ring-red-200 hover:bg-red-50"
                            onClick={() => {
                              setCreateImageFile(null);
                              setCreateImagePreview("");
                            }}
                          >
                            Quitar
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 items-start">
                      <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-gradient-to-br from-blue-600 to-blue-500 ring-1 ring-gray-100">
                        {createImagePreview ? (
                          <img src={createImagePreview} alt="Preview" className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-white/90 font-extrabold">
                            Sin imagen
                          </div>
                        )}
                      </div>
                      <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Recomendacion</div>
                        <div className="mt-2 text-sm font-extrabold text-gray-900">1200 x 750</div>
                        <div className="mt-1 text-xs text-gray-600">Una imagen horizontal se ve mejor en las tarjetas.</div>
                        {createImageFile && (
                          <div className="mt-3 text-xs text-gray-600">Archivo: <span className="font-bold">{createImageFile.name}</span></div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-2 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                    <div className="text-sm font-extrabold text-gray-900">Precio del curso</div>
                    <div className="mt-1 text-xs text-gray-600">El precio y el link de pago los define el Administrador.</div>
                  </div>
                  <Input label="Capacidad" inputMode="numeric" value={createForm.capacity} onChange={(e) => setCreateForm({ ...createForm, capacity: e.target.value })} />
                  <Input label="Creditos" inputMode="numeric" value={createForm.credits} onChange={(e) => setCreateForm({ ...createForm, credits: e.target.value })} />

                  <div className="sm:col-span-2">
                    <Textarea label="Descripcion" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} />
                  </div>

                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60"
                      disabled={createSaving || createImageUploading}
                    >
                      {createImageUploading ? "Subiendo imagen..." : createSaving ? "Creando..." : "Crear curso"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {activeTab === "students" && (
              <div>
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-gray-900">Estudiantes</div>
                    <div className="mt-1 text-sm text-gray-600">Selecciona un curso para ver inscritos y estado de pago.</div>
                  </div>
                  <div className="flex gap-2 items-center">
                    <select
                      className="rounded-xl bg-gray-50 border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300"
                      value={selectedCourseId ?? ""}
                      onChange={(e) => {
                        const id = Number(e.target.value);
                        if (Number.isFinite(id)) loadStudents(id);
                      }}
                    >
                      <option value="">Selecciona un curso</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedCourse && (
                  <div className="mt-3 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                    <div className="text-sm font-extrabold text-gray-900">{selectedCourse.name}</div>
                    <div className="text-xs text-gray-600">Codigo: {selectedCourse.code}</div>
                  </div>
                )}

                {studentsLoading && <div className="mt-4 text-gray-600">Cargando estudiantes...</div>}
                {studentsError && <div className="mt-4 text-red-700 font-semibold">{studentsError}</div>}

                {!studentsLoading && !studentsError && selectedCourseId && students.length === 0 && (
                  <div className="mt-4">
                  <EmptyState
                    title="Sin estudiantes inscritos"
                    description="Cuando un estudiante se inscriba, aparecerá aquí con su estado de pago."
                    compact
                  />
                </div>
                )}

                {!studentsLoading && !studentsError && students.length > 0 && (
                  <div className="mt-4 overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="text-left text-gray-500 border-b">
                          <th className="py-3 pr-6">Estudiante</th>
                          <th className="py-3 pr-6">Correo</th>
                          <th className="py-3 pr-6">Inscripcion</th>
                          <th className="py-3 pr-6">Pago</th>
                          <th className="py-3">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((s) => (
                          <tr key={s.student_id} className="border-b last:border-0">
                            <td className="py-3 pr-6 text-gray-900 font-semibold">{s.first_name} {s.last_name}</td>
                            <td className="py-3 pr-6 text-gray-700">{s.email}</td>
                            <td className="py-3 pr-6"><StatusPill status={s.enrollment_status} /></td>
                            <td className="py-3 pr-6"><StatusPill status={s.payment_status} /></td>
                            <td className="py-3">
                              <div className="flex gap-2">
                                <button
                                  className="px-4 py-2 rounded-xl bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-50"
                                  disabled={String(s.enrollment_status || "").toLowerCase() !== "activo"}
                                  onClick={() => {
                                    setExpelStudent(s);
                                    setExpelOpen(true);
                                  }}
                                >
                                  Expulsar
                                </button>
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

            
            {activeTab === "profile" && (
              <div>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Cuenta</div>
                    <div className="mt-1 text-2xl font-extrabold text-gray-900">Perfil</div>
                    <div className="mt-1 text-sm text-gray-600">Vista de solo lectura para el maestro.</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60"
                      onClick={() => setResetPassOpen(true)}
                      disabled={profileLoading || !!profileError || !profile}
                    >
                      Cambiar contraseña
                    </button>
                  </div>
                </div>

                {profileLoading && <div className="mt-4 text-gray-600">Cargando perfil...</div>}
                {profileError && <div className="mt-4 text-red-700 font-semibold">{profileError}</div>}

                {!profileLoading && !profileError && profile && (
                  <div className="mt-6 rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-4">
                        <Avatar name={`${profile.first_name || ""} ${profile.last_name || ""}`.trim() || "Maestro"} size={56} />
                        <div className="min-w-0">
                          <div className="text-xl font-extrabold text-gray-900 truncate">
                            {`${profile.first_name || ""} ${profile.last_name || ""}`.trim() || "Maestro"}
                          </div>
                          <div className="mt-0.5 text-sm text-gray-600 truncate">{profile.email}</div>
                          <div className="mt-2">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ring-1 bg-blue-50 text-blue-700 ring-blue-100">
                              {String(profile.role || "maestro").toLowerCase()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Último acceso</div>
                          <div className="mt-1 text-sm font-extrabold text-gray-900">
                            {profile.iat ? formatDateTimeShort(new Date(Number(profile.iat) * 1000).toISOString()) : "-"}
                          </div>
                        </div>
                        <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Expira</div>
                          <div className="mt-1 text-sm font-extrabold text-gray-900">
                            {profile.exp ? formatDateTimeShort(new Date(Number(profile.exp) * 1000).toISOString()) : "-"}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Nombre</div>
                        <div className="mt-1 text-sm font-extrabold text-gray-900">{profile.first_name || "-"}</div>
                      </div>
                      <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Apellido</div>
                        <div className="mt-1 text-sm font-extrabold text-gray-900">{profile.last_name || "-"}</div>
                      </div>
                      <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 md:col-span-2">
                        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Correo</div>
                        <div className="mt-1 text-sm font-extrabold text-gray-900">{profile.email || "-"}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
{activeTab === "payments" && (
              <div>
                <div className="text-sm font-extrabold text-gray-900">Pagos</div>
                <div className="mt-1 text-sm text-gray-600">Resumen de ingresos (solo pagos con estado 'pagado').</div>

                {coursesLoading ? (
                  <div className="mt-4 text-gray-600">Cargando...</div>
                ) : coursesError ? (
                  <div className="mt-4 text-red-700 font-semibold">{coursesError}</div>
                ) : courses.length === 0 ? (
                  <div className="mt-4 text-gray-600">Aun no hay cursos.</div>
                ) : (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {courses.map((c) => (
                      <div key={c.id} className="rounded-2xl bg-white ring-1 ring-gray-100 shadow-sm p-5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-gray-900 font-extrabold truncate">{c.name}</div>
                          <div className="mt-1 text-xs text-gray-600">Inscritos: {Number(c.enrolled_count || 0)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-gray-500">Ingresos</div>
                          <div className="text-lg font-extrabold text-gray-900">{money(Number(c.revenue || 0))}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      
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
        }}
        onConfirm={async () => {
          if (!selectedCourseId || !expelStudent) return;
          setExpelLoading(true);
          try {
            await apiRequest(`/api/courses/${selectedCourseId}/students/${expelStudent.student_id}`, { method: "DELETE" });
            toast({ title: "Expulsado", description: "El estudiante fue removido del curso.", variant: "success" });
            await loadStudents(selectedCourseId);
            setExpelOpen(false);
            setExpelStudent(null);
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
      <ConfirmDialog
        open={deleteCourseOpen}
        title={deleteCourseTarget ? `Eliminar curso: ${deleteCourseTarget.name}` : "Eliminar curso"}
        description="Esta accion es permanente. Se eliminara el curso."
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
          await onDeleteCourse(deleteCourseTarget);
        }}
      /><Modal open={editOpen} title="Editar curso" onClose={() => setEditOpen(false)}>
        {!editCourse ? (
          <div className="mt-2">
            <EmptyState
              title="Selecciona un curso"
              description="Elige un curso para editar sus datos y actualizar la portada."
              compact
            />
          </div>
        ) : (
          <form className="grid grid-cols-1 sm:grid-cols-2 gap-4" onSubmit={onSaveEdit}>
            {editError && <div className="sm:col-span-2 text-sm font-semibold text-red-700">{editError}</div>}

            <Input label="Nombre" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
            <Input label="Codigo" value={editForm.code} onChange={(e) => setEditForm({ ...editForm, code: e.target.value })} required />
            <Input label="Inicio" type="date" value={editForm.start_date} onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })} />
            <Input label="Fin" type="date" value={editForm.end_date} onChange={(e) => setEditForm({ ...editForm, end_date: e.target.value })} />
            <Input label="Aula" value={editForm.classroom} onChange={(e) => setEditForm({ ...editForm, classroom: e.target.value })} />
            <div className="sm:col-span-2 rounded-2xl bg-white ring-1 ring-gray-100 shadow-sm p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-extrabold text-gray-900">Imagen del curso</div>
                  <div className="mt-1 text-xs text-gray-600">Actualiza la portada que se ve en las tarjetas.</div>
                </div>
                <div className="flex items-center gap-2">
                  {editImageUploading && <div className="text-xs font-semibold text-gray-600">Subiendo...</div>}
                  <label className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files && e.target.files[0];
                        if (!f) return;
                        setEditImageFile(f);
                        setEditImageRemove(false);
                        setEditImagePreview(URL.createObjectURL(f));
                      }}
                    />
                    Cambiar
                  </label>
                  <button
                    type="button"
                    className="px-4 py-2 rounded-xl bg-white text-red-700 font-extrabold ring-1 ring-red-200 hover:bg-red-50"
                    onClick={() => {
                      setEditImageFile(null);
                      setEditImageRemove(true);
                      setEditImagePreview("");
                    }}
                  >
                    Quitar
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 items-start">
                <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-gradient-to-br from-blue-600 to-blue-500 ring-1 ring-gray-100">
                  {editImagePreview ? (
                    <img src={editImagePreview} alt="Imagen actual" className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-white/90 font-extrabold">
                      Sin imagen
                    </div>
                  )}
                </div>
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Estado</div>
                  <div className="mt-2 text-sm font-extrabold text-gray-900">
                    {editImageRemove ? "Se eliminara al guardar" : editImageFile ? "Nueva imagen lista" : editImagePreview ? "Imagen actual" : "Sin imagen"}
                  </div>
                  <div className="mt-1 text-xs text-gray-600">Guarda cambios para aplicar.</div>
                </div>
              </div>
            </div>

            <div className="sm:col-span-2 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
              <div className="text-sm font-extrabold text-gray-900">Precio del curso</div>
              <div className="mt-1 text-xs text-gray-600">El precio y el link de pago los define el Administrador.</div>
            </div>
            <Input label="Capacidad" inputMode="numeric" value={editForm.capacity} onChange={(e) => setEditForm({ ...editForm, capacity: e.target.value })} />
            <Input label="Creditos" inputMode="numeric" value={editForm.credits} onChange={(e) => setEditForm({ ...editForm, credits: e.target.value })} />

            <div className="sm:col-span-2">
              <Textarea label="Descripcion" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
            </div>

            <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <button
                type="button"
                className="px-5 py-2.5 rounded-xl bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-60"
                disabled={editSaving || editImageUploading || deleteCourseLoading}
                onClick={() => {
                  if (!editCourse) return;
                  setDeleteCourseTarget(editCourse);
                  setDeleteCourseOpen(true);
                }}
              >
                Eliminar curso
              </button>
              <button type="button" className="px-5 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50" onClick={() => setEditOpen(false)}>
                Cancelar
              </button>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60" disabled={editSaving || editImageUploading}>
                {editImageUploading ? "Subiendo imagen..." : editSaving ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </form>
        )}
      </Modal>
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



























