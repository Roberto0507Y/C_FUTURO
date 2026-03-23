import fs from 'fs';

const p = 'client/src/pages/TeacherCourseRoomPage.tsx';
let s = fs.readFileSync(p, 'utf8');

if (!s.includes('type Quiz =')) {
  const anchor = 'type Assignment = { id: number; title: string; description?: string | null; due_at?: string | null; points?: number | null; attempts_limit?: number | null };';
  const idx = s.indexOf(anchor);
  if (idx === -1) {
    console.error('type Assignment anchor not found');
    process.exit(1);
  }
  const insertAt = idx + anchor.length;
  const types = `\n\ntype Quiz = { id: number; title: string; description?: string | null; due_at?: string | null; points?: number | null; attempts_limit?: number | null };\n\ntype QuizQuestionDraft = {\n  id: string;\n  qtype: \"short_answer\" | \"true_false\" | \"multiple_choice\";\n  prompt: string;\n  points: string;\n  correct_text: string;\n  correct_bool: boolean;\n  options: Array<{ id: string; text: string; is_correct: boolean }>;\n};\n\ntype QuizSubmissionRow = {\n  student_id: number;\n  first_name: string;\n  last_name: string;\n  email: string;\n  submitted_at: string | null;\n  score: number | null;\n  max_score: number | null;\n};\n`;
  s = s.slice(0, insertAt) + types + s.slice(insertAt);
}

if (!s.includes('const [quizzes, setQuizzes]')) {
  s = s.replace(
    '  const [assignments, setAssignments] = useState<Assignment[]>([]);\n',
    '  const [assignments, setAssignments] = useState<Assignment[]>([]);\n  const [quizzes, setQuizzes] = useState<Quiz[]>([]);\n'
  );
}

if (!s.includes('const [newQuiz, setNewQuiz]')) {
  const anchor = '  const [newAssignment, setNewAssignment] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });';
  const idx = s.indexOf(anchor);
  if (idx === -1) {
    console.error('newAssignment state anchor not found');
    process.exit(1);
  }
  const insertAt = idx + anchor.length;
  const states = `\n  const [newQuiz, setNewQuiz] = useState({ title: \"\", description: \"\", due_at: \"\", points: \"\", attempts_limit: \"ilimitado\" });\n  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionDraft[]>(() => {\n    const qid = \"q_\" + Date.now();\n    return [{ id: qid, qtype: \"true_false\", prompt: \"\", points: \"\", correct_text: \"\", correct_bool: true, options: [] }];\n  });\n  const [creatingQuiz, setCreatingQuiz] = useState(false);\n  const [quizResultsId, setQuizResultsId] = useState<number | null>(null);\n  const [quizResults, setQuizResults] = useState<QuizSubmissionRow[]>([]);\n  const [quizResultsLoading, setQuizResultsLoading] = useState(false);\n`;
  s = s.slice(0, insertAt) + states + s.slice(insertAt);
}

fs.writeFileSync(p, s, 'utf8');
console.log('patched types/states', p);
