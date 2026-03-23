import { Router } from "express";
import { verifyToken } from "../middlewares/auth.js";
import { getMyCourses, getMyPayments } from "../controllers/student.controller.js";

const router = Router();

// 8) Endpoints requeridos
router.get("/my-courses", verifyToken, getMyCourses);
router.get("/my-payments", verifyToken, getMyPayments);

export default router;
