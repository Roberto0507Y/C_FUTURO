import { Router } from "express";
import { verifyToken } from "../middlewares/auth.js";
import { authorizeRoles } from "../middlewares/roles.js";
import { getTeacherCourses } from "../controllers/teacher.controller.js";

const router = Router();

router.get("/teacher/courses", verifyToken, authorizeRoles("teacher", "maestro"), getTeacherCourses);

export default router;
