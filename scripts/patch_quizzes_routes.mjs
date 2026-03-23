import fs from "fs";

const file = "src/routes/lms.routes.js";
let s = fs.readFileSync(file, "utf8");

if (s.includes("listQuizzes") || s.includes("/courses/:courseId/quizzes")) {
  console.log("quiz routes already present");
  process.exit(0);
}

// Add imports
s = s.replace(
  /markNotificationRead,\s*\n\s*\}\s+from\s+"\.\.\/controllers\/lms\.controller\.js";/m,
  (m) => m.replace(
    /markNotificationRead,\s*\n\s*\}/m,
    "markNotificationRead,\n  listQuizzes,\n  createQuiz,\n  getQuizDetail,\n  submitQuiz,\n  listQuizSubmissions,\n}"
  )
);

// Insert routes before Discussions
const marker = "// Discussions";
if (!s.includes(marker)) {
  console.error("marker not found");
  process.exit(1);
}

const routes = `

// Quizzes
router.get(
  "/courses/:courseId/quizzes",
  verifyToken,
  requireTeacherOrEnrolled,
  listQuizzes
);
router.post(
  "/courses/:courseId/quizzes",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  createQuiz
);
router.get(
  "/quizzes/:quizId",
  verifyToken,
  getQuizDetail
);
router.post(
  "/quizzes/:quizId/submissions",
  verifyToken,
  authorizeRoles("alumno", "student"),
  submitQuiz
);
router.get(
  "/quizzes/:quizId/submissions",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  listQuizSubmissions
);
`;

s = s.replace(marker, routes + "\n" + marker);
fs.writeFileSync(file, s, "utf8");
console.log("patched", file);
