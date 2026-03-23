import { Router } from "express";
import { verifyToken } from "../middlewares/auth.js";
import { authorizeRoles } from "../middlewares/roles.js";
import {
  adminListUsers,
  adminUpdateUserRole,
  adminListCourses,
  adminUpdateCoursePricing,
  adminListPayments,
  adminStats,
} from "../controllers/admin.controller.js";

const router = Router();

// IMPORTANT: este middleware NO debe aplicarse a todo /api/*.
// Solo protege rutas /admin/* para no bloquear el resto del sistema (LMS, cursos, etc.).
router.use("/admin", verifyToken, authorizeRoles("admin"));

router.get("/admin/stats", adminStats);
router.get("/admin/users", adminListUsers);
router.put("/admin/users/:id/role", adminUpdateUserRole);
router.get("/admin/courses", adminListCourses);
router.put("/admin/courses/:id/pricing", adminUpdateCoursePricing);
router.get("/admin/payments", adminListPayments);

export default router;
