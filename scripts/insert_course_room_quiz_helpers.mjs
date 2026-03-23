import fs from 'fs';
const p = 'client/src/pages/CourseRoomPage.tsx';
let s = fs.readFileSync(p, 'utf8');

if (s.includes('const openQuiz = async') && s.includes('const submitQuizNow = async')) {
  console.log('helpers already present');
  process.exit(0);
}

const anchor = 'const submittingRef = useRef<Set<number>>(new Set());';
const idx = s.indexOf(anchor);
if (idx === -1) {
  console.error('anchor not found');
  process.exit(1);
}

const insertAt = idx + anchor.length;

const block = `

  const openQuiz = async (quizId: number) => {
    try {
      const res = await apiRequest("/api/quizzes/" + quizId);
      const data = (res as any).data as any;
      setQuizDetail(data);
      setActiveQuizId(quizId);
      setActiveAssignmentId(null);
      setQuizAnswers({});
      setQuizResult(null);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        toast({ title: "No se pudo abrir el quiz", description: body?.message || "Error", variant: "error" });
      } else {
        toast({ title: "No se pudo abrir el quiz", description: "Error", variant: "error" });
      }
    }
  };

  const submitQuizNow = async () => {
    if (!activeQuizId || !quizDetail) return;
    if (sendingQuiz) return;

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
`;

s = s.slice(0, insertAt) + block + s.slice(insertAt);
fs.writeFileSync(p, s, 'utf8');
console.log('inserted helpers', p);
