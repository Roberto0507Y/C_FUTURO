import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { apiRequest, apiDownload, ApiError } from "../services/http";
import { logoutRequest, profileRequest } from "../services/auth.service";

import CourseLayout from "../components/course/CourseLayout";
import { IconAnnouncements, IconMaterials, IconAssignments, IconQuiz, IconGrades, IconAttendance, IconDiscussions, IconSettings, IconBack, IconRefresh, IconRoom } from "../components/course/icons";
import { useToast } from "../components/ui/ToastProvider";
import EmptyState from "../components/ui/EmptyState";
type TabKey = "dashboard" | "anuncios" | "materiales" | "tareas" | "quizzes" | "calificar" | "asistencia" | "foros" | "sala" | "configuracion";

type Announcement = { id: number; title: string; body: string; created_at: string };

type Material = { id: number; title: string; body?: string | null; file_url?: string | null; created_at: string };

type Assignment = { id: number; title: string; description?: string | null; due_at?: string | null; points?: number | null; attempts_limit?: number | null };

type Quiz = { id: number; title: string; description?: string | null; due_at?: string | null; points?: number | null; attempts_limit?: number | null };

type QuizQuestionDraft = {
  id: string;
  qtype: "short_answer" | "true_false" | "multiple_choice";
  prompt: string;
  points: string;
  correct_text: string;
  correct_bool: boolean;
  options: Array<{ id: string; text: string; is_correct: boolean }>;
};

type QuizSubmissionRow = {
  student_id: number;
  first_name: string;
  last_name: string;
  email: string;
  submitted_at: string | null;
  score: number | null;
  max_score: number | null;
};


type SubmissionRow = {
  id: number;
  student_id: number;
  content?: string | null;
  file_url?: string | null;
  submitted_at: string;
  first_name: string;
  last_name: string;
  email: string;
  score?: number | null;
  feedback?: string | null;
};


type AttendanceStudent = {
  student_id: number;
  first_name: string;
  last_name: string;
  email: string;
  status: "presente" | "ausente" | null;
};
type CourseStudentRow = {
  student_id: number;
  first_name: string;
  last_name: string;
  email: string;
  enrollment_status?: string;
  payment_status?: string;
};

type GradeDraft = { score: string; feedback: string; saving?: boolean; msg?: string; locked?: boolean };
type Topic = { id: number; title: string; body?: string | null; created_at: string; first_name: string; last_name: string };

type Post = { id: number; body: string; created_at: string; first_name: string; last_name: string };

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function isPdfUrl(url: string) {
  try {
    const clean = url.split("#")[0].split("?")[0].toLowerCase();
    return clean.endsWith(".pdf");
  } catch {
    return false;
  }
}

function PreviewModal({
  open,
  title,
  onClose,
  fileUrl,
  content,
  submittedAt,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  fileUrl?: string | null;
  content?: string | null;
  submittedAt?: string | null;
}) {
  if (!open) return null;
  const url = fileUrl ? String(fileUrl) : "";
  const canEmbedPdf = url && isPdfUrl(url);

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute inset-0 flex items-start justify-center p-4 sm:p-8 overflow-auto">
        <div className="w-full max-w-5xl rounded-2xl bg-white shadow-xl ring-1 ring-black/5">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-lg font-extrabold text-gray-900 truncate">{title}</div>
              {submittedAt ? (
                <div className="mt-0.5 text-xs text-gray-500">Enviado: {new Date(submittedAt).toLocaleString()}</div>
              ) : null}
            </div>
            <button className="p-2 rounded-xl hover:bg-gray-100" onClick={onClose} aria-label="Cerrar">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <div className="p-6 space-y-5">
            {url ? (
              <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Archivo / Enlace</div>
                <a
                  className="mt-2 inline-flex items-center gap-2 text-sm font-extrabold text-blue-700 hover:underline break-all"
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir en nueva pestana
                </a>
                {canEmbedPdf ? (
                  <div className="mt-4">
                    <iframe
                      title="Vista previa PDF"
                      src={url}
                      className="w-full h-[70vh] rounded-2xl bg-white ring-1 ring-gray-200"
                    />
                  </div>
                ) : (
                  <div className="mt-3 text-xs text-gray-600">
                    Vista previa disponible solo para PDF. Si es otro tipo de archivo, abre el enlace.
                  </div>
                )}
              </div>
            ) : null}

            {content ? (
              <div className="rounded-2xl bg-white ring-1 ring-gray-200 p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Texto</div>
                <div className="mt-2 text-sm text-gray-900 whitespace-pre-wrap">{content}</div>
              </div>
            ) : null}

            {!url && !content ? (
              <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-sm text-gray-600">
                Esta entrega no tiene archivo ni texto.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function normalizeDueAt(input: string): string | null {
  const raw = String(input || "").trim();
  if (!raw) return null;
  // datetime-local => "YYYY-MM-DDTHH:mm"
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
    return raw.replace("T", " ") + ":00";
  }
  // Soporta el formato anterior: "YYYY-MM-DD HH:mm"
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}$/.test(raw)) {
    return raw + ":00";
  }
  return raw;
}

export default function TeacherCourseRoomPage() {
  const { id } = useParams();
  const courseId = Number(id);
  const navigate = useNavigate();
  const { toast } = useToast();
  const location = useLocation();

  const tabFromQuery = useMemo(() => {
    const raw = new URLSearchParams(location.search).get("tab");
    if (!raw) return null;
    const t = raw.toLowerCase();
    const allowed: TabKey[] = [
      "dashboard",
      "anuncios",
      "materiales",
      "tareas",
      "quizzes",
      "calificar",
      "asistencia",
      "foros",
      "sala",
      "configuracion",
    ];
    return allowed.includes(t as TabKey) ? (t as TabKey) : null;
  }, [location.search]);

  const [tab, setTab] = useState<TabKey>("dashboard");

  const setTabSynced = (next: TabKey) => {
    setTab(next);
    const params = new URLSearchParams(location.search);
    params.set("tab", next);
    const search = "?" + params.toString();
    navigate({ pathname: location.pathname, search }, { replace: true });
  };

  useEffect(() => {
    if (tabFromQuery) setTab(tabFromQuery);
  }, [tabFromQuery]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState<any>(null);
  const [roomInfo, setRoomInfo] = useState<any>(null);

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);

  const [attendanceDate, setAttendanceDate] = useState<string>(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  });
  const [attendanceStudents, setAttendanceStudents] = useState<AttendanceStudent[]>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceSaving, setAttendanceSaving] = useState(false);
  const [attendanceExporting, setAttendanceExporting] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");

  const [newAnnouncement, setNewAnnouncement] = useState({ title: "", body: "" });
  const [newMaterial, setNewMaterial] = useState({ title: "", body: "", file_url: "" });
  const [newAssignment, setNewAssignment] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });
  const [newQuiz, setNewQuiz] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado", duration_minutes: "" });
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionDraft[]>(() => {
    const qid = "q_" + Date.now();
    return [{ id: qid, qtype: "true_false", prompt: "", points: "", correct_text: "", correct_bool: true, options: [] }];
  });
  const [creatingQuiz, setCreatingQuiz] = useState(false);
  const [quizCreateOpen, setQuizCreateOpen] = useState(false);
  const [quizResultsId, setQuizResultsId] = useState<number | null>(null);
  const [quizResults, setQuizResults] = useState<QuizSubmissionRow[]>([]);
  const [quizResultsLoading, setQuizResultsLoading] = useState(false);

  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [materialUploading, setMaterialUploading] = useState(false);
  const [materialUploadMsg, setMaterialUploadMsg] = useState("");

  const [assignmentResourceLink, setAssignmentResourceLink] = useState("");
  const [assignmentResourceUrl, setAssignmentResourceUrl] = useState("");
  const [assignmentResourceFile, setAssignmentResourceFile] = useState<File | null>(null);
  const [assignmentUploading, setAssignmentUploading] = useState(false);
  const [assignmentUploadMsg, setAssignmentUploadMsg] = useState("");

  const lastUploadAtRef = useRef(0);

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [courseStudents, setCourseStudents] = useState<CourseStudentRow[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState("");

  const [gradeDrafts, setGradeDrafts] = useState<Record<number, GradeDraft>>({});

  const [previewOpen, setPreviewOpen] = useState(false);
  const [preview, setPreview] = useState<{ title: string; fileUrl?: string | null; content?: string | null; submittedAt?: string | null } | null>(null);

  const selectedAssignment = useMemo(() => {
    if (!selectedAssignmentId) return null;
    return assignments.find((a) => a.id === selectedAssignmentId) || null;
  }, [assignments, selectedAssignmentId]);

  const selectedAssignmentMaxPoints = useMemo(() => {
    const raw = Number(selectedAssignment?.points);
    if (Number.isFinite(raw) && raw > 0) return raw;
    return 100;
  }, [selectedAssignment?.points]);

  const roster = useMemo(() => {
    const map = new Map<number, SubmissionRow>();
    for (const s of submissions) map.set(Number(s.student_id), s);
    return courseStudents
      .filter((st) => String(st.enrollment_status || "").toLowerCase() !== "cancelado")
      .map((st) => ({ st, submission: map.get(Number(st.student_id)) || null }));
  }, [courseStudents, submissions]);

  const deliveredCount = useMemo(() => roster.filter((r) => !!r.submission).length, [roster]);

  const attendanceStats = useMemo(() => {
    let presente = 0;
    let ausente = 0;
    let sinMarcar = 0;
    for (const st of attendanceStudents) {
      if (st.status === "presente") presente += 1;
      else if (st.status === "ausente") ausente += 1;
      else sinMarcar += 1;
    }
    return { presente, ausente, sinMarcar, total: attendanceStudents.length };
  }, [attendanceStudents]);


  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [newTopic, setNewTopic] = useState({ title: "", body: "" });
  const [newPost, setNewPost] = useState({ body: "" });
  const [creatingAnnouncement, setCreatingAnnouncement] = useState(false);
  const [creatingMaterial, setCreatingMaterial] = useState(false);
  const [creatingAssignment, setCreatingAssignment] = useState(false);
  const [assignmentCreateOpen, setAssignmentCreateOpen] = useState(false);
  const [creatingTopic, setCreatingTopic] = useState(false);
  const [posting, setPosting] = useState(false);


  const loadAttendance = async (date?: string) => {
    if (!Number.isFinite(courseId)) return;
    const d = String(date || attendanceDate || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    setAttendanceLoading(true);
    setAttendanceError("");
    try {
      const res = await apiRequest(`/api/courses/${courseId}/attendance?date=${encodeURIComponent(d)}`);
      const body = (res as any).data || {};
      const rows = Array.isArray(body.students) ? (body.students as AttendanceStudent[]) : [];
      setAttendanceStudents(rows);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setAttendanceError(String(body?.message || "No se pudo cargar asistencia"));
      } else {
        setAttendanceError("No se pudo cargar asistencia");
      }
    } finally {
      setAttendanceLoading(false);
    }
  };

  const saveAttendance = async () => {
    if (attendanceSaving) return;
    const d = String(attendanceDate || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      toast({ title: "Fecha invalida", description: "Selecciona una fecha valida.", variant: "error" });
      return;
    }
    setAttendanceSaving(true);
    const started = Date.now();
    try {
      const records = attendanceStudents
        .filter((st) => !!st.status)
        .map((st) => ({ student_id: st.student_id, status: st.status }));
      await apiRequest(`/api/courses/${courseId}/attendance`, {
        method: "POST",
        body: { date: d, records },
      });
      toast({ title: "Asistencia guardada", description: "Se aplico correctamente.", variant: "success" });
      await loadAttendance(d);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo guardar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo guardar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      await ensureMinDelay(started, 350);
      setAttendanceSaving(false);
    }
  };
  const exportAttendanceCsv = async () => {
    if (attendanceExporting) return;
    const d = String(attendanceDate || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      toast({ title: "Fecha invalida", description: "Selecciona una fecha valida.", variant: "error" });
      return;
    }
    setAttendanceExporting(true);
    const started = Date.now();
    try {
            const dl = await apiDownload(`/api/courses/${courseId}/attendance/export?date=${encodeURIComponent(d)}`);
      const blob = dl.blob;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = String(dl.filename || `asistencia_curso_${courseId}_${d}.csv`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: "Exportado", description: "Se descargo el archivo CSV.", variant: "success" });
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo exportar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo exportar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      await ensureMinDelay(started, 350);
      setAttendanceExporting(false);
    }
  };


  const loadCourseStudents = async () => {
    setStudentsLoading(true);
    setStudentsError("");
    try {
      const res = await apiRequest(`/api/courses/${courseId}/students`);
      const rows = Array.isArray(res.data) ? (res.data as CourseStudentRow[]) : [];
      setCourseStudents(rows);
    } catch (err) {
      if (err instanceof ApiError) {
        setStudentsError(((err.body as any)?.message as string) || "No se pudo cargar estudiantes");
      } else {
        setStudentsError("No se pudo cargar estudiantes");
      }
    } finally {
      setStudentsLoading(false);
    }
  };

  const fmt = (iso?: string | null) => {
    if (!iso) return "";
    const d = new Date(String(iso));
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString();
  };

  const refresh = async () => {
    if (!Number.isFinite(courseId)) {
      setError("Curso invalido");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [rinfo, a, m, asg, qz, d] = await Promise.all([
        apiRequest(`/api/courses/${courseId}/room`),
        apiRequest(`/api/courses/${courseId}/announcements`),
        apiRequest(`/api/courses/${courseId}/materials`),
        apiRequest(`/api/courses/${courseId}/assignments`),
        apiRequest(`/api/courses/${courseId}/quizzes`),
        apiRequest(`/api/courses/${courseId}/discussions`),
      ]);
      setRoomInfo((rinfo as any).data || null);
      setAnnouncements(Array.isArray(a.data) ? (a.data as Announcement[]) : []);
      setMaterials(Array.isArray(m.data) ? (m.data as Material[]) : []);
      setAssignments(Array.isArray(asg.data) ? (asg.data as Assignment[]) : []);
      setQuizzes(Array.isArray((qz as any).data) ? (((qz as any).data) as Quiz[]) : []);
      setTopics(Array.isArray(d.data) ? (d.data as Topic[]) : []);

      if (selectedAssignmentId) {
        const s = await apiRequest(`/api/assignments/${selectedAssignmentId}/submissions`);
        setSubmissions(Array.isArray(s.data) ? (s.data as SubmissionRow[]) : []);
      }

      if (selectedTopicId) {
        const p = await apiRequest(`/api/discussions/${selectedTopicId}/posts`);
        setPosts(Array.isArray(p.data) ? (p.data as Post[]) : []);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setError(body?.message || "No se pudo cargar el curso");
      } else {
        setError("No se pudo cargar el curso");
      }
    } finally {
      setLoading(false);
    }
  };

    useEffect(() => {
    // Solo maestros: si no eres maestro, te mandamos al aula del alumno.
    (async () => {
      try {
        const res = await profileRequest();
        setProfile((res.data as any)?.user ?? null);
        const role = (((res.data as any)?.user?.role as string | undefined) ?? null);
        if (role && role !== "maestro" && role !== "teacher") {
          navigate(`/course/${courseId}`, { replace: true });
        }
    } catch {
      // Ignorar
    }
    })();
  }, [courseId, navigate]);
  useEffect(() => {
    if (tab !== "asistencia") return;
    loadAttendance(attendanceDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, courseId, attendanceDate]);


  useEffect(() => {
    if (tab !== "calificar") return;
    loadCourseStudents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, courseId]);

  useEffect(() => {
    if (tab !== "calificar") return;
    if (!selectedAssignmentId && assignments.length > 0) {
      setSelectedAssignmentId(assignments[0].id);
    }
  }, [tab, assignments, selectedAssignmentId]);

useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, selectedAssignmentId, selectedTopicId]);

  const createAnnouncement = async () => {
    if (creatingAnnouncement) return;
    setCreatingAnnouncement(true);
    const started = Date.now();
    try {
      await apiRequest(`/api/courses/${courseId}/announcements`, { method: "POST", body: newAnnouncement });
      toast({ title: "Anuncio publicado", description: "Se publico correctamente.", variant: "success" });
      setNewAnnouncement({ title: "", body: "" });
      await refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo publicar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo publicar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      const elapsed = Date.now() - started;
      if (elapsed < 500) await new Promise((r) => setTimeout(r, 500 - elapsed));
      setCreatingAnnouncement(false);
    }
  };

  const ensureMinDelay = async (startedAt: number, minMs: number) => {
    const elapsed = Date.now() - startedAt;
    if (elapsed < minMs) {
      await new Promise((r) => setTimeout(r, minMs - elapsed));
    }
  };

  const uploadMaterialAttachment = async () => {
    if (!materialFile) return;
    if (materialUploading) return;

    const now = Date.now();
    if (now - lastUploadAtRef.current < 1200) {
      setMaterialUploadMsg("Espera un momento antes de subir otro archivo.");
      return;
    }

    lastUploadAtRef.current = now;
    setMaterialUploading(true);
    setMaterialUploadMsg("");

    const started = Date.now();
    try {
      if (materialFile.size > 20 * 1024 * 1024) {
        setMaterialUploadMsg("Archivo demasiado grande (max 20MB).");
        return;
      }

      const fd = new FormData();
      fd.append("course_id", String(courseId));
      fd.append("file", materialFile);

      const res = await apiRequest("/api/uploads/materials", { method: "POST", body: fd });
      const url = (res.data as any)?.url;
      if (typeof url === "string" && url.length > 0) {
        setNewMaterial((prev) => ({ ...prev, file_url: url }));
        setMaterialUploadMsg("Archivo subido y enlazado. Ya puedes guardar el material.");
        toast({ title: "Archivo subido", description: "El archivo se adjunto al material.", variant: "success" });
      } else {
        setMaterialUploadMsg("Archivo subido.");
        toast({ title: "Archivo subido", description: "Subida completada.", variant: "success" });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setMaterialUploadMsg(((err.body as any)?.message as string) || "No se pudo subir el archivo");
      } else {
        setMaterialUploadMsg("No se pudo subir el archivo");
      }
    } finally {
      await ensureMinDelay(started, 700);
      setMaterialUploading(false);
    }
  };

  const uploadAssignmentAttachment = async () => {
    if (!assignmentResourceFile) return;
    if (assignmentUploading) return;

    const now = Date.now();
    if (now - lastUploadAtRef.current < 1200) {
      setAssignmentUploadMsg("Espera un momento antes de subir otro archivo.");
      return;
    }

    lastUploadAtRef.current = now;
    setAssignmentUploading(true);
    setAssignmentUploadMsg("");

    const started = Date.now();
    try {
      if (assignmentResourceFile.size > 20 * 1024 * 1024) {
        setAssignmentUploadMsg("Archivo demasiado grande (max 20MB).");
        return;
      }

      const fd = new FormData();
      fd.append("course_id", String(courseId));
      fd.append("file", assignmentResourceFile);

      const res = await apiRequest("/api/uploads/materials", { method: "POST", body: fd });
      const url = (res.data as any)?.url;
      if (typeof url === "string" && url.length > 0) {
        setAssignmentResourceUrl(url);
        setAssignmentUploadMsg("Archivo subido. Se adjuntara como recurso en la descripcion.");
        toast({ title: "Archivo subido", description: "Se adjunto como recurso de la tarea.", variant: "success" });
      } else {
        setAssignmentUploadMsg("Archivo subido.");
        toast({ title: "Archivo subido", description: "Subida completada.", variant: "success" });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setAssignmentUploadMsg(((err.body as any)?.message as string) || "No se pudo subir el archivo");
      } else {
        setAssignmentUploadMsg("No se pudo subir el archivo");
      }
    } finally {
      await ensureMinDelay(started, 700);
      setAssignmentUploading(false);
    }
  };

  const createMaterial = async () => {
    if (creatingMaterial) return;
    setCreatingMaterial(true);
    const started = Date.now();
    try {
      await apiRequest(`/api/courses/${courseId}/materials`, { method: "POST", body: newMaterial });
      toast({ title: "Material creado", description: "Se guardo correctamente.", variant: "success" });
      setNewMaterial({ title: "", body: "", file_url: "" });
      setMaterialFile(null);
      setMaterialUploadMsg("");
      await refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo guardar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo guardar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      await ensureMinDelay(started, 500);
      setCreatingMaterial(false);
    }
  };

  const createAssignment = async () => {
    if (creatingAssignment) return;
    setCreatingAssignment(true);
    const started = Date.now();
    try {
      await apiRequest(`/api/courses/${courseId}/assignments`, {
        method: "POST",
        body: {
          title: newAssignment.title,
          description: (() => {
            const base = String(newAssignment.description || "").trimEnd();
            const rawUrls = [assignmentResourceUrl, assignmentResourceLink]
              .map((x) => String(x || "").trim())
              .filter(Boolean);
            const urls = rawUrls
              .filter((u, idx) => rawUrls.indexOf(u) === idx)
              .filter((u) => !base.includes(u));
            if (!urls.length) return base;
            const parts: string[] = [];
            if (base) parts.push(base);
            if (base) parts.push("");
            parts.push("Recursos:");
            for (const u of urls) parts.push(`- ${u}`);
            return parts.join("\n");
          })(),
          due_at: normalizeDueAt(newAssignment.due_at),
          attempts_limit: newAssignment.attempts_limit,
          points: newAssignment.points ? Number(newAssignment.points) : null,
        },
      });
      toast({ title: "Tarea creada", description: "Se publico correctamente.", variant: "success" });
      setAssignmentCreateOpen(false);
      setNewAssignment({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });
      setAssignmentResourceLink("");
      setAssignmentResourceUrl("");
      setAssignmentResourceFile(null);
      setAssignmentUploadMsg("");
      await refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo crear", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo crear", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      await ensureMinDelay(started, 500);
      setCreatingAssignment(false);
    }
  };

  const addQuizQuestion = () => {
    const id = "q_" + Math.random().toString(16).slice(2);
    setQuizQuestions((prev) => [...prev, { id, qtype: "short_answer", prompt: "", points: "", correct_text: "", correct_bool: true, options: [] }]);
  };

  const removeQuizQuestion = (id: string) => {
    setQuizQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const patchQuizQuestion = (id: string, patch: Partial<QuizQuestionDraft>) => {
    setQuizQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };
  const createQuiz = async () => {
    if (creatingQuiz) return;
    setCreatingQuiz(true);
    const started = Date.now();
    try {
      const questions = quizQuestions
        .filter((q) => String(q.prompt || "").trim().length > 0)
        .map((q) => {
          const base: any = { qtype: q.qtype, prompt: q.prompt, points: q.points ? Number(q.points) : null };
          if (q.qtype === "short_answer") base.correct_text = q.correct_text;
          if (q.qtype === "true_false") base.correct_bool = q.correct_bool;
          if (q.qtype === "multiple_choice") {
            base.options = (q.options || [])
              .filter((o) => String(o.text).trim().length > 0)
              .map((o) => ({ text: o.text, is_correct: o.is_correct }));
          }
          return base;
        });

      if (!newQuiz.title || questions.length < 1) {
        toast({ title: "Completa el quiz", description: "Agrega un título y al menos una pregunta.", variant: "info" });
        return;
      }

      await apiRequest("/api/courses/" + courseId + "/quizzes", {
        method: "POST",
        body: {
          title: newQuiz.title,
          description: newQuiz.description,
          due_at: normalizeDueAt(newQuiz.due_at),
          points: newQuiz.points ? Number(newQuiz.points) : null,
          attempts_limit: newQuiz.attempts_limit,
          questions,
        },
      });

      toast({ title: "Quiz creado", description: "Se publicó correctamente.", variant: "success" });
      setQuizCreateOpen(false);
      setNewQuiz({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado", duration_minutes: "" });
      setQuizQuestions(() => {
        const qid = "q_" + Date.now();
        return [{ id: qid, qtype: "true_false", prompt: "", points: "", correct_text: "", correct_bool: true, options: [] }];
      });
      await refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo crear", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo crear", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      await ensureMinDelay(started, 500);
      setCreatingQuiz(false);
    }
  };

  const loadQuizResults = async (quizId: number) => {
    setQuizResultsId(quizId);
    setQuizResultsLoading(true);
    try {
      const res = await apiRequest("/api/quizzes/" + quizId + "/submissions");
      const data = (res as any).data as any;
      setQuizResults(Array.isArray(data?.students) ? (data.students as QuizSubmissionRow[]) : []);
    } catch {
      setQuizResults([]);
    } finally {
      setQuizResultsLoading(false);
    }
  };


  const grade = async (submissionId: number, score: string, feedback: string) => {
    await apiRequest(`/api/submissions/${submissionId}/grade`, {
      method: "PUT",
      body: { score: Number(score), feedback },
    });
    await refresh();
  };

  const createTopic = async () => {
    if (creatingTopic) return;
    setCreatingTopic(true);
    const started = Date.now();
    try {
      await apiRequest(`/api/courses/${courseId}/discussions`, { method: "POST", body: newTopic });
      toast({ title: "Tema creado", description: "Se publico correctamente.", variant: "success" });
      setNewTopic({ title: "", body: "" });
      await refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo crear", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo crear", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      await ensureMinDelay(started, 500);
      setCreatingTopic(false);
    }
  };

  const createPost = async () => {
    if (!selectedTopicId) return;
    if (posting) return;
    setPosting(true);
    const started = Date.now();
    try {
      await apiRequest(`/api/discussions/${selectedTopicId}/posts`, { method: "POST", body: newPost });
      toast({ title: "Respuesta publicada", description: "Se envio correctamente.", variant: "success" });
      setNewPost({ body: "" });
      await refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo enviar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
      } else {
        toast({ title: "No se pudo enviar", description: "Intenta de nuevo", variant: "error" });
      }
    } finally {
      await ensureMinDelay(started, 350);
      setPosting(false);
    }
  };

    return (
    <CourseLayout
      title={`Curso #${courseId}`}
      subtitle="Panel del maestro: crea contenido, tareas y califica entregas."
      items={[
        { id: "dashboard", label: "Dashboard", icon: IconRefresh },
        { id: "anuncios", label: "Anuncios", icon: IconAnnouncements },
        { id: "materiales", label: "Materiales", icon: IconMaterials },
        { id: "tareas", label: "Tareas", icon: IconAssignments },
        { id: "quizzes", label: "Quizzes", icon: IconQuiz },
        { id: "calificar", label: "Calificaciones", icon: IconGrades },
        { id: "asistencia", label: "Asistencia", icon: IconAttendance },
        { id: "foros", label: "Foros", icon: IconDiscussions },
        { id: "sala", label: "Sala", icon: IconRoom },
        { id: "configuracion", label: "Configuración", icon: IconSettings },
      ]}
      activeId={tab}
      onSelect={(id) => setTabSynced(id as TabKey)}
      user={{ name: `${profile?.first_name || ""} ${profile?.last_name || ""}`.trim() || "Maestro", email: profile?.email || "" }}
      onLogout={async () => {
        await logoutRequest();
        navigate("/");
      }}
      headerRight={
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
            onClick={() => navigate("/teacher")}
          >
            {IconBack({ className: "w-4 h-4" })}
            Volver
          </button>
          <button
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
            onClick={refresh}
          >
            {IconRefresh({ className: "w-4 h-4" })}
            Actualizar
          </button>
        </div>
      }
    >

      {loading && <div className="bg-white border rounded-2xl p-6">Cargando...</div>}
        {!loading && error && <div className="bg-white border border-red-200 rounded-2xl p-6 text-red-700">{error}</div>}


        {!loading && !error && tab === "dashboard" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Resumen</div>
              <div className="mt-1 text-xl font-extrabold text-gray-900">Panel del maestro</div>
              <div className="mt-2 text-sm text-gray-600">Crea anuncios, agrega materiales, publica tareas y califica entregas.</div>

              <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                  <div className="text-xs text-gray-500">Anuncios</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900">{announcements.length}</div>
                </div>
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                  <div className="text-xs text-gray-500">Materiales</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900">{materials.length}</div>
                </div>
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                  <div className="text-xs text-gray-500">Tareas</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900">{assignments.length}</div>
                </div>
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                  <div className="text-xs text-gray-500">Temas</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900">{topics.length}</div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                <div className="text-sm font-extrabold text-gray-900">Acciones rapidas</div>
                <div className="mt-4 grid grid-cols-1 gap-2">
                  <button className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700" onClick={() => setTabSynced("anuncios")}>Crear anuncio</button>
                  <button className="px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50" onClick={() => setTabSynced("tareas")}>Crear tarea</button>
                  <button className="px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50" onClick={() => setTabSynced("calificar")}>Calificar entregas</button>
                </div>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 text-white shadow-md p-6">
                <div className="text-xs font-semibold uppercase tracking-wide text-white/80">Tip</div>
                <div className="mt-2 text-xl font-extrabold">Publica un anuncio semanal</div>
                <div className="mt-2 text-sm text-white/90">Mantiene a los alumnos al dia y reduce dudas repetidas.</div>
              </div>
            </div>
          </div>
        )}
        {!loading && !error && tab === "anuncios" && (
          <div className="w-full">
            <div className="max-w-7xl 2xl:max-w-[1400px] mx-auto">
              <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Anuncios</div>
                    <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">Crear anuncio</h2>
                    <div className="mt-1 text-sm text-gray-600">Comparte actualizaciones importantes con tus estudiantes.</div>
                  </div>

                  <div className="sm:pt-1 sm:shrink-0 flex justify-end">
                    <button
                      disabled={creatingAnnouncement}
                      className={classNames(
                        "inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 transition-all",
                        creatingAnnouncement
                          ? "bg-gray-200 text-gray-500 ring-gray-200"
                          : "bg-blue-600 text-white ring-blue-700/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0"
                      )}
                      onClick={createAnnouncement}
                    >
                      {creatingAnnouncement ? "Publicando..." : "Publicar"}
                    </button>
                  </div>
                </div>

                <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-extrabold text-gray-900">Título</label>
                    <input                      id="announcement-title"
                      className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Título del anuncio"
                      value={newAnnouncement.title}
                      onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-extrabold text-gray-900">Mensaje</label>
                    <textarea
                      className="mt-2 w-full min-h-[160px] rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Escribe el anuncio"
                      value={newAnnouncement.body}
                      onChange={(e) => setNewAnnouncement({ ...newAnnouncement, body: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-8 rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Listado</div>
                  <h3 className="mt-1 text-xl font-extrabold text-gray-900">Anuncios</h3>
                </div>

                <div className="mt-5 space-y-3">
                  {announcements.map((a) => (
                    <div key={a.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                      <div className="font-extrabold text-gray-900">{a.title}</div>
                      <div className="mt-2 text-sm text-gray-700 whitespace-pre-wrap">{a.body}</div>
                    </div>
                  ))}
                  {announcements.length === 0 && (
                    <EmptyState
                      icon={IconAnnouncements({ className: "w-5 h-5 text-blue-700" })}
                      title="Aún no hay anuncios"
                      description="Publica la primera actualización para mantener a tus estudiantes al día."
                      action={(
                        <button
                          type="button"
                          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 transition"
                          onClick={() => (document.getElementById("announcement-title") as HTMLInputElement | null)?.focus()}
                        >
                          Crear anuncio
                        </button>
                      )}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

{!loading && !error && tab === "materiales" && (
          <div className="w-full">
            <div className="max-w-7xl 2xl:max-w-[1400px] mx-auto">
              <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Materiales</div>
                    <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">Agregar material</h2>
                    <div className="mt-1 text-sm text-gray-600">Publica un recurso para tu clase: link o archivo.</div>
                  </div>

                  <div className="sm:pt-1 sm:shrink-0 flex justify-end">
                    <button
                      disabled={creatingMaterial}
                      className={classNames(
                        "inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 transition-all",
                        creatingMaterial
                          ? "bg-gray-200 text-gray-500 ring-gray-200"
                          : "bg-blue-600 text-white ring-blue-700/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0"
                      )}
                      onClick={createMaterial}
                    >
                      {creatingMaterial ? "Guardando..." : "Guardar"}
                    </button>
                  </div>
                </div>

                <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-extrabold text-gray-900">Título</label>
                    <input
                      className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      id="material-title"
                      placeholder="Título del material"
                      value={newMaterial.title}
                      onChange={(e) => setNewMaterial({ ...newMaterial, title: e.target.value })}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-extrabold text-gray-900">Descripción</label>
                    <textarea
                      className="mt-2 w-full min-h-[140px] rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Describe el material"
                      value={newMaterial.body}
                      onChange={(e) => setNewMaterial({ ...newMaterial, body: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-extrabold text-gray-900">Link/URL (opcional)</label>
                    <input
                      className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="https://..."
                      value={newMaterial.file_url}
                      onChange={(e) => setNewMaterial({ ...newMaterial, file_url: e.target.value })}
                    />
                    <div className="mt-2 text-xs text-gray-600">Si adjuntas archivo, el link es opcional.</div>
                  </div>

                  <div className="rounded-2xl border border-gray-200 bg-white p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-extrabold text-gray-900">Archivo (opcional)</div>
                        <div className="mt-1 text-xs text-gray-600">Max 20MB. El boton se bloquea mientras carga.</div>
                      </div>
                      <label className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 cursor-pointer transition">
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files && e.target.files[0];
                            if (!f) return;
                            setMaterialFile(f);
                            setMaterialUploadMsg("");
                          }}
                        />
                        {materialFile ? "Cambiar" : "Seleccionar"}
                      </label>
                    </div>

                    {materialFile && (
                      <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-gray-900 truncate">{materialFile.name}</div>
                          <div className="mt-1 text-xs text-gray-600">{(materialFile.size / (1024 * 1024)).toFixed(2)} MB</div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={materialUploading}
                            className={classNames(
                              "px-4 py-2.5 rounded-xl font-extrabold transition",
                              materialUploading
                                ? "bg-gray-200 text-gray-500"
                                : "bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50"
                            )}
                            onClick={() => {
                              setMaterialFile(null);
                              setMaterialUploadMsg("");
                            }}
                          >
                            Quitar
                          </button>
                          <button
                            type="button"
                            disabled={materialUploading}
                            className={classNames(
                              "px-4 py-2.5 rounded-xl font-extrabold transition",
                              materialUploading
                                ? "bg-gray-200 text-gray-500"
                                : "bg-gray-900 text-white hover:bg-gray-950"
                            )}
                            onClick={uploadMaterialAttachment}
                          >
                            {materialUploading ? "Subiendo..." : "Subir"}
                          </button>
                        </div>
                      </div>
                    )}

                    {materialUploadMsg && (
                      <div
                        className={classNames(
                          "mt-4 text-sm font-semibold",
                          materialUploadMsg.toLowerCase().includes("subido") ? "text-green-700" : "text-gray-700"
                        )}
                      >
                        {materialUploadMsg}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-8 rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Listado</div>
                  <h3 className="mt-1 text-xl font-extrabold text-gray-900">Materiales</h3>
                </div>

                <div className="mt-5 space-y-3">
                  {materials.map((m) => (
                    <div key={m.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                      <div className="font-extrabold text-gray-900">{m.title}</div>
                      {m.body && <div className="mt-2 text-sm text-gray-700 whitespace-pre-wrap">{m.body}</div>}
                      {m.file_url && (
                        <a className="mt-3 inline-flex text-blue-700 underline text-sm font-semibold" href={m.file_url} target="_blank" rel="noreferrer">
                          Abrir archivo
                        </a>
                      )}
                    </div>
                  ))}
                  {materials.length === 0 && (
                    <EmptyState
                      icon={IconMaterials({ className: "w-5 h-5 text-blue-700" })}
                      title="Aún no has publicado materiales"
                      description="Comparte un archivo o un enlace para que tus estudiantes tengan el recurso a la mano."
                      action={(
                        <button
                          type="button"
                          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 transition"
                          onClick={() => (document.getElementById("material-title") as HTMLInputElement | null)?.focus()}
                        >
                          Publicar material
                        </button>
                      )}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

 {!loading && !error && tab === "tareas" && (
   <div className="w-full">
     <div className="max-w-7xl 2xl:max-w-[1400px] mx-auto">
       <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">
         <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
           <div>
             <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Tareas</div>
             <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">{assignmentCreateOpen ? "Crear tarea" : "Tareas"}</h2>
             <div className="mt-1 text-sm text-gray-600">
               {assignmentCreateOpen
                 ? "Publica una tarea, adjunta recursos y define intentos y puntos."
                 : "Crea y gestiona tareas del curso."}
             </div>
           </div>

           <div className="sm:pt-1 sm:shrink-0 flex justify-end gap-2">
             {assignmentCreateOpen ? (
               <>
                 <button
                   type="button"
                   disabled={creatingAssignment}
                   className={classNames(
                     "inline-flex items-center justify-center rounded-xl px-4 py-2.5 font-extrabold ring-1 transition-all",
                     creatingAssignment
                       ? "bg-gray-200 text-gray-500 ring-gray-200"
                       : "bg-white text-gray-800 ring-gray-200 hover:bg-gray-50"
                   )}
                   onClick={() => setAssignmentCreateOpen(false)}
                 >
                   Cancelar
                 </button>
                 <button
                   disabled={creatingAssignment}
                   className={classNames(
                     "inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 transition-all",
                     creatingAssignment
                       ? "bg-gray-200 text-gray-500 ring-gray-200"
                       : "bg-blue-600 text-white ring-blue-700/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0"
                   )}
                   onClick={createAssignment}
                 >
                   {creatingAssignment ? "Creando..." : "Crear tarea"}
                 </button>
               </>
             ) : (
               <button
                 type="button"
                 className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 ring-blue-700/20 bg-blue-600 text-white hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 transition-all"
                 onClick={() => setAssignmentCreateOpen(true)}
               >
                 Nueva tarea
               </button>
             )}
           </div>
         </div>

         {assignmentCreateOpen && (
           <div className="mt-7 space-y-6">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
               <div className="md:col-span-2">
                 <label className="block text-sm font-extrabold text-gray-900">Título</label>
                 <input
                   className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                   placeholder="Titulo de la tarea"
                   value={newAssignment.title}
                   onChange={(e) => setNewAssignment({ ...newAssignment, title: e.target.value })}
                 />
               </div>

               <div className="md:col-span-2">
                 <label className="block text-sm font-extrabold text-gray-900">Descripción</label>
                 <textarea
                   className="mt-2 w-full min-h-[140px] rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                   placeholder="Describe la tarea y lo que el estudiante debe entregar"
                   value={newAssignment.description}
                   onChange={(e) => setNewAssignment({ ...newAssignment, description: e.target.value })}
                 />
               </div>

               <div>
                 <label className="block text-sm font-extrabold text-gray-900">Fecha y hora de entrega</label>
                 <input
                   type="datetime-local"
                   className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                   value={newAssignment.due_at}
                   onChange={(e) => setNewAssignment({ ...newAssignment, due_at: e.target.value })}
                 />
                 <div className="mt-2 text-xs text-gray-600">Opcional. Puedes dejarlo vacio si no hay fecha limite.</div>
               </div>

               <div>
                 <label className="block text-sm font-extrabold text-gray-900">Intentos</label>
                 <select
                   className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                   value={newAssignment.attempts_limit}
                   onChange={(e) => setNewAssignment({ ...newAssignment, attempts_limit: e.target.value })}
                 >
                   <option value="1">1</option>
                   <option value="2">2</option>
                   <option value="3">3</option>
                   <option value="ilimitado">Ilimitado</option>
                 </select>
               </div>

               <div className="md:col-span-2">
                 <label className="block text-sm font-extrabold text-gray-900">Puntos</label>
                 <input
                   className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                   placeholder="0 - 100"
                   value={newAssignment.points}
                   onChange={(e) => setNewAssignment({ ...newAssignment, points: e.target.value })}
                 />
               </div>
             </div>

             <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
               <div className="text-sm font-extrabold text-gray-900">Recursos (opcional)</div>
               <div className="mt-1 text-xs text-gray-600">Adjunta un archivo o pega un link. Se agrega al final de la descripcion.</div>

               <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                 <div>
                   <label className="block text-sm font-extrabold text-gray-900">Link/URL</label>
                   <input
                     className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                     placeholder="https://..."
                     value={assignmentResourceLink}
                     onChange={(e) => setAssignmentResourceLink(e.target.value)}
                   />
                 </div>

                 <div>
                   <div className="flex items-start justify-between gap-3">
                     <div>
                       <div className="text-sm font-extrabold text-gray-900">Archivo</div>
                       <div className="mt-1 text-xs text-gray-600">Max 20MB. El boton se bloquea mientras carga.</div>
                     </div>
                     <label className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 cursor-pointer transition">
                       <input
                         type="file"
                         className="hidden"
                         onChange={(e) => {
                           const f = e.target.files && e.target.files[0];
                           if (!f) return;
                           setAssignmentResourceFile(f);
                           setAssignmentUploadMsg("");
                         }}
                       />
                       {assignmentResourceFile ? "Cambiar" : "Seleccionar"}
                     </label>
                   </div>

                   {assignmentResourceFile && (
                     <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                       <div className="flex items-center justify-between gap-3">
                         <div className="min-w-0">
                           <div className="text-sm font-extrabold text-gray-900 truncate">{assignmentResourceFile.name}</div>
                           <div className="mt-1 text-xs text-gray-600">{(assignmentResourceFile.size / (1024 * 1024)).toFixed(2)} MB</div>
                         </div>
                         <div className="flex items-center gap-2">
                           <button
                             type="button"
                             disabled={assignmentUploading}
                             className={classNames(
                               "px-4 py-2.5 rounded-xl font-extrabold transition",
                               assignmentUploading ? "bg-gray-200 text-gray-500" : "bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50"
                             )}
                             onClick={() => {
                               setAssignmentResourceFile(null);
                               setAssignmentResourceUrl("");
                               setAssignmentUploadMsg("");
                             }}
                           >
                             Quitar
                           </button>
                           <button
                             type="button"
                             disabled={assignmentUploading}
                             className={classNames(
                               "px-4 py-2.5 rounded-xl font-extrabold transition",
                               assignmentUploading ? "bg-gray-200 text-gray-500" : "bg-gray-900 text-white hover:bg-gray-950"
                             )}
                             onClick={uploadAssignmentAttachment}
                           >
                             {assignmentUploading ? "Subiendo..." : "Subir"}
                           </button>
                         </div>
                       </div>
                       <div>
                         <label className="block text-sm font-extrabold text-gray-900">Tiempo límite (minutos)</label>
                         <input
                           type="number"
                           min={1}
                           max={720}
                           className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                           placeholder="Ej: 15 (opcional)"
                           value={(newQuiz as any).duration_minutes || ""}
                           onChange={(e) => setNewQuiz({ ...newQuiz, duration_minutes: e.target.value })}
                         />
                         <div className="mt-2 text-xs text-gray-500">Si no defines tiempo, el quiz no se bloquea por reloj.</div>
                       </div>
                     </div>
                   )}

                   {assignmentUploadMsg && (
                     <div className={classNames(
                       "mt-4 text-sm font-semibold",
                       assignmentUploadMsg.toLowerCase().includes("subido") ? "text-green-700" : "text-gray-700"
                     )}>
                       {assignmentUploadMsg}
                     </div>
                   )}

                   {assignmentResourceUrl && (
                     <div className="mt-3 text-xs text-gray-600 break-all">URL: <span className="font-semibold text-gray-900">{assignmentResourceUrl}</span></div>
                   )}
                 </div>
               </div>
             </div>
           </div>
         )}
       </div>

       <div className="mt-8 rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">
         <div>
           <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Listado</div>
           <h3 className="mt-1 text-xl font-extrabold text-gray-900">Tareas</h3>
         </div>

         <div className="mt-5 space-y-3">
           {assignments.map((t) => (
             <div key={t.id} className="rounded-2xl border border-gray-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
               <div className="min-w-0">
                 <div className="font-extrabold text-gray-900 truncate">{t.title}</div>
                 <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                   <div>Puntos: <span className="font-semibold text-gray-800">{t.points ?? "-"}</span></div>
                   <div>Intentos: <span className="font-semibold text-gray-800">{t.attempts_limit == null ? "Ilimitado" : t.attempts_limit}</span></div>
                 </div>
               </div>
               <button
                 className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-gray-900 text-white font-extrabold hover:bg-gray-950 transition"
                 onClick={() => { setSelectedAssignmentId(t.id); setTabSynced("calificar"); }}
               >
                 Ver entregas
               </button>
             </div>
           ))}
           {assignments.length === 0 && (
             <EmptyState
               icon={IconAssignments({ className: "w-5 h-5 text-blue-700" })}
               title="Aún no has creado tareas"
               description="Crea tu primera tarea para empezar a evaluar y recibir entregas."
               action={(
                 <button
                   type="button"
                   className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 transition"
                   onClick={() => setAssignmentCreateOpen(true)}
                 >
                   Crear tarea
                 </button>
               )}
             />
           )}
         </div>
       </div>
     </div>
   </div>
 )}


         {!loading && !error && tab === "quizzes" && (
           <div className="w-full">
             <div className="max-w-7xl 2xl:max-w-[1400px] mx-auto">
               <div className="mt-8 rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">
                 <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                   <div>
                     <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Quizzes</div>
                     <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">{quizCreateOpen ? "Crear quiz" : "Quizzes"}</h2>
                     <div className="mt-1 text-sm text-gray-600">
                       {quizCreateOpen
                         ? "Configura preguntas y marca la respuesta correcta. La calificación es automática."
                         : "Crea quizzes y revisa resultados."}
                     </div>
                   </div>

                   <div className="sm:pt-1 sm:shrink-0 flex justify-end gap-2">
                     {quizCreateOpen ? (
                       <>
                         <button
                           type="button"
                           disabled={creatingQuiz}
                           className={classNames(
                             "inline-flex items-center justify-center rounded-xl px-4 py-2.5 font-extrabold ring-1 transition-all",
                             creatingQuiz
                               ? "bg-gray-200 text-gray-500 ring-gray-200"
                               : "bg-white text-gray-800 ring-gray-200 hover:bg-gray-50"
                           )}
                           onClick={() => setQuizCreateOpen(false)}
                         >
                           Cancelar
                         </button>
                         <button
                           disabled={creatingQuiz}
                           className={classNames(
                             "inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 transition-all",
                             creatingQuiz
                               ? "bg-gray-200 text-gray-500 ring-gray-200"
                               : "bg-blue-600 text-white ring-blue-700/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0"
                           )}
                           onClick={createQuiz}
                         >
                           {creatingQuiz ? "Creando..." : "Crear quiz"}
                         </button>
                       </>
                     ) : (
                       <button
                         type="button"
                         className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 font-extrabold shadow-sm ring-1 ring-blue-700/20 bg-blue-600 text-white hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 transition-all"
                         onClick={() => setQuizCreateOpen(true)}
                       >
                         Nuevo quiz
                       </button>
                     )}
                   </div>
                 </div>

                 {quizCreateOpen && (
                   <div className="mt-7 space-y-6">
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                       <div className="md:col-span-2">
                         <label className="block text-sm font-extrabold text-gray-900">Título</label>
                         <input
                           className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                           placeholder="Título del quiz"
                           value={newQuiz.title}
                           onChange={(e) => setNewQuiz({ ...newQuiz, title: e.target.value })}
                         />
                       </div>

                       <div className="md:col-span-2">
                         <label className="block text-sm font-extrabold text-gray-900">Descripción</label>
                         <textarea
                           className="mt-2 w-full min-h-[100px] rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                           placeholder="Instrucciones o contexto (opcional)"
                           value={newQuiz.description}
                           onChange={(e) => setNewQuiz({ ...newQuiz, description: e.target.value })}
                         />
                       </div>

                       <div>
                         <label className="block text-sm font-extrabold text-gray-900">Entrega</label>
                         <input
                           type="datetime-local"
                           className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                           value={newQuiz.due_at}
                           onChange={(e) => setNewQuiz({ ...newQuiz, due_at: e.target.value })}
                         />
                       </div>

                       <div>
                         <label className="block text-sm font-extrabold text-gray-900">Intentos</label>
                         <select
                           className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                           value={newQuiz.attempts_limit}
                           onChange={(e) => setNewQuiz({ ...newQuiz, attempts_limit: e.target.value })}
                         >
                           <option value="1">1</option>
                           <option value="2">2</option>
                           <option value="3">3</option>
                           <option value="ilimitado">Ilimitado</option>
                         </select>
                       </div>
                     </div>

                     <div className="space-y-4">
                       <div className="flex items-center justify-between">
                         <div>
                           <div className="text-sm font-extrabold text-gray-900">Preguntas</div>
                           <div className="mt-1 text-xs text-gray-600">Verdadero/Falso o Respuesta corta.</div>
                         </div>
                         <button
                           type="button"
                           className="px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                           onClick={addQuizQuestion}
                         >
                           Agregar pregunta
                         </button>
                       </div>

                       {quizQuestions.map((q, idx) => (
                         <div key={q.id} className="rounded-2xl border border-gray-200 bg-white p-5">
                           <div className="flex items-start justify-between gap-4">
                             <div>
                               <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Pregunta {idx + 1}</div>
                               <div className="mt-1 text-sm font-extrabold text-gray-900">Tipo</div>
                             </div>
                             <button
                               type="button"
                               className="px-3 py-2 rounded-xl bg-white text-red-700 font-extrabold ring-1 ring-red-200 hover:bg-red-50"
                               disabled={quizQuestions.length <= 1}
                               onClick={() => removeQuizQuestion(q.id)}
                             >
                               Quitar
                             </button>
                           </div>

                           <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                             <div>
                               <select
                                 className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                 value={q.qtype}
                                 onChange={(e) => patchQuizQuestion(q.id, { qtype: e.target.value as any })}
                               >
                                 <option value="true_false">Verdadero / Falso</option>
                                 <option value="short_answer">Respuesta corta</option>
                               </select>
                             </div>

                             <div>
                               <input
                                 className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                 placeholder="Puntos (opcional)"
                                 value={q.points}
                                 onChange={(e) => patchQuizQuestion(q.id, { points: e.target.value })}
                               />
                             </div>

                             <div className="md:col-span-2">
                               <textarea
                                 className="w-full min-h-[90px] rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                 placeholder="Escribe la pregunta..."
                                 value={q.prompt}
                                 onChange={(e) => patchQuizQuestion(q.id, { prompt: e.target.value })}
                               />
                             </div>
                           </div>

                           {q.qtype === "true_false" && (
                             <div className="mt-4">
                               <div className="text-sm font-extrabold text-gray-900">Respuesta correcta</div>
                               <div className="mt-2 flex gap-2">
                                 <button
                                   type="button"
                                   className={classNames(
                                     "px-4 py-2 rounded-xl font-extrabold ring-1 transition",
                                     q.correct_bool ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-gray-900 ring-gray-200 hover:bg-gray-50"
                                   )}
                                   onClick={() => patchQuizQuestion(q.id, { correct_bool: true })}
                                 >
                                   Verdadero
                                 </button>
                                 <button
                                   type="button"
                                   className={classNames(
                                     "px-4 py-2 rounded-xl font-extrabold ring-1 transition",
                                     !q.correct_bool ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-gray-900 ring-gray-200 hover:bg-gray-50"
                                   )}
                                   onClick={() => patchQuizQuestion(q.id, { correct_bool: false })}
                                 >
                                   Falso
                                 </button>
                               </div>
                             </div>
                           )}

                           {q.qtype === "short_answer" && (
                             <div className="mt-4">
                               <label className="block text-sm font-extrabold text-gray-900">Respuesta correcta</label>
                               <input
                                 className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                 placeholder="Escribe la respuesta esperada"
                                 value={q.correct_text}
                                 onChange={(e) => patchQuizQuestion(q.id, { correct_text: e.target.value })}
                               />
                             </div>
                           )}
                         </div>
                       ))}
                     </div>
                   </div>
                 )}
               </div>

               <div className="mt-8 rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">
                 <div>
                   <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Listado</div>
                   <h3 className="mt-1 text-xl font-extrabold text-gray-900">Quizzes</h3>
                 </div>

                 <div className="mt-5 space-y-3">
                   {quizzes.map((q) => (
                     <div key={q.id} className="rounded-2xl border border-gray-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                       <div className="min-w-0">
                         <div className="font-extrabold text-gray-900 truncate">{q.title}</div>
                         <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                           <div>Intentos: <span className="font-semibold text-gray-800">{q.attempts_limit == null ? "Ilimitado" : q.attempts_limit}</span></div>
                           <div>{q.due_at ? ("Entrega: " + fmt(q.due_at)) : "Sin fecha límite"}</div>
                         </div>
                       </div>
                       <button
                         className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-gray-900 text-white font-extrabold hover:bg-gray-950 transition"
                         onClick={() => loadQuizResults(q.id)}
                       >
                         Ver resultados
                       </button>
                     </div>
                   ))}
                   {quizzes.length === 0 && (
                   <EmptyState
                     icon={IconQuiz({ className: "w-5 h-5 text-blue-700" })}
                     title="Aún no has creado quizzes"
                     description="Configura preguntas y deja que la calificación se calcule automáticamente."
                     action={(
                       <button
                         type="button"
                         className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 transition"
                         onClick={() => setQuizCreateOpen(true)}
                       >
                         Nuevo quiz
                       </button>
                     )}
                   />
                 )}
                 </div>

                 {quizResultsId && (
                   <div className="mt-6 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                     <div className="flex items-center justify-between gap-3">
                       <div className="text-sm font-extrabold text-gray-900">Resultados</div>
                       <button
                         className="px-3 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                         onClick={() => loadQuizResults(quizResultsId)}
                       >
                         Actualizar
                       </button>
                     </div>

                     {quizResultsLoading ? (
                       <div className="mt-3 text-sm text-gray-600">Cargando...</div>
                     ) : (
                       <div className="mt-4 overflow-auto">
                         <table className="min-w-[860px] w-full text-sm">
                           <thead>
                             <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                               <th className="py-2 pr-4">Estudiante</th>
                               <th className="py-2 pr-4">Estado</th>
                               <th className="py-2 pr-4">Enviado</th>
                               <th className="py-2 pr-4">Puntaje</th>
                             </tr>
                           </thead>
                           <tbody className="divide-y divide-gray-200">
                             {quizResults.map((r) => {
                               const submitted = !!r.submitted_at;
                               return (
                                 <tr key={r.student_id}>
                                   <td className="py-2 pr-4">
                                     <div className="font-extrabold text-gray-900">{r.first_name} {r.last_name}</div>
                                     <div className="text-xs text-gray-500">{r.email}</div>
                                   </td>
                                   <td className="py-2 pr-4">
                                     <span
                                       className={classNames(
                                         "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold ring-1",
                                         submitted
                                           ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                                           : "bg-amber-50 text-amber-800 ring-amber-200"
                                       )}
                                     >
                                       {submitted ? "Entregado" : "Pendiente"}
                                     </span>
                                   </td>
                                   <td className="py-2 pr-4 text-gray-700">{submitted ? fmt(r.submitted_at) : "-"}</td>
                                   <td className="py-2 pr-4 text-gray-900 font-extrabold">{submitted ? (String(r.score ?? 0) + " / " + String(r.max_score ?? 0)) : "-"}</td>
                                 </tr>
                               );
                             })}
                           </tbody>
                         </table>
                       </div>
                     )}
                   </div>
                 )}
               </div>
             </div>
           </div>
         )}

        {!loading && !error && tab === "calificar" && (
          <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6">
            <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 xl:sticky xl:top-24 h-fit">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Calificacion</div>
                  <div className="mt-1 text-xl font-extrabold text-gray-900">Entregas por tarea</div>
                </div>
                <button
                  className="px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                  onClick={() => { loadCourseStudents(); refresh(); }}
                >
                  Actualizar
                </button>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                  <div className="text-xs text-gray-500">Estudiantes</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900">{roster.length}</div>
                </div>
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                  <div className="text-xs text-gray-500">Entregado</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900">{deliveredCount}</div>
                </div>
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                  <div className="text-xs text-gray-500">Pendiente</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900">{Math.max(0, roster.length - deliveredCount)}</div>
                </div>
              </div>

              <div className="mt-6">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Tareas</div>
                <div className="mt-2 space-y-2">
                  {assignments.map((a) => {
                    const active = a.id === selectedAssignmentId;
                    return (
                      <button
                        key={a.id}
                        className={classNames(
                          "w-full text-left rounded-2xl p-4 ring-1 transition",
                          active
                            ? "bg-blue-600 text-white ring-blue-600"
                            : "bg-white text-gray-900 ring-gray-200 hover:bg-gray-50"
                        )}
                        onClick={() => setSelectedAssignmentId(a.id)}
                      >
                        <div className="font-extrabold">{a.title}</div>
                        <div className={classNames("mt-1 text-xs", active ? "text-white/85" : "text-gray-500")}>
                          {a.due_at ? `Entrega: ${fmt(a.due_at)}` : "Sin fecha limite"} | Puntos: {a.points ?? "-"}
                        </div>
                      </button>
                    );
                  })}
                  {assignments.length === 0 && (
                    <EmptyState
                      icon={IconAssignments({ className: "w-5 h-5 text-blue-700" })}
                      title="Aún no hay tareas para calificar"
                      description="Crea una tarea para empezar a recibir entregas y calificar."
                      compact
                      action={(
                        <button
                          type="button"
                          className="inline-flex items-center justify-center px-3 py-2 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 transition"
                          onClick={() => setTabSynced("tareas")}
                        >
                          Crear tarea
                        </button>
                      )}
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Listado</div>
                  <div className="mt-1 text-xl font-extrabold text-gray-900">
                    {selectedAssignment ? selectedAssignment.title : "Selecciona una tarea"}
                  </div>
                  {selectedAssignment ? (
                    <div className="mt-1 text-xs text-gray-500">
                      {selectedAssignment.due_at ? `Entrega: ${fmt(selectedAssignment.due_at)}` : "Sin fecha limite"} | Puntos: {selectedAssignmentMaxPoints}
                    </div>
                  ) : null}
                </div>
              </div>

              {studentsLoading && <div className="mt-4 text-sm text-gray-600">Cargando estudiantes...</div>}
              {!studentsLoading && studentsError && (
                <div className="mt-4 rounded-xl bg-red-50 ring-1 ring-red-200 p-4 text-sm font-semibold text-red-700">{studentsError}</div>
              )}

              {!studentsLoading && !studentsError && !selectedAssignment && (
                <div className="mt-4">
                  <EmptyState
                    icon={IconGrades({ className: "w-5 h-5 text-blue-700" })}
                    title="Selecciona una tarea"
                    description="Elige una tarea a la izquierda para ver entregas y asignar calificaciones."
                  />
                </div>
              )}

              {!studentsLoading && !studentsError && selectedAssignment && (
                <div className="mt-4 overflow-auto">
                  <table className="min-w-[860px] w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                        <th className="py-2 pr-4">Estudiante</th>
                        <th className="py-2 pr-4">Estado</th>
                        <th className="py-2 pr-4">Enviado</th>
                        <th className="py-2 pr-4">Entrega</th>
                        <th className="py-2 pr-4">Nota (0-{selectedAssignmentMaxPoints})</th>
                        <th className="py-2 pr-4">Comentario</th>
                        <th className="py-2">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {roster.map(({ st, submission }) => {
                        const submitted = !!submission;
                        const sid = submission?.id || 0;
                        const draft = submission ? gradeDrafts[sid] : undefined;
                        const scoreValue = submission ? (draft ? draft.score : String(submission.score ?? "")) : "";
                        const fbValue = submission ? (draft ? draft.feedback : String(submission.feedback ?? "")) : "";
                        const saving = submission ? !!draft?.saving : false;
                        const locked = submitted ? (!!draft?.locked || ((submission?.score !== null && submission?.score !== undefined) && !draft)) : false;
                        return (
                          <tr key={st.student_id} className="align-top">
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-gray-900">{st.first_name} {st.last_name}</div>
                              <div className="text-xs text-gray-500">{st.email}</div>
                            </td>
                            <td className="py-3 pr-4">
                              <span className={classNames(
                                "inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ring-1",
                                submitted ? "bg-green-50 text-green-800 ring-green-200" : "bg-gray-50 text-gray-700 ring-gray-200"
                              )}>
                                {submitted ? "Entregado" : "No entregado"}
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-gray-700">{submitted ? fmt(submission?.submitted_at) : "-"}</td>
                            <td className="py-3 pr-4">
                              {submitted && ((submission as any)?.file_url || (submission as any)?.content) ? (
                                <button
                                  type="button"
                                  className="px-3 py-1.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                                  onClick={() => {
                                    const aTitle = selectedAssignment?.title || "Entrega";
                                    setPreview({
                                      title: `${st.first_name} ${st.last_name} · ${aTitle}`,
                                      fileUrl: (submission as any)?.file_url ?? null,
                                      content: (submission as any)?.content ?? null,
                                      submittedAt: (submission as any)?.submitted_at ?? null,
                                    });
                                    setPreviewOpen(true);
                                  }}
                                >
                                  Ver
                                </button>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </td>
                            <td className="py-3 pr-4">
                              <input
                                disabled={!submitted || saving || locked}
                                className={classNames(
                                  "w-28 border rounded-xl px-3 py-2",
                                  !submitted ? "bg-gray-100 text-gray-500" : "bg-white"
                                )}
                                value={scoreValue}
                                onChange={(e) => {
                                  if (!submission) return;
                                  const v = e.target.value;
                                  setGradeDrafts((prev) => ({
                                    ...prev,
                                    [sid]: { score: v, feedback: fbValue, saving: false, msg: prev[sid]?.msg, locked: false },
                                  }));
                                }}
                                placeholder={`0-${selectedAssignmentMaxPoints}`}
                              />
                            </td>
                            <td className="py-3 pr-4">
                              <textarea
                                disabled={!submitted || saving || locked}
                                className={classNames(
                                  "w-[320px] border rounded-xl px-3 py-2 min-h-[44px]",
                                  !submitted ? "bg-gray-100 text-gray-500" : "bg-white"
                                )}
                                value={fbValue}
                                onChange={(e) => {
                                  if (!submission) return;
                                  const v = e.target.value;
                                  setGradeDrafts((prev) => ({
                                    ...prev,
                                    [sid]: { score: scoreValue, feedback: v, saving: false, msg: prev[sid]?.msg, locked: false },
                                  }));
                                }}
                                placeholder="Comentario para el estudiante"
                              />
                              {submission && gradeDrafts[sid]?.msg ? (
                                <div className="mt-1 text-xs text-gray-500">{gradeDrafts[sid]?.msg}</div>
                              ) : null}
                            </td>
                            <td className="py-3">
                              <button
                                disabled={!submitted || saving}
                                className={classNames(
                                  "px-4 py-2 rounded-xl font-extrabold",
                                  !submitted
                                    ? "bg-gray-200 text-gray-500"
                                    : saving
                                      ? "bg-gray-200 text-gray-500"
                                      : (locked ? "bg-white text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50" : "bg-blue-600 text-white hover:bg-blue-700")
                                )}
                                onClick={async () => {
                                  if (!submission) return;
                                  if (locked) {
                                    // Re-enable editing for a re-grade.
                                    setGradeDrafts((prev) => ({
                                      ...prev,
                                      [sid]: { score: scoreValue, feedback: fbValue, saving: false, msg: "", locked: false },
                                    }));
                                    return;
                                  }
                                  const scoreNum = Number(scoreValue);
                                  if (!Number.isFinite(scoreNum)) {
                                    setGradeDrafts((prev) => ({ ...prev, [sid]: { score: scoreValue, feedback: fbValue, saving: false, msg: "Nota invalida", locked: false } }));
                                    return;
                                  }
                                  setGradeDrafts((prev) => ({ ...prev, [sid]: { score: scoreValue, feedback: fbValue, saving: true, msg: "Guardando...", locked: false } }));
                                  try {
                                    await grade(sid, String(scoreNum), fbValue);
                                    setGradeDrafts((prev) => ({ ...prev, [sid]: { score: String(scoreNum), feedback: fbValue, saving: false, msg: "Guardado", locked: true } }));
                                  } catch {
                                    setGradeDrafts((prev) => ({ ...prev, [sid]: { score: scoreValue, feedback: fbValue, saving: false, msg: "No se pudo guardar", locked: false } }));
                                  }
                                }}
                              >
                                {locked ? "Calificar nuevamente" : "Guardar"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {roster.length === 0 && (
                        <tr>
                          <td className="py-6 text-gray-600" colSpan={7}>No hay estudiantes activos en este curso.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        
        {!loading && !error && tab === "asistencia" && (
          <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6">
            <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 xl:sticky xl:top-24 h-fit">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Asistencia</div>
                  <div className="mt-1 text-xl font-extrabold text-gray-900">Registro diario</div>
                  <div className="mt-1 text-sm text-gray-600">Marca presente o ausente y aplica para guardar.</div>
                </div>
                <button
                  disabled={attendanceSaving}
                  className={classNames(
                    "inline-flex items-center justify-center px-4 py-2.5 rounded-xl font-extrabold shadow-sm ring-1 transition-all",
                    attendanceSaving
                      ? "bg-gray-200 text-gray-500 ring-gray-200"
                      : "bg-blue-600 text-white ring-blue-700/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0"
                  )}
                  onClick={saveAttendance}
                >
                  {attendanceSaving ? "Aplicando..." : "Aplicar"}
                </button>
              </div>

              <div className="mt-6">
                <label className="block text-sm font-extrabold text-gray-900">Fecha</label>
                <input
                  type="date"
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                />
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                  <div className="text-xs text-gray-500">Total</div>
                  <div className="mt-1 text-2xl font-extrabold text-gray-900">{attendanceStats.total}</div>
                </div>
                <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-4">
                  <div className="text-xs text-emerald-700">Presente</div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-900">{attendanceStats.presente}</div>
                </div>
                <div className="rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-4">
                  <div className="text-xs text-rose-700">Ausente</div>
                  <div className="mt-1 text-2xl font-extrabold text-rose-900">{attendanceStats.ausente}</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  className="px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                  onClick={() => setAttendanceStudents((prev) => prev.map((st) => ({ ...st, status: "presente" })))}
                >
                  Marcar todos presentes
                </button>
                <button
                  className="px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                  onClick={() => setAttendanceStudents((prev) => prev.map((st) => ({ ...st, status: "ausente" })))}
                >
                  Marcar todos ausentes
                </button>
                <button
                  className="px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                  onClick={() => setAttendanceStudents((prev) => prev.map((st) => ({ ...st, status: null })))}
                >
                  Limpiar
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Listado</div>
                  <h3 className="mt-1 text-xl font-extrabold text-gray-900">Estudiantes</h3>
                </div>
                <button
                  className="px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                  onClick={() => loadAttendance(attendanceDate)}
                >
                  Actualizar
                </button>
                <button
                  disabled={attendanceExporting}
                  className={classNames(
                    "px-4 py-2 rounded-xl font-extrabold ring-1 transition-all",
                    attendanceExporting
                      ? "bg-gray-200 text-gray-500 ring-gray-200"
                      : "bg-white text-gray-800 ring-gray-200 hover:bg-gray-50"
                  )}
                  onClick={exportAttendanceCsv}
                >
                  {attendanceExporting ? "Exportando..." : "Exportar"}
                </button>
              </div>

              {attendanceError ? (
                <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800">{attendanceError}</div>
              ) : null}

              <div className="mt-5 overflow-auto rounded-2xl ring-1 ring-gray-200">
                <table className="min-w-[880px] w-full text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="text-left px-4 py-3 font-extrabold">Estudiante</th>
                      <th className="text-left px-4 py-3 font-extrabold">Estado</th>
                      <th className="text-right px-4 py-3 font-extrabold">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {attendanceLoading ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-8 text-gray-600">Cargando...</td>
                      </tr>
                    ) : null}
                    {!attendanceLoading && attendanceStudents.map((st) => {
                      const name = `${st.first_name} ${st.last_name}`.trim();
                      const badge = st.status === "presente"
                        ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                        : st.status === "ausente"
                        ? "bg-rose-50 text-rose-800 ring-1 ring-rose-200"
                        : "bg-gray-50 text-gray-700 ring-1 ring-gray-200";
                      const label = st.status === "presente" ? "Presente" : st.status === "ausente" ? "Ausente" : "Sin marcar";
                      return (
                        <tr key={st.student_id}>
                          <td className="px-4 py-4">
                            <div className="font-extrabold text-gray-900">{name || `#${st.student_id}`}</div>
                            <div className="mt-0.5 text-xs text-gray-500">{st.email}</div>
                          </td>
                          <td className="px-4 py-4">
                            <span className={classNames("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold", badge)}>{label}</span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                className={classNames(
                                  "inline-flex items-center justify-center w-10 h-10 rounded-xl ring-1 transition",
                                  st.status === "presente" ? "bg-emerald-600 text-white ring-emerald-700/20" : "bg-white text-emerald-700 ring-gray-200 hover:bg-emerald-50"
                                )}
                                onClick={() => setAttendanceStudents((prev) => prev.map((x) => x.student_id === st.student_id ? { ...x, status: "presente" } : x))}
                                aria-label="Marcar presente"
                                title="Presente"
                              >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                  <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </button>
                              <button
                                className={classNames(
                                  "inline-flex items-center justify-center w-10 h-10 rounded-xl ring-1 transition",
                                  st.status === "ausente" ? "bg-rose-600 text-white ring-rose-700/20" : "bg-white text-rose-700 ring-gray-200 hover:bg-rose-50"
                                )}
                                onClick={() => setAttendanceStudents((prev) => prev.map((x) => x.student_id === st.student_id ? { ...x, status: "ausente" } : x))}
                                aria-label="Marcar ausente"
                                title="Ausente"
                              >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                  <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                  <path d="M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!attendanceLoading && attendanceStudents.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-8 text-gray-600">No hay estudiantes activos en este curso.</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
{!loading && !error && tab === "foros" && (
          <div className="w-full">
            <div className="max-w-6xl mx-auto">
              <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-6">
                <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Foros</div>
                    <h2 className="mt-1 text-xl font-extrabold text-gray-900">Temas</h2>
                    <div className="mt-1 text-sm text-gray-600">Organiza preguntas y respuestas por tema.</div>
                  </div>

                  <div className="mt-5 space-y-2">
                    {topics.map((t) => (
                      <button
                        key={t.id}
                        className={classNames(
                          "w-full text-left rounded-2xl border px-4 py-3 transition hover:bg-gray-50",
                          selectedTopicId === t.id ? "border-slate-900 bg-white" : "border-gray-200 bg-white"
                        )}
                        onClick={() => setSelectedTopicId(t.id)}
                      >
                        <div className="font-extrabold text-gray-900 truncate">{t.title}</div>
                        <div className="mt-1 text-xs text-gray-500">{t.first_name} {t.last_name}</div>
                      </button>
                    ))}
                    {topics.length === 0 && (
                    <EmptyState
                      icon={IconDiscussions({ className: "w-5 h-5 text-blue-700" })}
                      title="Aún no hay temas"
                      description="Crea un tema para iniciar una conversación con tus estudiantes."
                      action={(
                        <button
                          type="button"
                          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-700/20 hover:bg-blue-700 transition"
                          onClick={() => (document.getElementById("topic-title") as HTMLInputElement | null)?.focus()}
                        >
                          Crear tema
                        </button>
                      )}
                    />
                  )}
                  </div>

                  <div className="mt-6 pt-6 border-t border-gray-100">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-extrabold text-gray-900">Nuevo tema</div>
                        <div className="mt-1 text-xs text-gray-600">Describe el tema para que los estudiantes respondan.</div>
                      </div>
                      <button
                        className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-gray-900 text-white font-extrabold hover:bg-gray-950 transition"
                        onClick={createTopic}
                      >
                        Crear
                      </button>
                    </div>

                    <div className="mt-4 space-y-3">
                      <div>
                        <label className="block text-sm font-extrabold text-gray-900">Título</label>
                        <input
                          id="topic-title"
                          className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="Título"
                          value={newTopic.title}
                          onChange={(e) => setNewTopic({ ...newTopic, title: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-extrabold text-gray-900">Descripción</label>
                        <textarea
                          className="mt-2 w-full min-h-[120px] rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="Descripción"
                          value={newTopic.body}
                          onChange={(e) => setNewTopic({ ...newTopic, body: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Foros</div>
                    <h2 className="mt-1 text-xl font-extrabold text-gray-900">Respuestas</h2>
                  </div>

                  {!selectedTopicId && (
                    <div className="mt-4">
                      <EmptyState
                        icon={IconDiscussions({ className: "w-5 h-5 text-blue-700" })}
                        title="Selecciona un tema"
                        description="Elige un tema de la lista para ver respuestas y participar."
                        compact
                      />
                    </div>
                  )}

                  {selectedTopicId && (
                    <>
                      <div className="mt-5 space-y-2">
                        {posts.map((p) => (
                          <div key={p.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                            <div className="text-xs font-semibold text-gray-500">{p.first_name} {p.last_name}</div>
                            <div className="mt-2 text-gray-800 whitespace-pre-wrap">{p.body}</div>
                          </div>
                        ))}
                        {posts.length === 0 && (
                        <EmptyState
                          icon={IconDiscussions({ className: "w-5 h-5 text-blue-700" })}
                          title="Sin respuestas por ahora"
                          description="Sé el primero en responder y mantener la conversación activa."
                          compact
                        />
                      )}
                      </div>

                      <div className="mt-6 pt-6 border-t border-gray-100">
                        <label className="block text-sm font-extrabold text-gray-900">Responder</label>
                        <textarea
                          className="mt-2 w-full min-h-[110px] rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="Escribe tu respuesta..."
                          value={newPost.body}
                          onChange={(e) => setNewPost({ body: e.target.value })}
                        />
                        <div className="mt-3 flex justify-end">
                          <button
                            disabled={posting}
                            className={classNames(
                              "inline-flex items-center justify-center px-5 py-2.5 rounded-xl font-extrabold shadow-sm ring-1 transition-all",
                              posting
                                ? "bg-gray-200 text-gray-500 ring-gray-200"
                                : "bg-blue-600 text-white ring-blue-700/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0"
                            )}
                            onClick={createPost}
                          >
                            {posting ? "Enviando..." : "Responder"}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

{!loading && !error && tab === "sala" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 overflow-hidden">
              <div className="p-6 border-b border-gray-100">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Sala en vivo</div>
                <div className="mt-1 text-xl font-extrabold text-gray-900">Videollamada del curso</div>
                <div className="mt-2 text-sm text-gray-600">Inicia la clase desde aqui (Jitsi). Puedes abrirlo en una pestaña nueva.</div>
              </div>

              <div className="aspect-video bg-gray-50">
                <iframe
                  title="Sala del curso"
                  className="w-full h-full"
                  allow="camera; microphone; fullscreen; display-capture"
                  src={roomInfo?.embedUrl || ""}
                />
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                <div className="text-sm font-extrabold text-gray-900">Compartir</div>
                <div className="mt-2 text-sm text-gray-600">Comparte el enlace con tus estudiantes.</div>
                <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-xs text-gray-700 break-all">
                  {roomInfo?.joinUrl || ""}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    className="px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                    onClick={async () => {
                      const url = roomInfo?.joinUrl || "";
                      try {
                        await navigator.clipboard.writeText(url);
                      } catch {
                        // ignore
                      }
                    }}
                  >
                    Copiar
                  </button>
                  <a
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 text-center"
                    href={roomInfo?.joinUrl || ""}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir
                  </a>
                </div>
              </div>

              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                <div className="text-sm font-extrabold text-gray-900">Consejo</div>
                <div className="mt-2 text-sm text-gray-600">Si hay eco, apaga el micro cuando no hables.</div>
              </div>
            </div>
          </div>
        )}

        {!loading && !error && tab === "configuracion" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Configuración</div>
              <div className="mt-1 text-xl font-extrabold text-gray-900">Preferencias del curso</div>
              <div className="mt-2 text-sm text-gray-600">Aqui podras ajustar opciones del curso mas adelante.</div>

              <div className="mt-6 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                <div className="text-sm font-extrabold text-gray-900">Acceso</div>
                <div className="mt-1 text-sm text-gray-600">Solo tu (maestro) puede crear contenido y calificar.</div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                <div className="text-sm font-extrabold text-gray-900">Soporte</div>
                <div className="mt-2 text-sm text-gray-600">Si hay problemas con entregas, sugiere usar enlace (Drive/OneDrive/Dropbox).</div>
              </div>
            </div>
          </div>
        )}
          <PreviewModal
            open={previewOpen}
            title={preview?.title || "Entrega"}
            fileUrl={preview?.fileUrl ?? null}
            content={preview?.content ?? null}
            submittedAt={preview?.submittedAt ?? null}
            onClose={() => {
              setPreviewOpen(false);
              setPreview(null);
            }}
          />
        </CourseLayout>
  );
}



























