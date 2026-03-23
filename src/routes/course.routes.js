import { Router } from "express";
import {
  createCourse,
  getCourses,
  getCourseById,
  getCourseRoom,
  getCoursePaymentInfo,
  updateCourse,
  deleteCourse,
  getCourseStudents,
  removeCourseStudent,
  enrollFreeCourse,
} from "../controllers/course.controller.js";

import { verifyToken } from "../middlewares/auth.js";
import { authorizeRoles } from "../middlewares/roles.js";
import { requireTeacherOrEnrolled } from "../middlewares/courseAccess.js";

const router = Router();

// Catalogo publico (solo lectura)
router.get("/public/courses", getCourses);

// listar cursos (cualquier usuario autenticado)
router.get("/courses", verifyToken, getCourses);

// ver curso por id (cualquier usuario autenticado)
router.get("/courses/:id", verifyToken, getCourseById);


// sala del curso (solo acceso permitido: maestro o inscrito; admin/director tambien)
router.get(
  "/courses/:id/room",
  verifyToken,
  requireTeacherOrEnrolled,
  getCourseRoom
);

// Info de pago (solo alumno) para checkout: precio + link
router.get(
  "/courses/:id/payment",
  verifyToken,
  authorizeRoles("alumno", "student"),
  getCoursePaymentInfo
);
// inscripcion gratuita (solo alumno)
router.post(
  "/courses/:id/enroll",
  verifyToken,
  authorizeRoles("alumno", "student"),
  enrollFreeCourse
);

// ver estudiantes por curso (teacher/admin/director)
router.get(
  "/courses/:id/students",
  verifyToken,
  authorizeRoles("admin", "director", "maestro", "teacher"),
  getCourseStudents
);
// expulsar estudiante del curso (admin/director o maestro/teacher)
router.delete(
  "/courses/:id/students/:studentId",
  verifyToken,
  authorizeRoles("admin", "director", "maestro", "teacher"),
  removeCourseStudent
);

// crear curso (admin, director o maestro/teacher)
router.post(
  "/courses",
  verifyToken,
  authorizeRoles("admin", "director", "maestro", "teacher"),
  createCourse
);

// actualizar curso (admin, director o maestro/teacher)
router.put(
  "/courses/:id",
  verifyToken,
  authorizeRoles("admin", "director", "maestro", "teacher"),
  updateCourse
);

// eliminar curso (solo admin y director)
router.delete(
  "/courses/:id",
  verifyToken,
  authorizeRoles("admin", "director", "maestro", "teacher"),
  deleteCourse
);

export default router;
