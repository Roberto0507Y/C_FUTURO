import fs from 'fs';

const p = 'client/src/pages/TeacherCourseRoomPage.tsx';
let s = fs.readFileSync(p, 'utf8');

// Types
if (!s.includes('type Quiz =')) {
  const anchor = 'type Assignment = { id: number; title: string; description?: string | null; due_at?: string | null; points?: number | null; attempts_limit?: number | null };';
  const idx = s.indexOf(anchor);
  if (idx === -1) throw new Error('type Assignment anchor not found');
  const insertAt = idx + anchor.length;
  const types = `\n\ntype Quiz = { id: number; title: string; description?: string | null; due_at?: string | null; points?: number | null; attempts_limit?: number | null };\n\ntype QuizQuestionDraft = {\n  id: string;\n  qtype: \"short_answer\" | \"true_false\" | \"multiple_choice\";\n  prompt: string;\n  points: string;\n  correct_text: string;\n  correct_bool: boolean;\n  options: Array<{ id: string; text: string; is_correct: boolean }>;\n};\n\ntype QuizSubmissionRow = {\n  student_id: number;\n  first_name: string;\n  last_name: string;\n  email: string;\n  submitted_at: string | null;\n  score: number | null;\n  max_score: number | null;\n};\n`;
  s = s.slice(0, insertAt) + types + s.slice(insertAt);
}

// quizzes state
if (!s.includes('useState<Quiz[]>') && !s.includes('useState<Quiz[]>([')) {
  const anchor = 'const [assignments, setAssignments] = useState<Assignment[]>([]);';
  const idx = s.indexOf(anchor);
  if (idx === -1) throw new Error('assignments state anchor not found');
  const insertAt = idx + anchor.length;
  s = s.slice(0, insertAt) + '\n  const [quizzes, setQuizzes] = useState<Quiz[]>([]);' + s.slice(insertAt);
}

// Draft quiz states
if (!s.includes('const [newQuiz, setNewQuiz]')) {
  const anchor = 'const [newAssignment, setNewAssignment] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });';
  const idx = s.indexOf(anchor);
  if (idx === -1) throw new Error('newAssignment state anchor not found');
  const insertAt = idx + anchor.length;
  const states = `\n  const [newQuiz, setNewQuiz] = useState({ title: \"\", description: \"\", due_at: \"\", points: \"\", attempts_limit: \"ilimitado\" });\n  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionDraft[]>(() => {\n    const qid = \"q_\" + Date.now();\n    return [{ id: qid, qtype: \"true_false\", prompt: \"\", points: \"\", correct_text: \"\", correct_bool: true, options: [] }];\n  });\n  const [creatingQuiz, setCreatingQuiz] = useState(false);\n  const [quizResultsId, setQuizResultsId] = useState<number | null>(null);\n  const [quizResults, setQuizResults] = useState<QuizSubmissionRow[]>([]);\n  const [quizResultsLoading, setQuizResultsLoading] = useState(false);\n`;
  s = s.slice(0, insertAt) + states + s.slice(insertAt);
}

// refresh: add quizzes fetch
if (!s.includes('/quizzes`)') && !s.includes('/quizzes"') && !s.includes('/quizzes`,')) {
  // no-op
}

if (!s.includes('apiRequest(`/api/courses/${courseId}/quizzes`)') && !s.includes('/api/courses/${courseId}/quizzes')) {
  // patch Promise.all block
  s = s.replace(
    'const [rinfo, a, m, asg, d] = await Promise.all([',
    'const [rinfo, a, m, asg, qz, d] = await Promise.all(['
  );

  s = s.replace(
    'apiRequest(`/api/courses/${courseId}/assignments`),\n        apiRequest(`/api/courses/${courseId}/discussions`),',
    'apiRequest(`/api/courses/${courseId}/assignments`),\n        apiRequest(`/api/courses/${courseId}/quizzes`),\n        apiRequest(`/api/courses/${courseId}/discussions`),'
  );

  s = s.replace(
    'setAssignments(Array.isArray(asg.data) ? (asg.data as Assignment[]) : []);\n      setTopics(Array.isArray(d.data) ? (d.data as Topic[]) : []);',
    'setAssignments(Array.isArray(asg.data) ? (asg.data as Assignment[]) : []);\n      setQuizzes(Array.isArray((qz as any).data) ? (((qz as any).data) as Quiz[]) : []);\n      setTopics(Array.isArray(d.data) ? (d.data as Topic[]) : []);'
  );
}

fs.writeFileSync(p, s, 'utf8');
console.log('fixed integrations', p);
