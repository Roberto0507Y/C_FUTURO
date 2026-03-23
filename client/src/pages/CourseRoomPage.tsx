import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiRequest, ApiError, getAuthToken } from "../services/http";
import { logoutRequest, profileRequest } from "../services/auth.service";
import { subscribeAppEvent } from "../services/appEvents";

import CourseLayout from "../components/course/CourseLayout";
import { IconAnnouncements, IconMaterials, IconAssignments, IconQuiz, IconGrades, IconDiscussions, IconSettings, IconBack, IconRefresh, IconRoom } from "../components/course/icons";
import Badge from "../components/ui/Badge";
import ProgressBar from "../components/ui/ProgressBar";
import { useToast } from "../components/ui/ToastProvider";
import EmptyState from "../components/ui/EmptyState";

type TabKey = "dashboard" | "anuncios" | "material" | "tareas" | "quizzes" | "calificaciones" | "foros" | "sala" | "configuracion";

type DraftMode = "texto" | "enlace" | "archivo";
type Draft = { mode: DraftMode; text: string; link: string; fileName: string; file: File | null };

type Announcement = {
  id: number;
  title: string;
  body: string;
  created_at: string;
  first_name: string;
  last_name: string;
};

type Material = {
  id: number;
  title: string;
  body?: string | null;
  file_url?: string | null;
  created_at: string;
};

type Assignment = {
  id: number;
  title: string;
  description?: string | null;
  due_at?: string | null;
  points?: number | null;
  attempts_limit?: number | null;
};

type Quiz = {
  id: number;
  title: string;
  description?: string | null;
  due_at?: string | null;
  points?: number | null;
  attempts_limit?: number | null;
  duration_minutes?: number | null;
  my_attempts?: number | null;
  my_best_score?: number | null;
  my_max_score?: number | null;
};

type QuizQuestion = {
  id: number;
  quiz_id: number;
  qtype: 'short_answer' | 'true_false' | 'multiple_choice';
  prompt: string;
  points?: number | null;
  correct_text?: string | null;
  correct_bool?: number | null;
};

type QuizOption = {
  id: number;
  question_id: number;
  opt_text: string;
  is_correct?: number;
};

type GradeRow = {
  assignment_id: number;
  title: string;
  points: number | null;
  due_at: string | null;
  submission_id: number | null;
  submitted_at: string | null;
  score: number | null;
  feedback: string | null;
  graded_at: string | null;
};

type Topic = {
  id: number;
  title: string;
  body?: string | null;
  created_at: string;
  first_name: string;
  last_name: string;
};

type Post = {
  id: number;
  body: string;
  created_at: string;
  first_name: string;
  last_name: string;
  email: string;
};

type TokenPayload = { role?: string };

function parseJwtRole(token: string): string | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    const payload = JSON.parse(json) as TokenPayload;
    return payload.role || null;
  } catch {
    return null;
  }
}

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

export default function CourseRoomPage() {
  const { id } = useParams();
  const courseId = Number(id);
  const navigate = useNavigate();
  const { toast } = useToast();
  const viewStateKey = Number.isFinite(courseId)
    ? `cfuturo:course-room:${courseId}:view`
    : "cfuturo:course-room:unknown:view";
  const restoredViewRef = useRef(false);

  const token = getAuthToken();
  const tokenRole = useMemo(() => (token ? parseJwtRole(token) : null), [token]);
  const [role, setRole] = useState<string | null>(tokenRole);
  const [profile, setProfile] = useState<any>(null);
  const [roomInfo, setRoomInfo] = useState<any>(null);
const esAlumno = role === "alumno" || role === "student";

  const [tab, setTab] = useState<TabKey>("dashboard");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [anuncios, setAnuncios] = useState<Announcement[]>([]);
  const [materiales, setMateriales] = useState<Material[]>([]);
  const [tareas, setTareas] = useState<Assignment[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [activeQuizId, setActiveQuizId] = useState<number | null>(null);
  const [quizDetail, setQuizDetail] = useState<{ quiz: Quiz; questions: QuizQuestion[]; options: QuizOption[] } | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, any>>({});
  const [sendingQuiz, setSendingQuiz] = useState(false);
  const [quizResult, setQuizResult] = useState<{ score: number; maxScore: number; attemptsLeft: number | null } | null>(null);
  const [quizSession, setQuizSession] = useState<{ endsAt: string; remainingSeconds: number; expired: boolean } | null>(null);
  const [attemptsUsed, setAttemptsUsed] = useState<Record<number, number>>({});
  const [submissionLocked, setSubmissionLocked] = useState<Record<number, boolean>>({});
  const [lastSubmissionPreview, setLastSubmissionPreview] = useState<Record<number, { mode: DraftMode; content: string | null; file_url: string | null; submittedAt: string }>>({});
  const [calificaciones, setCalificaciones] = useState<GradeRow[]>([]);
  const [attendanceSummary, setAttendanceSummary] = useState<{ total_sessions: number; presentes: number; ausentes: number; score_pct: number } | null>(null);

  const [temas, setTemas] = useState<Topic[]>([]);
  const [temaId, setTemaId] = useState<number | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);

  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [activeAssignmentId, setActiveAssignmentId] = useState<number | null>(null);
  const [draftErrors, setDraftErrors] = useState<Record<number, string>>({});
  const [enviandoTareaId, setEnviandoTareaId] = useState<number | null>(null);
  const submittingRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    // Reset restore marker when switching courses (we persist view state per course).
    restoredViewRef.current = false;
  }, [courseId]);

  function formatRemaining(secs: number) {
    const s = Math.max(0, Math.floor(secs));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  async function startQuizSession(quizId: number) {
    const res = await apiRequest("/api/quizzes/" + quizId + "/start", { method: "POST" });
    const data = (res as any).data as any;
    if (!data || data.durationMinutes === null || data.durationMinutes === undefined) {
      setQuizSession(null);
      return;
    }
    const remaining = Number(data.remainingSeconds ?? 0);
    setQuizSession({ endsAt: String(data.endsAt || ""), remainingSeconds: remaining, expired: remaining <= 0 });
  }
  const openQuiz = async (quizId: number) => {
    try {
      const res = await apiRequest("/api/quizzes/" + quizId);
      const data = (res as any).data as any;
      setQuizDetail(data);
      setActiveQuizId(quizId);
      setActiveAssignmentId(null);
      setQuizAnswers({});
      setQuizResult(null);
      setQuizSession(null);

      const dm = (data?.quiz as any)?.duration_minutes;
      if (esAlumno && dm !== null && dm !== undefined) {
        await startQuizSession(quizId);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo abrir el quiz", description: body?.message || "Error", variant: "error" });
      } else {
        toast({ title: "No se pudo abrir el quiz", description: "Error", variant: "error" });
      }
    }
  };

  useEffect(() => {
    if (!activeQuizId || !quizSession?.endsAt) return;
    const ends = new Date(quizSession.endsAt).getTime();
    if (!Number.isFinite(ends)) return;

    const tick = () => {
      const remaining = Math.max(0, Math.floor((ends - Date.now()) / 1000));
      setQuizSession((prev) => (prev ? { ...prev, remainingSeconds: remaining, expired: remaining <= 0 } : prev));
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeQuizId, quizSession?.endsAt]);
  const submitQuizNow = async () => {
    if (!activeQuizId || !quizDetail) return;
    if (sendingQuiz) return;

    if (quizSession?.expired) {
      toast({ title: "Tiempo finalizado", description: "El quiz se bloqueó porque el tiempo llegó a 0.", variant: "error" });
      return;
    }

    setSendingQuiz(true);
    try {
      const questions = quizDetail.questions || [];
      const answers = questions.map((q: any) => {
        const a = quizAnswers[q.id] || {};
        return {
          question_id: q.id,
          answer_text: a.answer_text,
          answer_bool: a.answer_bool,
          selected_option_id: a.selected_option_id,
        };
      });

      const res = await apiRequest("/api/quizzes/" + activeQuizId + "/submissions", {
        method: "POST",
        body: { answers },
      });

      const data = (res as any).data as any;
      const sc = Number(data?.score || 0);
      const mx = Number(data?.maxScore || 0);
      setQuizResult({ score: sc, maxScore: mx, attemptsLeft: data?.attemptsLeft ?? null });

      toast({ title: "Quiz enviado", description: "Puntaje: " + sc + " / " + mx, variant: "success" });

      try {
        const qz = await apiRequest("/api/courses/" + courseId + "/quizzes");
        setQuizzes(Array.isArray((qz as any).data) ? ((qz as any).data as Quiz[]) : []);
      } catch {
        // ignore
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo enviar", description: body?.message || "Error", variant: "error" });
      } else {
        toast({ title: "No se pudo enviar", description: "Error", variant: "error" });
      }
    } finally {
      setSendingQuiz(false);
    }
  };


  const getDraft = (assignmentId: number): Draft => {
    return drafts[assignmentId] ?? { mode: "texto", text: "", link: "", fileName: "", file: null };
  };

  const patchDraft = (assignmentId: number, patch: Partial<Draft>) => {
    setDrafts((prev) => ({
      ...prev,
      [assignmentId]: { ...(prev[assignmentId] ?? { mode: "texto", text: "", link: "", fileName: "", file: null }), ...patch },
    }));
  };

  const clearDraft = (assignmentId: number) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[assignmentId];
      return next;
    });
    setDraftErrors((prev) => {
      const next = { ...prev };
      delete next[assignmentId];
      return next;
    });
  };

  const [nuevoTemaTitulo, setNuevoTemaTitulo] = useState("");
  const [nuevoTemaBody, setNuevoTemaBody] = useState("");
  const [nuevoPostBody, setNuevoPostBody] = useState("");
  const [creatingTema, setCreatingTema] = useState(false);
  const [postingForo, setPostingForo] = useState(false);


  const refresh = async () => {
    if (!Number.isFinite(courseId)) {
      setError("Curso invalido");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [rinfo, a, m, t, qz, d] = await Promise.all([
        apiRequest(`/api/courses/${courseId}/room`),
        apiRequest(`/api/courses/${courseId}/announcements`),
        apiRequest(`/api/courses/${courseId}/materials`),
        apiRequest(`/api/courses/${courseId}/assignments`),
        apiRequest(`/api/courses/${courseId}/quizzes`),
        apiRequest(`/api/courses/${courseId}/discussions`),
      ]);
setRoomInfo((rinfo as any).data || null);
      setAnuncios(Array.isArray(a.data) ? (a.data as Announcement[]) : []);
      setMateriales(Array.isArray(m.data) ? (m.data as Material[]) : []);
      setTareas(Array.isArray(t.data) ? (t.data as Assignment[]) : []);
      setQuizzes(Array.isArray((qz as any).data) ? ((qz as any).data as Quiz[]) : []);
      setTemas(Array.isArray(d.data) ? (d.data as Topic[]) : []);

      // Solo alumnos ven /my-grades
      if (esAlumno) {
        try {
          const g = await apiRequest(`/api/courses/${courseId}/my-grades`);
          setCalificaciones(Array.isArray(g.data) ? (g.data as GradeRow[]) : []);

          const at = await apiRequest(`/api/courses/${courseId}/my-submission-attempts`);

          try {
            const att = await apiRequest(`/api/courses/${courseId}/my-attendance`);
            setAttendanceSummary((att as any).data || null);
          } catch {
            setAttendanceSummary(null);
          }
          const map: Record<number, number> = {};
          if (Array.isArray(at.data)) {
            for (const row of at.data as any[]) {
              const aid = Number(row?.assignment_id);
              if (!Number.isFinite(aid)) continue;
              map[aid] = Number(row?.attempts_used ?? 0);
            }
          }
          setAttemptsUsed(map);

          // Si hay una tarea activa seleccionada, recargamos su ultima entrega para persistencia.
          if (activeAssignmentId) {
            void loadMySubmission(activeAssignmentId);
          }
        } catch {
          setCalificaciones([]);
        }
      } else {
        setCalificaciones([]);
      }

      if (temaId) {
        const p = await apiRequest(`/api/discussions/${temaId}/posts`);
        setPosts(Array.isArray(p.data) ? (p.data as Post[]) : []);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setError(body?.message || "No se pudo cargar el curso");
        if (err.status === 401) navigate("/login");
      } else {
        setError("No se pudo cargar el curso");
      }
    } finally {
      setLoading(false);
    }
  };

  function inferSubmissionMode(fileUrl: string | null, content: string | null): DraftMode {
    if (content && String(content).trim()) return "texto";
    const u = String(fileUrl || "").toLowerCase();
    if (!u) return "texto";
    if (u.includes("/assignments/")) return "archivo";
    if (u.endsWith(".pdf") || u.endsWith(".png") || u.endsWith(".jpg") || u.endsWith(".jpeg") || u.endsWith(".webp")) return "archivo";
    return "enlace";
  }

  const loadMySubmission = async (assignmentId: number) => {
    try {
      const res = await apiRequest(`/api/assignments/${assignmentId}/my-submission`);
      const item = (res.data as any)?.item as any;

      if (!item) {
        setSubmissionLocked((prev) => ({ ...prev, [assignmentId]: false }));
        setLastSubmissionPreview((prev) => {
          const next = { ...prev };
          delete (next as any)[assignmentId];
          return next;
        });
        return;
      }

      const mode = inferSubmissionMode(item.file_url ?? null, item.content ?? null);
      setLastSubmissionPreview((prev) => ({
        ...prev,
        [assignmentId]: {
          mode,
          content: mode === "texto" ? String(item.content || "") : null,
          file_url: mode === "texto" ? null : String(item.file_url || ""),
          submittedAt: String(item.submitted_at || ""),
        },
      }));
      setSubmissionLocked((prev) => ({ ...prev, [assignmentId]: true }));
    } catch {
      // Si falla, no bloqueamos la UI. El alumno aun puede intentar enviar.
    }
  };

  // Persist + restore view state so refresh doesn't "forget" the selected task/quiz/tab.
  useEffect(() => {
    if (!Number.isFinite(courseId)) return;

    // Restore once per course (first render after navigation/refresh).
    if (!restoredViewRef.current) {
      restoredViewRef.current = true;
      try {
        const raw = sessionStorage.getItem(viewStateKey);
        if (raw) {
          const parsed = JSON.parse(raw) as any;
          const savedTab = parsed?.tab as TabKey | undefined;
          const savedAssignmentId = parsed?.activeAssignmentId as number | null | undefined;
          const savedQuizId = parsed?.activeQuizId as number | null | undefined;
          const savedTopicId = parsed?.temaId as number | null | undefined;

          if (savedTab) setTab(savedTab);
          if (Number.isFinite(savedAssignmentId as any)) setActiveAssignmentId(Number(savedAssignmentId));
          if (Number.isFinite(savedQuizId as any)) setActiveQuizId(Number(savedQuizId));
          if (Number.isFinite(savedTopicId as any)) setTemaId(Number(savedTopicId));

          // If we restored a task while logged as student, reload their last submission so UI shows it after refresh.
          if (esAlumno && Number.isFinite(savedAssignmentId as any)) {
            void loadMySubmission(Number(savedAssignmentId));
          }
        }
      } catch {
        // ignore invalid storage
      }
    }

    // Persist changes (best effort).
    try {
      sessionStorage.setItem(
        viewStateKey,
        JSON.stringify({
          tab,
          activeAssignmentId,
          activeQuizId,
          temaId,
        })
      );
    } catch {
      // ignore storage quota / disabled storage
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, viewStateKey, tab, activeAssignmentId, activeQuizId, temaId, esAlumno]);

  useEffect(() => {
    if (!esAlumno) return;
    if (!activeAssignmentId) return;
    void loadMySubmission(activeAssignmentId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [esAlumno, activeAssignmentId]);

  useEffect(() => {
    // El perfil del backend es la fuente de verdad del rol (puede cambiar).
    // Si es maestro, lo enviamos a su "aula" de maestro.
    (async () => {
      try {
        const res = await profileRequest();
        const r = (((res.data as any)?.user?.role as string | undefined) ?? null);
        if (r) {
          setRole(r);
          setProfile((res.data as any)?.user ?? null);
          if (r === "maestro" || r === "teacher") {
            navigate(`/teacher/course/${courseId}`, { replace: true });
          }
        }
      } catch {
        // Ignorar: seguimos con el rol del token.
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, temaId]);

  useEffect(() => {
    const off1 = subscribeAppEvent("enrollments_changed", () => {
      refresh().catch(() => null);
    });
    const off2 = subscribeAppEvent("courses_changed", () => {
      refresh().catch(() => null);
    });
    return () => {
      off1();
      off2();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const getAttemptInfo = (assignmentId: number) => {
    const t = tareas.find((x) => x.id === assignmentId);
    const limit = (t as any)?.attempts_limit as number | null | undefined;
    const used = Number((attemptsUsed as any)[assignmentId] ?? 0);

    const unlimited = limit === null || limit === undefined;
    const remaining = unlimited ? null : Math.max(0, Number(limit) - used);
    const locked = !unlimited && remaining === 0;

    return { limit: unlimited ? null : Number(limit), used, remaining, locked, unlimited };
  };
  const enviarEntrega = async (assignmentId: number) => {
    if (!esAlumno) return;
    if (submittingRef.current.has(assignmentId)) return;

    const info = getAttemptInfo(assignmentId);
    if (info.locked) {
      setDraftErrors((prev) => ({ ...prev, [assignmentId]: `Limite de intentos alcanzado (${info.limit}).` }));
      return;
    }
    const d = getDraft(assignmentId);
    setDraftErrors((prev) => ({ ...prev, [assignmentId]: "" }));

    const trimmedText = (d.text || "").trim();
    const trimmedLink = (d.link || "").trim();
    const hasFile = Boolean(d.file);

    if (d.mode === "texto" && trimmedText.length === 0) {
      setDraftErrors((prev) => ({ ...prev, [assignmentId]: "Escribe el texto de tu entrega." }));
      return;
    }

    if (d.mode === "enlace" && trimmedLink.length === 0) {
      setDraftErrors((prev) => ({ ...prev, [assignmentId]: "Pega el enlace de tu entrega." }));
      return;
    }

    if (d.mode === "archivo" && !hasFile && trimmedLink.length === 0) {
      setDraftErrors((prev) => ({
        ...prev,
        [assignmentId]: "Selecciona un archivo o pega un enlace.",
      }));
      return;
    }

    submittingRef.current.add(assignmentId);
    setEnviandoTareaId(assignmentId);
    try {
      let fileUrl: string | null = null;

      if (d.mode === "archivo" && d.file) {
        const fd = new FormData();
        fd.append("assignment_id", String(assignmentId));
        fd.append("file", d.file);

        const up = await apiRequest(`/api/uploads/assignments`, {
          method: "POST",
          body: fd,
        });

        fileUrl = ((up.data as any)?.url as string | undefined) ?? null;
        if (!fileUrl) throw new Error("No se pudo obtener la URL del archivo subido.");
        toast({ title: "Archivo subido", description: "Subida completada.", variant: "success" });
      } else if (d.mode !== "texto") {
        fileUrl = trimmedLink;
      }

      await apiRequest(`/api/assignments/${assignmentId}/submissions`, {
        method: "POST",
        body: {
          content: d.mode === "texto" ? trimmedText : null,
          file_url: d.mode === "texto" ? null : fileUrl,
        },
      });

      toast({ title: "Entrega enviada", description: "Se envio correctamente.", variant: "success" });

      setLastSubmissionPreview((prev) => ({
        ...prev,
        [assignmentId]: {
          mode: d.mode,
          content: d.mode === "texto" ? trimmedText : null,
          file_url: d.mode === "texto" ? null : fileUrl,
          submittedAt: new Date().toISOString(),
        },
      }));

      setSubmissionLocked((prev) => ({ ...prev, [assignmentId]: true }));


      setAttemptsUsed((prev) => ({ ...prev, [assignmentId]: Number((prev as any)[assignmentId] ?? 0) + 1 }));

      clearDraft(assignmentId);
      await refresh();
    } catch (e) {
      const msg =
        e instanceof ApiError
          ? ((e.body as any)?.message || `Error (${e.status})`)
          : e instanceof Error
            ? e.message
            : "Error enviando entrega";


      toast({ title: "No se pudo enviar", description: String(msg), variant: "error" });

      setDraftErrors((prev) => ({ ...prev, [assignmentId]: msg }));
    } finally {
      submittingRef.current.delete(assignmentId);
      setEnviandoTareaId(null);
    }
  };

  const crearTema = async () => {
    if (!nuevoTemaTitulo.trim()) return;
    if (creatingTema) return;
    setCreatingTema(true);
    const started = Date.now();
    try {
      await apiRequest(`/api/courses/${courseId}/discussions`, {
        method: "POST",
        body: { title: nuevoTemaTitulo, body: nuevoTemaBody },
      });
      toast({ title: "Tema creado", description: "Se publico correctamente.", variant: "success" });
      setNuevoTemaTitulo("");
      setNuevoTemaBody("");
      await refresh();
    } catch (e) {
      const msg =
        e instanceof ApiError ? String((e.body as any)?.message || `Error (${e.status})`) : "No se pudo crear el tema";
      toast({ title: "No se pudo crear", description: msg, variant: "error" });
    } finally {
      const elapsed = Date.now() - started;
      if (elapsed < 350) await new Promise((r) => setTimeout(r, 350 - elapsed));
      setCreatingTema(false);
    }
  };

  const crearPost = async () => {
    if (!temaId) return;
    if (!nuevoPostBody.trim()) return;
    if (postingForo) return;
    setPostingForo(true);
    const started = Date.now();
    try {
      await apiRequest(`/api/discussions/${temaId}/posts`, { method: "POST", body: { body: nuevoPostBody } });
      toast({ title: "Respuesta enviada", description: "Se publico correctamente.", variant: "success" });
      setNuevoPostBody("");
      await refresh();
    } catch (e) {
      const msg =
        e instanceof ApiError ? String((e.body as any)?.message || `Error (${e.status})`) : "No se pudo enviar la respuesta";
      toast({ title: "No se pudo enviar", description: msg, variant: "error" });
    } finally {
      const elapsed = Date.now() - started;
      if (elapsed < 300) await new Promise((r) => setTimeout(r, 300 - elapsed));
      setPostingForo(false);
    }
  };

    return (
    <CourseLayout
      title={`Curso #${courseId}`}
      subtitle="Anuncios, materiales, tareas, calificaciones y foros."
      items={[
        { id: "dashboard", label: "Dashboard", icon: IconRefresh },
        { id: "anuncios", label: "Anuncios", icon: IconAnnouncements },
        { id: "material", label: "Materiales", icon: IconMaterials },
        { id: "tareas", label: "Tareas", icon: IconAssignments },
        { id: "quizzes", label: "Quizzes", icon: IconQuiz },
        ...(esAlumno ? [{ id: "calificaciones", label: "Calificaciones", icon: IconGrades }] : []),
        { id: "foros", label: "Foros", icon: IconDiscussions },
        { id: "sala", label: "Sala", icon: IconRoom },
        { id: "configuracion", label: "Configuracion", icon: IconSettings },
      ]}
      activeId={tab}
      onSelect={(id) => { setTab(id as TabKey); setActiveAssignmentId(null); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); }}
      user={{ name: `${profile?.first_name || ""} ${profile?.last_name || ""}`.trim() || "Usuario", email: profile?.email || "" }}
      onLogout={async () => {
        await logoutRequest();
        navigate("/");
      }}
      headerRight={
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
            onClick={() => navigate("/dashboard")}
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
      {loading && (
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">
            Cargando...
          </div>
        )}

        {!loading && error && (
          <div className="bg-white border border-red-200 rounded-2xl shadow-sm p-6 text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && tab === "dashboard" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Resumen</div>
                    <div className="mt-1 text-xl font-extrabold tracking-tight text-gray-900">Actividad del curso</div>
                    <div className="mt-2 text-sm text-gray-600">Lo mas reciente en anuncios y tareas.</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-500">Promedio</div>
                    {(() => {
                      const graded = calificaciones.filter((g) => g.score !== null && g.points !== null && Number(g.points) > 0);
                      const pct = graded.length === 0 ? 0 : Math.round(
                        graded.reduce((s, g) => s + (Number(g.score || 0) / Number(g.points || 1)) * 100, 0) / graded.length
                      );
                      return (
                        <>
                          <div className="text-2xl font-extrabold text-gray-900">{pct}%</div>
                          <div className="mt-2"><ProgressBar value={pct} /></div>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                    <div className="text-xs text-gray-500">Anuncios</div>
                    <div className="mt-1 text-2xl font-extrabold text-gray-900">{anuncios.length}</div>
                  </div>
                  <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                    <div className="text-xs text-gray-500">Materiales</div>
                    <div className="mt-1 text-2xl font-extrabold text-gray-900">{materiales.length}</div>
                  </div>
                  <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                    <div className="text-xs text-gray-500">Tareas</div>
                    <div className="mt-1 text-2xl font-extrabold text-gray-900">{tareas.length}</div>
                  </div>
                  <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                    <div className="text-xs text-gray-500">Foros</div>
                    <div className="mt-1 text-2xl font-extrabold text-gray-900">{temas.length}</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-extrabold text-gray-900">Últimos anuncios</div>
                    <button className="text-sm font-extrabold text-blue-700 hover:underline" onClick={() => setTab("anuncios")}>Ver todos</button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {anuncios.slice(0, 3).map((a) => {
                      const important = String(a.title || "").toLowerCase().includes("importante") || String(a.title || "").includes("!");
                      return (
                        <div key={a.id} className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <div className="text-sm font-extrabold text-gray-900 truncate">{a.title}</div>
                                {important && <Badge tone="amber">Importante</Badge>}
                              </div>
                              <div className="mt-1 text-xs text-gray-500">{new Date(a.created_at).toLocaleString()} · {a.first_name} {a.last_name}</div>
                            </div>
                          </div>
                          <div className="mt-2 text-sm text-gray-700 line-clamp-3 whitespace-pre-wrap">{a.body}</div>
                        </div>
                      );
                    })}
                    {anuncios.length === 0 && (
                    <EmptyState
                      icon={IconAnnouncements({ className: "w-5 h-5 text-blue-700" })}
                      title="Aún no hay anuncios"
                      description="Cuando el maestro publique un anuncio, lo verás aquí."
                      compact
                    />
                  )}
                  </div>
                </div>

                <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-extrabold text-gray-900">Próximas tareas</div>
                    <button className="text-sm font-extrabold text-blue-700 hover:underline" onClick={() => setTab("tareas")}>Ver tareas</button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {tareas.slice(0, 4).map((t) => (
                      <button
                        key={t.id}
                        className="w-full text-left rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 hover:bg-gray-100 transition"
                        onClick={() => {
                          setTab("tareas");
                          setActiveAssignmentId(t.id);
                        }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-gray-900 truncate">{t.title}</div>
                            {t.due_at && <div className="mt-1 text-xs text-gray-500">Entrega: {new Date(t.due_at).toLocaleString()}</div>}
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-gray-500">Puntos</div>
                            <div className="mt-1 inline-flex items-center rounded-full bg-gray-50 text-gray-900 ring-1 ring-gray-200 px-2.5 py-1 text-xs font-extrabold tabular-nums">{t.points ?? "-"}</div>
                          </div>
                        </div>
                      </button>
                    ))}
                    {tareas.length === 0 && (
                    <EmptyState
                      icon={IconAssignments({ className: "w-5 h-5 text-blue-700" })}
                      title="Aún no hay tareas"
                      description="Las tareas publicadas aparecerán aquí para que puedas entregar."
                      compact
                    />
                  )}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                <div className="text-sm font-extrabold text-gray-900">Acciones rapidas</div>
                <div className="mt-4 grid grid-cols-1 gap-2">
                  <button className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700" onClick={() => setTab("material")}>Ver materiales</button>
                  <button className="px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50" onClick={() => setTab("foros")}>Ir a foros</button>
                  {esAlumno && <button className="px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50" onClick={() => setTab("calificaciones")}>Ver calificaciones</button>}
                </div>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 text-white shadow-md p-6">
                <div className="text-xs font-semibold uppercase tracking-wide text-white/80">Sugerencia</div>
                <div className="mt-2 text-xl font-extrabold">Estudia en sesiones cortas</div>
                <div className="mt-2 text-sm text-white/90">Revisa un material y completa una tarea. Vuelve manana para mantener el ritmo.</div>
              </div>
            </div>
          </div>
        )}
        {!loading && !error && tab === "anuncios" && (
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-bold">Anuncios</h2>
            <div className="mt-4 space-y-4">
              {anuncios.map((a) => (
                <div key={a.id} className="border border-gray-100 rounded-xl p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-bold text-gray-900">{a.title}</h3>
                    <span className="text-xs text-gray-500">{new Date(a.created_at).toLocaleString()}</span>
                  </div>
                  <p className="text-gray-700 mt-2 whitespace-pre-wrap">{a.body}</p>
                  <p className="text-xs text-gray-500 mt-3">{a.first_name} {a.last_name}</p>
                </div>
              ))}
              {anuncios.length === 0 && (
              <EmptyState
                icon={IconAnnouncements({ className: "w-5 h-5 text-blue-700" })}
                title="Aún no hay anuncios"
                description="Vuelve más tarde para ver actualizaciones del curso."
              />
            )}
            </div>
          </div>
        )}

        {!loading && !error && tab === "material" && (
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-bold">Material</h2>
            <div className="mt-4 space-y-4">
              {materiales.map((m) => (
                <div key={m.id} className="border border-gray-100 rounded-xl p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-bold text-gray-900">{m.title}</h3>
                    <span className="text-xs text-gray-500">{new Date(m.created_at).toLocaleString()}</span>
                  </div>
                  {m.body && <p className="text-gray-700 mt-2 whitespace-pre-wrap">{m.body}</p>}
                  {m.file_url && (
                    <a className="text-blue-700 underline text-sm mt-2 inline-block" href={m.file_url} target="_blank" rel="noreferrer">
                      Descargar archivo
                    </a>
                  )}
                </div>
              ))}
              {materiales.length === 0 && (
              <EmptyState
                icon={IconMaterials({ className: "w-5 h-5 text-blue-700" })}
                title="Aún no hay materiales"
                description="Aquí verás archivos y enlaces compartidos por el maestro."
              />
            )}
            </div>
          </div>
        )}

        {!loading && !error && (tab === "tareas" || tab === "quizzes") && (
          <div className="space-y-4">
            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Sección</div>
                  <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">{tab === "quizzes" ? "Quizzes" : "Tareas"}</h2>
                  <div className="mt-2 text-sm text-gray-600 leading-relaxed max-w-2xl">{tab === "quizzes" ? "Selecciona un quiz para responder y ver tu puntaje." : "Revisa las tareas, abre una para ver el detalle y envía tu entrega desde el panel lateral."}</div>
                </div>
                {(tab === "quizzes" ? activeQuizId : activeAssignmentId) && (
                  <button
                    className="px-4 py-2.5 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                    onClick={() => { setActiveAssignmentId(null); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); setQuizSession(null); }}
                  >
                    Volver a la lista
                  </button>
                )}
              </div>
            </div>

    
            {!activeAssignmentId && !activeQuizId ? (
              <div className="grid grid-cols-1 gap-6">
                {tab !== "quizzes" && (
              <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">
                <div className="divide-y divide-gray-100">
                  {tareas.map((t) => (
                    <button
                      key={t.id}
                      className="w-full text-left p-5 hover:bg-gray-50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200"
                      onClick={() => { setActiveAssignmentId(t.id); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); }}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2"><div className="text-gray-900 font-extrabold tracking-tight truncate">{t.title}</div><span className="inline-flex items-center rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 px-2 py-0.5 text-[11px] font-extrabold">Tarea</span></div>
                          {t.description && <div className="mt-1 text-xs text-gray-600 line-clamp-2 whitespace-pre-wrap">{t.description}</div>}
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-xs text-gray-500">Puntos</div>
                          <div className="text-sm font-extrabold text-gray-900">{t.points ?? "-"}</div>
                        </div>
                      </div>
                    </button>
                  ))}
                  {tareas.length === 0 && (
                  <div className="p-6">
                    <EmptyState
                      icon={IconAssignments({ className: "w-5 h-5 text-blue-700" })}
                      title="Aún no hay tareas"
                      description="Cuando publiquen una tarea, podrás ver detalles y enviar tu entrega."
                      compact
                    />
                  </div>
                )}
                </div>
              </div>

                )}
                {tab === "quizzes" && (
                  <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">
                <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-gray-900">Quizzes</div>
                    <div className="mt-1 text-xs text-gray-600">Evaluaciones automáticas con calificación inmediata.</div>
                  </div>
                </div>
                <div className="divide-y divide-gray-100">
                  {quizzes.map((q) => {
                    const attempts = Number((q as any).my_attempts || 0);
                    const best = (q as any).my_best_score;
                    const max = (q as any).my_max_score;
                    return (
                      <button
                        key={q.id}
                        className="w-full text-left p-5 hover:bg-gray-50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200"
                        onClick={() => openQuiz(q.id)}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <div className="text-gray-900 font-extrabold tracking-tight truncate">{q.title}</div>
                              <span className="inline-flex items-center rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 px-2 py-0.5 text-[11px] font-extrabold">Quiz</span>
                            </div>
                            {q.description && <div className="mt-1 text-sm text-gray-600 line-clamp-2 whitespace-pre-wrap">{q.description}</div>}
                            {q.due_at && <div className="mt-1 text-xs text-gray-500">Cierra: {new Date(q.due_at).toLocaleString()}</div>}
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="text-xs text-gray-500">Puntos</div>
                            <div className="text-sm font-extrabold text-gray-900">{q.points ?? '-'} </div>

                            <div className="mt-2 text-xs text-gray-500">Intentos: {q.attempts_limit ? (attempts + '/' + q.attempts_limit) : (attempts + '/∞')}</div>
                            {best !== null && best !== undefined && max !== null && max !== undefined ? (
                              <div className="text-xs font-semibold text-gray-700">Mejor: {Number(best)} / {Number(max)}</div>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {quizzes.length === 0 && (
                  <div className="p-6">
                    <EmptyState
                      icon={IconQuiz({ className: "w-5 h-5 text-blue-700" })}
                      title="Aún no hay quizzes"
                      description="Cuando haya un quiz disponible, podrás responderlo desde aquí."
                      compact
                    />
                  </div>
                )}
                </div>
              </div>
                )}
              </div>
            ) : activeAssignmentId ? (
              <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)_380px] gap-6">
                <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-gray-100 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold text-gray-900">Tareas</div>
                      <div className="mt-1 text-xs text-gray-600">Selecciona una tarea para ver el detalle.</div>
                    </div>
                    <span className="inline-flex items-center rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 px-2.5 py-1 text-[11px] font-extrabold">Lista</span>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {tareas.map((t) => (
                      <button
                        key={t.id}
                        className={classNames(
                          "group w-full text-left p-5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200",
                          t.id === activeAssignmentId ? "bg-blue-50/60" : "hover:bg-gray-50"
                        )}
                        onClick={() => { setActiveAssignmentId(t.id); setActiveQuizId(null); setQuizDetail(null); setQuizResult(null); }}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex items-start gap-3">
                              <span className={classNames(
                                "mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-xl ring-1 transition",
                                t.id === activeAssignmentId ? "bg-blue-600 text-white ring-blue-600" : "bg-blue-50 text-blue-700 ring-blue-100 group-hover:bg-blue-100"
                              )}>
                                {IconAssignments({ className: "w-4 h-4" })}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <div className="min-w-0 truncate text-sm font-extrabold tracking-tight text-gray-900">{t.title}</div>
                                  {t.id === activeAssignmentId && <span className="inline-flex items-center rounded-full bg-blue-600 text-white px-2 py-0.5 text-[10px] font-extrabold">Activa</span>}
                                </div>
                                {t.description && <div className="mt-1 text-xs text-gray-600 line-clamp-2 whitespace-pre-wrap">{t.description}</div>}
                                {t.due_at && <div className="mt-1 text-[11px] text-gray-500">Entrega: {new Date(t.due_at).toLocaleString()}</div>}
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="text-[11px] text-gray-500">Puntos</div>
                            <div className="mt-1 inline-flex items-center rounded-full bg-gray-50 text-gray-900 ring-1 ring-gray-200 px-2.5 py-1 text-xs font-extrabold tabular-nums">{t.points ?? "-"}</div>
                          </div>
                        </div>
                      </button>
                    ))}
                    {tareas.length === 0 && (
                      <div className="p-6">
                        <EmptyState
                          icon={IconAssignments({ className: "w-5 h-5 text-blue-700" })}
                          title="Aún no hay tareas"
                          description="Cuando publiquen una tarea, podrás verla aquí y enviar tu entrega."
                          compact
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6 sm:p-7 min-w-0">
                  {(() => {
  const t = tareas.find((x) => x.id === activeAssignmentId);
  if (!t) {
    return (
      <EmptyState
        icon={IconAssignments({ className: "w-5 h-5 text-blue-700" })}
        title="No encontramos esta tarea"
        description="Es posible que haya sido actualizada o eliminada. Vuelve a la lista para seleccionar otra."
      />
    );
  }
  const ai = getAttemptInfo(activeAssignmentId);
  const intentosText = ai.unlimited ? "Ilimitados" : String(ai.remaining ?? 0);
  const rawDesc = String(t.description || "");
  const urls = Array.from(rawDesc.matchAll(/https?:\/\/[^\s]+/g)).map((m) => m[0].replace(/[),.]+$/, "")).filter((u, i, arr) => arr.indexOf(u) === i);
  const mainDesc = rawDesc.split(/\n\s*Recursos:\s*\n/i)[0].trimEnd();
  return (
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Detalle</div>
          <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900 max-w-2xl">{t.title}</h3>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-xs text-gray-500">Puntos</div>
          <div className="mt-0.5 text-lg font-extrabold text-gray-900 tabular-nums">{t.points ?? "-"}</div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 px-3 py-1 text-xs font-extrabold">
          {t.due_at ? <>Entrega: {new Date(t.due_at).toLocaleString()}</> : <>Sin fecha de entrega</>}
        </span>
        <span className="inline-flex items-center rounded-full bg-gray-50 text-gray-800 ring-1 ring-gray-200 px-3 py-1 text-xs font-extrabold">Intentos: {intentosText}</span>
      </div>
      <div className="mt-5 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-sm text-gray-700 whitespace-pre-wrap">
        {mainDesc ? mainDesc : "Esta tarea no tiene descripción."}
      </div>
      {urls.length > 0 && (
        <div className="mt-5 rounded-2xl bg-white ring-1 ring-gray-200 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm font-extrabold text-gray-900">Recursos</div>
            <span className="text-xs text-gray-500">{urls.length} enlace(s)</span>
          </div>
          <div className="mt-3 space-y-2">
            {urls.map((u) => {
              const isPdf = /\.pdf(\?|#|$)/i.test(u);
              return (
                <div key={u} className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-gray-800">{isPdf ? "PDF" : "Enlace"}</div>
                      <div className="mt-1 text-xs text-gray-600 break-all">{u}</div>
                    </div>
                    <a className="shrink-0 inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-white text-blue-700 font-extrabold ring-1 ring-blue-100 hover:bg-blue-50" href={u} target="_blank" rel="noreferrer">Abrir</a>
                  </div>
                  {isPdf && (
                    <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-gray-200 bg-white">
                      <iframe title="Vista previa PDF" src={u} className="w-full h-72" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
})()}
                </div>
                <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6 sm:p-7 min-w-0 lg:col-span-2 xl:col-span-1">
                  <div className="flex items-start justify-between gap-3">
  <div>
    <div className="text-sm font-extrabold text-gray-900">Enviar entrega</div>
    <div className="mt-1 text-xs text-gray-600">Elige el tipo de entrega y envía tu respuesta. Puedes reemplazarla si aún tienes intentos disponibles.</div>
  </div>
</div>
                  {!esAlumno ? (
                    <div className="mt-2 text-sm text-gray-600">Solo los alumnos pueden enviar entregas.</div>
                  ) : (
                    <>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-gray-900">Tipo:</span>
                        <select
                          className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 disabled:bg-gray-50"
                          value={getDraft(activeAssignmentId).mode}
                          disabled={getAttemptInfo(activeAssignmentId).locked || enviandoTareaId === activeAssignmentId || submissionLocked[activeAssignmentId]}
                          onChange={(e) => patchDraft(activeAssignmentId, { mode: e.target.value as DraftMode })}
                        >
                          <option value="texto">Texto</option>
                          <option value="enlace">Enlace</option>
                          <option value="archivo">Archivo</option>
                        </select>
                      </div>

                      {(() => {
                        const ai = getAttemptInfo(activeAssignmentId);
                        return (
                          <div className="mt-2">
                            <div className="text-xs text-gray-600">
                              {ai.unlimited
                                ? "Intentos: ilimitados"
                                : `Intentos: ${ai.used}/${ai.limit} (restantes ${ai.remaining})`}
                            </div>
                            {ai.locked && (
                              <div className="mt-3 rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-amber-900">
                                Ya alcanzaste el límite de intentos para esta tarea.
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {getDraft(activeAssignmentId).mode === "texto" && (
                        <textarea
                          className="w-full min-h-[120px] border border-gray-200 rounded-xl bg-white px-3 py-3 text-sm shadow-sm mt-3 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 disabled:bg-gray-50"
                          placeholder="Escribe tu entrega..."
                          value={getDraft(activeAssignmentId).text}
                          disabled={getAttemptInfo(activeAssignmentId).locked || enviandoTareaId === activeAssignmentId || submissionLocked[activeAssignmentId]}
                          onChange={(e) => patchDraft(activeAssignmentId, { text: e.target.value })}
                        />
                      )}

                      {getDraft(activeAssignmentId).mode === "enlace" && (
                        <div className="mt-3">
                          <input
                            type="url"
                            className="w-full border border-gray-200 rounded-xl bg-white px-3 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 disabled:bg-gray-50"
                            placeholder="Pega aqui el enlace (https://...)"
                            value={getDraft(activeAssignmentId).link}
                            disabled={getAttemptInfo(activeAssignmentId).locked || enviandoTareaId === activeAssignmentId || submissionLocked[activeAssignmentId]}
                            onChange={(e) => patchDraft(activeAssignmentId, { link: e.target.value })}
                          />
                          <p className="text-xs text-gray-500 mt-2">Ejemplo: Google Drive, OneDrive, Dropbox.</p>
                        </div>
                      )}

                      {getDraft(activeAssignmentId).mode === "archivo" && (
                        <div className="mt-3">
                          <div className="border-2 border-dashed border-gray-200 rounded-2xl p-4 bg-gray-50 transition-colors hover:border-blue-200">
                            <div className="font-extrabold text-gray-900">Subir archivo</div>
                            <div className="mt-1 text-xs text-gray-600">Subida local temporal. Luego migramos a S3 y guardamos la URL en file_url.</div>
                            <div className="mt-3 flex flex-col gap-2">
                              <label className={classNames("inline-flex items-center justify-center px-3 py-2 rounded-xl bg-white ring-1 ring-gray-200 text-gray-800 text-sm font-extrabold", getAttemptInfo(activeAssignmentId).locked || enviandoTareaId === activeAssignmentId ? "opacity-50 pointer-events-none" : "cursor-pointer hover:bg-gray-50")}>
                                Seleccionar archivo
                                <input
                                  type="file"
                                  className="hidden"
                                  disabled={getAttemptInfo(activeAssignmentId).locked || enviandoTareaId === activeAssignmentId || submissionLocked[activeAssignmentId]}
                                  onChange={(e) => {
                                    const f = e.target.files && e.target.files[0];
                                    patchDraft(activeAssignmentId, { fileName: f ? f.name : "", file: f ?? null });
                                  }}
                                />
                              </label>
                              <div className="flex items-center justify-between gap-3 text-xs text-gray-600">
                                <div className="min-w-0 truncate">
                                  {getDraft(activeAssignmentId).fileName ? `Seleccionado: ${getDraft(activeAssignmentId).fileName}` : "Ningún archivo seleccionado"}
                                </div>
                                {getDraft(activeAssignmentId).fileName && (
                                  <button
                                    type="button"
                                    disabled={getAttemptInfo(activeAssignmentId).locked || enviandoTareaId === activeAssignmentId || submissionLocked[activeAssignmentId]}
                                    className={classNames(
                                      "px-3 py-1.5 rounded-lg font-extrabold",
                                      getAttemptInfo(activeAssignmentId).locked || enviandoTareaId === activeAssignmentId
                                        ? "bg-gray-200 text-gray-500"
                                        : "bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50"
                                    )}
                                    onClick={() => patchDraft(activeAssignmentId, { fileName: "", file: null })}
                                  >
                                    Quitar
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          <input
                            type="url"
                            className="w-full border border-gray-200 rounded-xl p-3 text-sm mt-3"
                            placeholder="Enlace del archivo (opcional)"
                            value={getDraft(activeAssignmentId).link}
                            disabled={getAttemptInfo(activeAssignmentId).locked || enviandoTareaId === activeAssignmentId || submissionLocked[activeAssignmentId]}
                            onChange={(e) => patchDraft(activeAssignmentId, { link: e.target.value })}
                          />
                        </div>
                      )}

                      

                      {(() => {
                        const last = lastSubmissionPreview[activeAssignmentId];
                        if (!last) return null;
                        const url = last.file_url || "";
                        const isPdf = /\.pdf(\?|#|$)/i.test(url);
                        return (
                          <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                            <div className="flex items-center justify-between gap-3">
                              <div className="text-sm font-extrabold text-gray-900">Tu última entrega</div>
                              <div className="text-xs text-gray-500">{new Date(last.submittedAt).toLocaleString()}</div>
                            </div>
                            {last.content ? (
                              <div className="mt-3 rounded-xl bg-white ring-1 ring-gray-200 p-3 text-sm text-gray-800 whitespace-pre-wrap">{last.content}</div>
                            ) : null}
                            {last.file_url ? (
                              <div className="mt-3 space-y-3">
                                <div className="flex items-center justify-between gap-3">
                                  <div className="text-xs font-semibold text-gray-700">Enlace/archivo</div>
                                  <a className="text-xs font-extrabold text-blue-700 hover:text-blue-800 underline" href={last.file_url} target="_blank" rel="noreferrer">Abrir</a>
                                </div>
                                {isPdf ? (
                                  <div className="overflow-hidden rounded-xl ring-1 ring-gray-200 bg-white">
                                    <iframe title="Vista previa PDF" src={last.file_url} className="w-full h-64" />
                                  </div>
                                ) : (
                                  <div className="rounded-xl bg-white ring-1 ring-gray-200 p-3 text-sm text-gray-800 break-all">{last.file_url}</div>
                                )}
                              </div>
                            ) : null}
                          </div>
                        );
                      })()}

                      {draftErrors[activeAssignmentId] && draftErrors[activeAssignmentId].trim().length > 0 && (
                        <p className="text-sm text-red-700 mt-3">{draftErrors[activeAssignmentId]}</p>
                      )}
                      {(() => {
                        const ai = getAttemptInfo(activeAssignmentId);
                        const busy = enviandoTareaId === activeAssignmentId;
                        const postLocked = Boolean(submissionLocked[activeAssignmentId]);

                        if (postLocked) {
                          const canRetry = !ai.locked && (ai.unlimited || Number(ai.remaining ?? 0) > 0);

                          return (
                            <div className="mt-4 space-y-3">
                              <div className="rounded-xl bg-emerald-50 ring-1 ring-emerald-200 p-3 text-sm text-emerald-900">
                                Entrega enviada. Si necesitas reemplazarla, usa "Intentar nuevamente".
                              </div>

                              <button
                                type="button"
                                className="w-full px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50"
                                disabled={busy || !canRetry}
                                onClick={() => {
                                  setSubmissionLocked((prev) => ({ ...prev, [activeAssignmentId]: false }));
                                  clearDraft(activeAssignmentId);
                                  toast({
                                    title: "Nuevo intento habilitado",
                                    description: "Puedes enviar una nueva entrega. El intento se descuenta al enviar.",
                                    variant: "info",
                                  });
                                }}
                              >
                                {busy ? "Procesando..." : canRetry ? "Intentar nuevamente" : "Sin intentos restantes"}
                              </button>
                            </div>
                          );
                        }

                        return (
                          <button
                            className="mt-4 w-full px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-50"
                            disabled={busy || ai.locked}
                            onClick={() => enviarEntrega(activeAssignmentId)}
                          >
                            {busy ? "Enviando..." : "Enviar entrega"}
                          </button>
                        );
                      })()}
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
                <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">
                  {quizDetail ? (
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Detalle de quiz</div>
                          <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">{quizDetail.quiz.title}</h3>
                          {quizDetail.quiz.due_at && (
                            <div className="mt-2 text-sm text-gray-600">Cierra: {new Date(quizDetail.quiz.due_at).toLocaleString()}</div>
                          )}
                          {quizSession ? (
                            <div className={classNames(
                              "mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-extrabold ring-1",
                              quizSession.expired ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-blue-50 text-blue-700 ring-blue-100"
                            )}>
                              <span>Tiempo restante:</span>
                              <span className="tabular-nums">{formatRemaining(quizSession.remainingSeconds)}</span>
                            </div>
                          ) : null}
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-gray-500">Puntos</div>
                          <div className="text-lg font-extrabold text-gray-900">{quizDetail.quiz.points ?? "-"}</div>
                        </div>
                      </div>

                      {quizDetail.quiz.description && (
                        <div className="mt-4 text-sm text-gray-700 whitespace-pre-wrap">{quizDetail.quiz.description}</div>
                      )}

                      <div className="mt-6 space-y-5">
                        {(quizDetail.questions || []).map((q, idx) => {
                          const opts = (quizDetail.options || []).filter((o) => o.question_id === q.id);
                          const a = quizAnswers[q.id] || {};
                          return (
                            <div key={q.id} className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-xs text-gray-500">Pregunta {idx + 1}</div>
                                  <div className="mt-1 text-sm font-extrabold text-gray-900 whitespace-pre-wrap">{q.prompt}</div>
                                </div>
                                <div className="shrink-0 text-right">
                                  <div className="text-xs text-gray-500">Puntos</div>
                                  <div className="text-sm font-extrabold text-gray-900">{q.points ?? 1}</div>
                                </div>
                              </div>

                              {q.qtype === "true_false" && (
                                <div className="mt-4 flex gap-2">
                                  {[{ v: 1, t: "Verdadero" }, { v: 0, t: "Falso" }].map((x) => (
                                    <button
                                      key={x.v}
                                      type="button"
                                      className={classNames(
                                        "px-4 py-2 rounded-xl font-extrabold ring-1 transition",
                                        a.answer_bool === x.v ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-gray-900 ring-gray-200 hover:bg-gray-50"
                                      )}
                                      onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: { ...a, answer_bool: x.v } }))}
                                    >
                                      {x.t}
                                    </button>
                                  ))}
                                </div>
                              )}

                              {q.qtype === "multiple_choice" && (
                                <div className="mt-4 space-y-2">
                                  {opts.map((o) => (
                                    <label key={o.id} className="flex items-center gap-3 rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                                      <input
                                        type="radio"
                                        name={"q-" + q.id}
                                        checked={Number(a.selected_option_id) === Number(o.id)}
                                        onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: { ...a, selected_option_id: o.id } }))}
                                      />
                                      <div className="text-sm text-gray-800">{o.opt_text}</div>
                                    </label>
                                  ))}
                                </div>
                              )}

                              {q.qtype === "short_answer" && (
                                <div className="mt-4">
                                  <input
                                    type="text"
                                    className="w-full border border-gray-200 rounded-xl p-3 text-sm"
                                    placeholder="Escribe tu respuesta..."
                                    value={a.answer_text || ""}
                                    onChange={(e) => setQuizAnswers((prev) => ({ ...prev, [q.id]: { ...a, answer_text: e.target.value } }))}
                                  />
                                  <div className="mt-2 text-xs text-gray-500">Se valida por similitud (no importa mayúsculas/minúsculas).</div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {quizSession?.expired ? (
                        <div className="mt-6 rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-4">
                          <div className="text-sm font-extrabold text-rose-900">El tiempo ha finalizado</div>
                          <div className="mt-1 text-sm text-rose-900/90">El quiz se bloqueó automáticamente. Si tienes intentos disponibles, puedes intentar nuevamente.</div>
                        </div>
                      ) : null}

                      {quizResult ? (
                        <div className="mt-6 rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-4">
                          <div className="text-sm font-extrabold text-emerald-900">Resultado</div>
                          <div className="mt-1 text-sm text-emerald-900">Puntaje: {quizResult.score} / {quizResult.maxScore}</div>
                          <div className="mt-1 text-xs text-emerald-900/80">
                            {quizResult.attemptsLeft === null ? "Intentos: ilimitados" : "Intentos restantes: " + quizResult.attemptsLeft}
                          </div>
                        </div>
                      ) : null}

                      <div className="mt-6 flex flex-col sm:flex-row gap-2 sm:justify-end">
                        {quizResult && (quizResult.attemptsLeft === null || Number(quizResult.attemptsLeft) > 0) ? (
                          <button
                            type="button"
                            className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
                            disabled={sendingQuiz}
                            onClick={() => { setQuizAnswers({}); setQuizResult(null); toast({ title: "Nuevo intento", description: "Puedes responder y enviar nuevamente.", variant: "info" }); }}
                          >
                            Intentar nuevamente
                          </button>
                        ) : null}

                        <button
                          type="button"
                          className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-50"
                          disabled={sendingQuiz || Boolean(quizResult) || Boolean(quizSession?.expired)}
                          onClick={submitQuizNow}
                        >
                          {sendingQuiz ? "Enviando..." : quizResult ? "Enviado" : "Enviar quiz"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-600">Cargando quiz...</div>
                  )}
                </div>

                <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">
                  <div className="text-sm font-extrabold text-gray-900">Consejos</div>
                  <div className="mt-2 text-sm text-gray-600">Responde con calma. Si te equivocas, puedes intentar de nuevo si hay intentos disponibles.</div>
                  <div className="mt-4 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-xs text-gray-600">La calificación es automática y se basa en la respuesta del maestro.</div>
                </div>
              </div>
            )}
          </div>
        )}
        {!loading && !error && esAlumno && tab === "calificaciones" && (
  <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6 sm:p-7">
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Rendimiento</div>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">Calificaciones</h2>
        <div className="mt-2 text-sm text-gray-600 max-w-3xl">Consulta tus notas por actividad y el promedio del curso (calculado sobre 100).</div>
      </div>
    </div>

    {(() => {
      const max = calificaciones.reduce((acc, g) => acc + (Number.isFinite(Number(g.points)) ? Number(g.points) : 0), 0);
      const earned = calificaciones.reduce((acc, g) => acc + (Number.isFinite(Number(g.score)) ? Number(g.score) : 0), 0);
      const pct = max > 0 ? (earned / max) * 100 : 0;
      const pctRounded = Math.round(pct * 10) / 10;
      const graded = calificaciones.filter((g) => g.score !== null && g.score !== undefined).length;
      const att = attendanceSummary;
      const attScore = att?.score_pct ?? 100;
      return (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Puntos acumulados</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <div className="text-3xl font-extrabold text-gray-900 tabular-nums">{earned.toFixed(2)}</div>
                  <div className="text-sm font-semibold text-gray-600">/ {max.toFixed(2)}</div>
                </div>
                
              </div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white ring-1 ring-gray-200">{IconGrades({ className: "w-5 h-5 text-blue-700" })}</span>
            </div>
          </div>

          <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Nota (sobre 100)</div>
                <div className="mt-1 text-3xl font-extrabold text-gray-900 tabular-nums">{max > 0 ? pctRounded : "-"}</div>
                <div className="mt-3">
                  <ProgressBar value={pctRounded} className="h-2.5 bg-gray-200" />
                </div>
                
              </div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white ring-1 ring-gray-200">
                <span className="text-sm font-extrabold text-blue-700">100</span>
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Estado</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white text-gray-900 ring-1 ring-gray-200 px-3 py-1 text-xs font-extrabold">Actividades: {calificaciones.length}</span>
              <span className="inline-flex items-center rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 px-3 py-1 text-xs font-extrabold">Calificadas: {graded}</span>
            </div>
            
          </div>

          <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Asistencia</div>
            <div className="mt-1 text-3xl font-extrabold text-gray-900 tabular-nums">{String(attScore) + "%"}</div>
            <div className="mt-3">
              <ProgressBar value={attScore} className="h-2.5 bg-gray-200" />
            </div>
            
          </div>
        </div>
      );
    })()}

    <div className="mt-6 rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50">
            <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500 border-b border-gray-100">
              <th className="px-4 py-3">Actividad</th>
              <th className="px-4 py-3 text-right">Puntos</th>
              <th className="px-4 py-3 text-right">Nota</th>
              <th className="px-4 py-3">Retroalimentación</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {calificaciones.map((g) => {
              const maxPts = Number.isFinite(Number(g.points)) ? Number(g.points) : null;
              const score = Number.isFinite(Number(g.score)) ? Number(g.score) : null;
              const hasSubmission = Boolean(g.submission_id) || Boolean(g.submitted_at);
              const status = score !== null ? "calificado" : hasSubmission ? "pendiente" : "sin_entrega";
              const statusLabel = status === "calificado" ? "Calificado" : status === "pendiente" ? "Pendiente" : "Sin entrega";
              const statusClass =
                status === "calificado"
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : status === "pendiente"
                    ? "bg-amber-50 text-amber-800 ring-amber-200"
                    : "bg-gray-50 text-gray-700 ring-gray-200";

              return (
                <tr key={g.assignment_id} className="hover:bg-gray-50/70 transition-colors">
                  <td className="px-4 py-4">
                    <div className="min-w-0">
                      <div className="font-extrabold text-gray-900 truncate">{g.title}</div>
                      <div className="mt-1">
                        <span className={classNames("inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-extrabold ring-1", statusClass)}>
                          {statusLabel}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <span className="inline-flex items-center rounded-full bg-white text-gray-900 ring-1 ring-gray-200 px-3 py-1 text-xs font-extrabold tabular-nums">
                      {maxPts !== null ? maxPts.toFixed(2) : "-"}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-right">
                    {score !== null ? (
                      <div className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 px-3 py-1 text-xs font-extrabold tabular-nums">
                          {score.toFixed(2)}
                        </span>
                        {maxPts !== null ? <span className="text-xs font-semibold text-gray-500">/ {maxPts.toFixed(2)}</span> : null}
                      </div>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-gray-50 text-gray-700 ring-1 ring-gray-200 px-3 py-1 text-xs font-extrabold">-</span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    {g.feedback ? (
                      <div className="rounded-xl bg-white ring-1 ring-gray-200 p-3 text-sm text-gray-700 whitespace-pre-wrap">{g.feedback}</div>
                    ) : (
                      <div className="text-sm text-gray-500">Sin retroalimentación</div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {calificaciones.length === 0 && (
        <div className="p-6 bg-white">
          <EmptyState
            icon={IconGrades({ className: "w-5 h-5 text-blue-700" })}
            title="Aún no hay calificaciones"
            description="Cuando el maestro califique tus entregas, aparecerán aquí."
            compact
          />
        </div>
      )}
    </div>
  </div>
)}

{!loading && !error && tab === "foros" && (
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6">
            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">
              <h2 className="text-xl font-bold">Foros</h2>
              <div className="mt-4 space-y-2">
                {temas.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTemaId(t.id)}
                    className={classNames(
                      "w-full text-left border rounded-xl p-3",
                      temaId === t.id ? "border-blue-600" : "border-gray-100"
                    )}
                  >
                    <div className="font-semibold text-gray-900">{t.title}</div>
                    <div className="text-xs text-gray-500">{t.first_name} {t.last_name}</div>
                  </button>
                ))}
                {temas.length === 0 && (
                <EmptyState
                  icon={IconDiscussions({ className: "w-5 h-5 text-blue-700" })}
                  title="Aún no hay temas"
                  description="Participa cuando el maestro o tus compañeros creen un tema."
                  compact
                />
              )}
              </div>

              {!esAlumno && (
              <div className="mt-6 pt-4 border-t">
                <div className="font-semibold text-gray-900">Nuevo tema</div>
                <input className="w-full border rounded p-2 text-sm mt-2" placeholder="Titulo" value={nuevoTemaTitulo} onChange={(e) => setNuevoTemaTitulo(e.target.value)} />
                <textarea className="w-full border rounded p-2 text-sm mt-2" placeholder="Descripcion" value={nuevoTemaBody} onChange={(e) => setNuevoTemaBody(e.target.value)} />
                <button disabled={creatingTema} className={classNames("mt-2 px-4 py-2 rounded-lg font-extrabold", creatingTema ? "bg-gray-200 text-gray-500" : "bg-gray-900 text-white hover:bg-black")} onClick={crearTema}>{creatingTema ? "Creando..." : "Crear"}</button>
              </div>
              )}
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6">
              <h2 className="text-xl font-bold">Respuestas</h2>
              {!temaId && (
                <div className="mt-3">
                  <EmptyState
                    icon={IconDiscussions({ className: "w-5 h-5 text-blue-700" })}
                    title="Selecciona un tema"
                    description="Elige un tema para ver respuestas y participar."
                    compact
                  />
                </div>
              )}

              {temaId && (
                <>
                  <div className="mt-4 space-y-3">
                    {posts.map((p) => (
                      <div key={p.id} className="border border-gray-100 rounded-xl p-3">
                        <div className="text-xs text-gray-500">
                          {p.first_name} {p.last_name} · {new Date(p.created_at).toLocaleString()}
                        </div>
                        <div className="text-gray-800 whitespace-pre-wrap mt-1">{p.body}</div>
                      </div>
                    ))}
                    {posts.length === 0 && (
                    <EmptyState
                      icon={IconDiscussions({ className: "w-5 h-5 text-blue-700" })}
                      title="Sin respuestas por ahora"
                      description="Sé el primero en responder."
                      compact
                    />
                  )}
                  </div>

                  <div className="mt-6 pt-4 border-t">
                    <textarea className="w-full border rounded p-2 text-sm" placeholder="Escribe una respuesta..." value={nuevoPostBody} onChange={(e) => setNuevoPostBody(e.target.value)} />
                     <button disabled={postingForo} className={classNames("mt-2 px-4 py-2 rounded-lg font-extrabold", postingForo ? "bg-gray-200 text-gray-500" : "bg-blue-600 text-white hover:bg-blue-700")} onClick={crearPost}>{postingForo ? "Enviando..." : "Responder"}</button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        
        {!loading && !error && tab === "sala" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 overflow-hidden">
              <div className="p-6 border-b border-gray-100">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Sala en vivo</div>
                <div className="mt-1 text-xl font-extrabold text-gray-900">Videollamada del curso</div>
                <div className="mt-2 text-sm text-gray-600">Puedes unirte desde aqui. Si tu navegador lo bloquea, abre en una pestaña nueva.</div>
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
                <div className="text-sm font-extrabold text-gray-900">Acceso rapido</div>
                <div className="mt-2 text-sm text-gray-600">Comparte este enlace con tu clase.</div>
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
                <div className="text-sm font-extrabold text-gray-900">Recomendaciones</div>
                <div className="mt-2 text-sm text-gray-600">Usa audifonos y una buena conexion para mejor calidad.</div>
              </div>
            </div>
          </div>
        )}{!loading && !error && tab === "configuracion" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Configuracion</div>
              <div className="mt-1 text-xl font-extrabold text-gray-900">Preferencias del curso</div>
              <div className="mt-2 text-sm text-gray-600">Aqui podras cambiar notificaciones, recordatorios y acceso en el futuro.</div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                  <div className="text-sm font-extrabold text-gray-900">Notificaciones</div>
                  <div className="mt-1 text-sm text-gray-600">Recibe avisos de anuncios y tareas.</div>
                  <div className="mt-4 flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" defaultChecked />
                    <div className="text-sm font-semibold text-gray-800">Activadas</div>
                  </div>
                </div>

                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                  <div className="text-sm font-extrabold text-gray-900">Privacidad</div>
                  <div className="mt-1 text-sm text-gray-600">Tu actividad es visible para el maestro del curso.</div>
                  <div className="mt-4">
                    <Badge tone="gray">Solo curso</Badge>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                <div className="text-sm font-extrabold text-gray-900">Ayuda</div>
                <div className="mt-2 text-sm text-gray-600">Si tienes problemas para subir archivos, intenta con enlace (Drive/OneDrive/Dropbox).</div>
              </div>

              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
                <div className="text-sm font-extrabold text-gray-900">Estado</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge tone="blue">En curso</Badge>
                  {esAlumno ? <Badge tone="green">Alumno</Badge> : <Badge tone="gray">Invitado</Badge>}
                </div>
              </div>
            </div>
          </div>
        )}
        </CourseLayout>
  );
}




































