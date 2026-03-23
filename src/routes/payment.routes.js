import { Router } from "express";
import { createPayment, confirmPayment, cancelPayment } from "../controllers/payment.controller.js";
import { verifyToken } from "../middlewares/auth.js";
import { authorizeRoles } from "../middlewares/roles.js";

const router = Router();

// alumno registra pago
router.post(
  "/course-payments",
  verifyToken,
  authorizeRoles("student"),
  createPayment
);

// admin o director confirma pago
router.put(
  "/course-payments/:id",
  verifyToken,
  authorizeRoles("admin", "director"),
  confirmPayment
);

// admin o director cancela pago
router.put(
  "/course-payments/:id/cancel",
  verifyToken,
  authorizeRoles("admin", "director"),
  cancelPayment
);

export default router;
