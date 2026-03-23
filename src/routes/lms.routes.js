import { Router } from "express";
import { verifyToken } from "../middlewares/auth.js";
import { authorizeRoles } from "../middlewares/roles.js";
import { createKeyRateLimiter } from "../middlewares/rateLimit.js";
import {
  listAnnouncements,
  createAnnouncement,
  listMaterials,
  createMaterial,
  listAssignments,
  createAssignment,
  updateAssignment,
  createSubmission,
  getMySubmissionForAssignment,
  listSubmissionsForAssignment,
  gradeSubmission,
  listMySubmissionAttemptsForCourse,
  listMyGradesForCourse,
  getMyAttendanceForCourse,
  listDiscussionTopics,
  createDiscussionTopic,
  listDiscussionPosts,
  createDiscussionPost,
  getAttendanceForCourse,
  saveAttendanceForCourse,
  exportAttendanceForCourse,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  listQuizzes,
  createQuiz,
  getQuizDetail,
  startQuizAttempt,
  submitQuiz,
  listQuizSubmissions,
} from "../controllers/lms.controller.js";
import {
  requireTeacherOwnsCourse,
  requireTeacherOrEnrolled,
} from "../middlewares/courseAccess.js";

const router = Router();

const notificationsLimiter = createKeyRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: "Demasiadas solicitudes de notificaciones. Intenta de nuevo en un momento.",
  keyFn: (req) => `notif:user:${req.user?.id || "unknown"}`,
});

// Announcements
router.get(
  "/courses/:courseId/announcements",
  verifyToken,
  requireTeacherOrEnrolled,
  listAnnouncements
);
router.post(
  "/courses/:courseId/announcements",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  createAnnouncement
);

// Materials
router.get(
  "/courses/:courseId/materials",
  verifyToken,
  requireTeacherOrEnrolled,
  listMaterials
);
router.post(
  "/courses/:courseId/materials",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  createMaterial
);

// Assignments
router.get(
  "/courses/:courseId/assignments",
  verifyToken,
  requireTeacherOrEnrolled,
  listAssignments
);
router.post(
  "/courses/:courseId/assignments",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  createAssignment
);
router.put(
  "/assignments/:assignmentId",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  updateAssignment
);

// Student submits
router.post(
  "/assignments/:assignmentId/submissions",
  verifyToken,
  authorizeRoles("alumno", "student"),
  createSubmission
);

// Student sees their last submission for an assignment
router.get(
  "/assignments/:assignmentId/my-submission",
  verifyToken,
  authorizeRoles("alumno", "student"),
  getMySubmissionForAssignment
);

// Teacher views submissions
router.get(
  "/assignments/:assignmentId/submissions",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  listSubmissionsForAssignment
);

// Teacher grades
router.put(
  "/submissions/:submissionId/grade",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  gradeSubmission
);

// Student attempts for course
router.get(
  "/courses/:courseId/my-submission-attempts",
  verifyToken,
  authorizeRoles("alumno", "student"),
  listMySubmissionAttemptsForCourse
);

// Student grades for course
router.get(
  "/courses/:courseId/my-grades",
  verifyToken,
  authorizeRoles("alumno", "student"),
  listMyGradesForCourse
);
// Student attendance summary (nota de asistencia)
router.get(
  "/courses/:courseId/my-attendance",
  verifyToken,
  authorizeRoles("alumno", "student"),
  requireTeacherOrEnrolled,
  getMyAttendanceForCourse
);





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
  "/quizzes/:quizId/start",
  verifyToken,
  authorizeRoles("alumno", "student"),
  startQuizAttempt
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

// Discussions
router.get(
  "/courses/:courseId/discussions",
  verifyToken,
  requireTeacherOrEnrolled,
  listDiscussionTopics
);
router.post(
  "/courses/:courseId/discussions",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  createDiscussionTopic
);
router.get(
  "/discussions/:topicId/posts",
  verifyToken,
  listDiscussionPosts
);
router.post(
  "/discussions/:topicId/posts",
  verifyToken,
  createDiscussionPost
);




// Notifications
router.get(
  "/notifications",
  verifyToken,
  notificationsLimiter,
  listNotifications
);
router.put(
  "/notifications/read-all",
  verifyToken,
  markAllNotificationsRead
);
router.put(
  "/notifications/:id/read",
  verifyToken,
  markNotificationRead
);
// Attendance (teacher)
router.get(
  "/courses/:courseId/attendance",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  getAttendanceForCourse
);
router.post(
  "/courses/:courseId/attendance",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  saveAttendanceForCourse
);
router.get(
  "/courses/:courseId/attendance/export",
  verifyToken,
  authorizeRoles("maestro", "teacher"),
  requireTeacherOwnsCourse,
  exportAttendanceForCourse
);

export default router;








