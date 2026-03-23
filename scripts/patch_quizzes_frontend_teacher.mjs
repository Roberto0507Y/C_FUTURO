import fs from 'fs';

const file = 'client/src/pages/TeacherCourseRoomPage.tsx';
let s = fs.readFileSync(file, 'utf8');

if (s.includes('type Quiz =') || s.includes('Crear quiz')) {
  console.log('teacher quiz ui already patched');
  process.exit(0);
}

// Types
s = s.replace(
  'type Assignment = { id: number; title: string; description?: string | null; due_at?: string | null; points?: number | null; attempts_limit?: number | null };\n\n',
  'type Assignment = { id: number; title: string; description?: string | null; due_at?: string | null; points?: number | null; attempts_limit?: number | null };\n\n' +
    'type Quiz = { id: number; title: string; description?: string | null; due_at?: string | null; points?: number | null; attempts_limit?: number | null };\n' +
    'type QuizQuestionDraft = {\n' +
    '  id: string;\n' +
    '  qtype: "short_answer" | "true_false" | "multiple_choice";\n' +
    '  prompt: string;\n' +
    '  points: string;\n' +
    '  correct_text: string;\n' +
    '  correct_bool: boolean;\n' +
    '  options: Array<{ id: string; text: string; is_correct: boolean }>;\n' +
    '};\n\n' +
    'type QuizSubmissionRow = {\n' +
    '  student_id: number;\n' +
    '  first_name: string;\n' +
    '  last_name: string;\n' +
    '  email: string;\n' +
    '  submitted_at: string | null;\n' +
    '  score: number | null;\n' +
    '  max_score: number | null;\n' +
    '};\n\n'
);

// State
s = s.replace(
  '  const [assignments, setAssignments] = useState<Assignment[]>([]);\n',
  '  const [assignments, setAssignments] = useState<Assignment[]>([]);\n' +
    '  const [quizzes, setQuizzes] = useState<Quiz[]>([]);\n'
);

s = s.replace(
  '  const [newAssignment, setNewAssignment] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });\n',
  '  const [newAssignment, setNewAssignment] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });\n' +
    '  const [newQuiz, setNewQuiz] = useState({ title: "", description: "", due_at: "", points: "", attempts_limit: "ilimitado" });\n' +
    '  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionDraft[]>(() => {\n' +
    '    const qid = "q_" + Date.now();\n' +
    '    return [{ id: qid, qtype: "true_false", prompt: "", points: "", correct_text: "", correct_bool: true, options: [] }];\n' +
    '  });\n' +
    '  const [creatingQuiz, setCreatingQuiz] = useState(false);\n' +
    '  const [quizResultsId, setQuizResultsId] = useState<number | null>(null);\n' +
    '  const [quizResults, setQuizResults] = useState<QuizSubmissionRow[]>([]);\n' +
    '  const [quizResultsLoading, setQuizResultsLoading] = useState(false);\n'
);

// refresh
s = s.replace(
  '      const [rinfo, a, m, asg, d] = await Promise.all([\n',
  '      const [rinfo, a, m, asg, qz, d] = await Promise.all([\n'
);

s = s.replace(
  '        apiRequest(`/api/courses/${courseId}/assignments`),\n',
  '        apiRequest(`/api/courses/${courseId}/assignments`),\n' +
    '        apiRequest(`/api/courses/${courseId}/quizzes`),\n'
);

s = s.replace(
  '      setAssignments(Array.isArray(asg.data) ? (asg.data as Assignment[]) : []);\n',
  '      setAssignments(Array.isArray(asg.data) ? (asg.data as Assignment[]) : []);\n' +
    '      setQuizzes(Array.isArray((qz as any).data) ? (((qz as any).data) as Quiz[]) : []);\n'
);

// Helpers insert before grade()
const gradeAnchor = '  const grade = async (submissionId: number, score: string, feedback: string) => {';
const gi = s.indexOf(gradeAnchor);
if (gi === -1) {
  console.error('grade anchor not found');
  process.exit(1);
}

const helpers = fs.readFileSync('scripts/_teacher_quiz_helpers_snippet.txt','utf8');

s = s.slice(0, gi) + helpers + '\n' + s.slice(gi);

// UI insert before Listado Tareas card in tareas tab
const listTasksMarker = '<h3 className="mt-1 text-xl font-extrabold text-gray-900">Tareas</h3>';
const listPos = s.indexOf(listTasksMarker);
const listCardStart = s.lastIndexOf('<div className="mt-8 rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">', listPos);
if (listCardStart === -1) {
  console.error('could not find insertion point for quiz UI');
  process.exit(1);
}

const quizUi = fs.readFileSync('scripts/_teacher_quiz_ui_snippet.txt','utf8');

s = s.slice(0, listCardStart) + quizUi + s.slice(listCardStart);

fs.writeFileSync(file, s, 'utf8');
console.log('patched', file);
