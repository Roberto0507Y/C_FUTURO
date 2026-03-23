import { Router } from "express";
import express from "express";

import { verifyToken } from "../middlewares/auth.js";
import { authorizeRoles } from "../middlewares/roles.js";
import { downloadPaymentVoucher, uploadAssignmentFile, uploadCourseImage, uploadMaterialFile, uploadPaymentVoucher, uploadToS3 } from "../controllers/upload.controller.js";

const router = Router();

// multipart/form-data endpoint (raw) for local uploads
const rawMultipart = express.raw({
  type: (req) => {
    const ct = req.headers["content-type"];
    return typeof ct === "string" && ct.toLowerCase().startsWith("multipart/form-data");
  },
  limit: "25mb",
});

router.post(
  "/uploads/assignments",
  verifyToken,
  authorizeRoles("alumno", "student"),
  rawMultipart,
  uploadAssignmentFile
);

// Payment voucher upload (student)
router.post(
  "/uploads/payment-voucher",
  verifyToken,
  authorizeRoles("alumno", "student"),
  rawMultipart,
  uploadPaymentVoucher
);

// Descargar voucher (admin/director)
router.get(
  "/uploads/payment-voucher/:paymentId",
  verifyToken,
  authorizeRoles("admin", "director"),
  downloadPaymentVoucher
);

// Generic S3 upload (PDF/images). Returns key + url (no DB writes).
router.post(
  "/uploads/s3",
  verifyToken,
  authorizeRoles("admin", "director", "maestro", "teacher"),
  rawMultipart,
  uploadToS3
);
router.post(
  "/uploads/courses",
  verifyToken,
  authorizeRoles("admin", "director", "maestro", "teacher"),
  rawMultipart,
  uploadCourseImage
);

router.post(
  "/uploads/materials",
  verifyToken,
  authorizeRoles("admin", "director", "maestro", "teacher"),
  rawMultipart,
  uploadMaterialFile
);
export default router;



