import { pool } from "../db.js";
import { getMultipartBoundary, makeUploadName, parseMultipartForm } from "../utils/multipart.js";
import { getObjectByKey, shouldUseS3, uploadBufferToS3 } from "../services/s3.js";

function s3ErrorMessage(e) {
  const name = String((e && e.name) || "");
  const code = String((e && e.Code) || "");
  const message = String((e && e.message) || "");
  const status = Number((e && e.$metadata && e.$metadata.httpStatusCode) || 0);

  const key = code || name;

  if (key === "AccessDenied") {
    return "S3: Acceso denegado (AccessDenied). Revisa permisos IAM del backend para PutObject/GetObject.";
  }
  if (key === "NoSuchBucket") {
    return "S3: Bucket no existe (NoSuchBucket). Verifica AWS_BUCKET_NAME.";
  }
  if (key === "InvalidAccessKeyId") {
    return "S3: Access Key inválida (InvalidAccessKeyId).";
  }
  if (key === "SignatureDoesNotMatch") {
    return "S3: Firma inválida (SignatureDoesNotMatch). Revisa AWS_REGION y credenciales.";
  }
  if (key === "ExpiredToken") {
    return "S3: Token expirado (ExpiredToken).";
  }
  if (key === "PermanentRedirect") {
    return "S3: Redirección permanente (PermanentRedirect). Normalmente es región incorrecta del bucket.";
  }

  const suffix = [key, status ? `HTTP ${status}` : ""].filter(Boolean).join(" / ");
  return `S3: Error subiendo archivo${suffix ? ` (${suffix})` : ""}${message ? `: ${message}` : ""}`;
}

async function storeUpload({ folder, filename, contentType, buffer }) {
  const storedName = makeUploadName(filename);

  if (!shouldUseS3()) {
    // Requisito del proyecto: NO almacenar archivos en el servidor.
    // Configura AWS_* en variables de entorno para habilitar S3.
    throw new Error("S3 no esta configurado");
  }

  try {
    const { url, key } = await uploadBufferToS3({
      folder,
      storedName,
      buffer,
      contentType,
    });

    return { url, storedName, key };
  } catch (e) {
    const msg = s3ErrorMessage(e);
    const err = new Error(msg);
    err.cause = e;
    throw err;
  }
}

function isAllowedGeneric(filename, contentType) {
  const ct = String(contentType || "").toLowerCase();
  if (ct === "application/pdf") return true;
  if (ct.startsWith("image/")) return true;
  const n = String(filename || "").toLowerCase();
  return (
    n.endsWith(".pdf") ||
    n.endsWith(".png") ||
    n.endsWith(".jpg") ||
    n.endsWith(".jpeg") ||
    n.endsWith(".webp") ||
    n.endsWith(".gif")
  );
}

// Endpoint generico: sube a S3 y devuelve solo key/url (sin guardar en DB).
// POST /api/uploads/s3  (multipart/form-data, campo: file, opcional: folder)
export const uploadToS3 = async (req, res) => {
  try {
    if (!shouldUseS3()) {
      return res.status(500).json({
        message: "S3 no esta configurado. Define AWS_BUCKET_NAME, AWS_REGION y credenciales en variables de entorno.",
      });
    }

    const boundary = getMultipartBoundary(req.headers["content-type"]);
    if (!boundary) {
      return res.status(400).json({ message: "Content-Type invalido (multipart boundary)" });
    }

    const form = parseMultipartForm(req.body, boundary);
    const folderRaw = String(form.fields.folder || "uploads").trim();
    const folder = folderRaw.replace(/^\/+/, "").replace(/\/+$/, "") || "uploads";

    const file = form.files.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      return res.status(400).json({ message: "Archivo requerido (campo file)" });
    }

    // Size limit: 20MB
    if (file.buffer.length > 20 * 1024 * 1024) {
      return res.status(413).json({ message: "Archivo demasiado grande (max 20MB)" });
    }

    if (!isAllowedGeneric(file.filename, file.contentType)) {
      return res.status(400).json({ message: "Tipo de archivo no permitido (solo PDF e imagenes)" });
    }

    const storedName = makeUploadName(file.filename);
    let url = "";
    let key = "";
    try {
      const out = await uploadBufferToS3({
        folder,
        storedName,
        buffer: file.buffer,
        contentType: file.contentType,
      });
      url = out.url;
      key = out.key;
    } catch (e) {
      return res.status(500).json({ message: s3ErrorMessage(e) });
    }

    return res.status(201).json({
      message: "Archivo subido",
      key,
      url,
      filename: file.filename,
      storedName,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Error subiendo archivo a S3" });
  }
};

export const uploadAssignmentFile = async (req, res) => {
  try {
    if (!shouldUseS3()) {
      return res.status(500).json({
        message: "S3 no esta configurado. Define AWS_BUCKET_NAME, AWS_REGION y credenciales en variables de entorno.",
      });
    }

    const boundary = getMultipartBoundary(req.headers["content-type"]);
    if (!boundary) {
      return res.status(400).json({ message: "Content-Type invalido (multipart boundary)" });
    }

    const form = parseMultipartForm(req.body, boundary);
    const assignmentId = Number(form.fields.assignment_id);

    if (!Number.isFinite(assignmentId)) {
      return res.status(400).json({ message: "assignment_id es requerido" });
    }

    const file = form.files.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      return res.status(400).json({ message: "Archivo requerido (campo file)" });
    }

    // Size limit: 20MB
    if (file.buffer.length > 20 * 1024 * 1024) {
      return res.status(413).json({ message: "Archivo demasiado grande (max 20MB)" });
    }

    // Authorization: student must be enrolled in the assignment's course
    const [[asg]] = await pool.query(
      `SELECT id, course_id FROM assignments WHERE id = ? LIMIT 1`,
      [assignmentId]
    );

    if (!asg) {
      return res.status(404).json({ message: "Tarea no encontrada" });
    }

    const [[enr]] = await pool.query(
      `SELECT id FROM course_students WHERE course_id = ? AND student_id = ? LIMIT 1`,
      [asg.course_id, req.user.id]
    );

    if (!enr) {
      return res.status(403).json({ message: "No estas inscrito en este curso" });
    }

    let url = "";
    let storedName = "";
    let key = "";
    try {
      const out = await storeUpload({
        folder: "assignments",
        filename: file.filename,
        contentType: file.contentType,
        buffer: file.buffer,
      });
      url = out.url;
      storedName = out.storedName;
      key = out.key;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error subiendo archivo";
      return res.status(500).json({ message: msg });
    }

    res.status(201).json({
      message: "Archivo subido",
      url,
      key,
      filename: file.filename,
      storedName,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error subiendo archivo" });
  }
};

// POST /api/uploads/payment-voucher  (multipart/form-data, campo: file)
export const uploadPaymentVoucher = async (req, res) => {
  try {
    if (!shouldUseS3()) {
      return res.status(500).json({
        message: "S3 no esta configurado. Define AWS_BUCKET_NAME, AWS_REGION y credenciales (o IAM Role) en variables de entorno.",
      });
    }

    const boundary = getMultipartBoundary(req.headers["content-type"]);
    if (!boundary) {
      return res.status(400).json({ message: "Content-Type invalido (multipart boundary)" });
    }

    const form = parseMultipartForm(req.body, boundary);
    const file = form.files.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      return res.status(400).json({ message: "Archivo requerido (campo file)" });
    }

    // Size limit: 10MB
    if (file.buffer.length > 10 * 1024 * 1024) {
      return res.status(413).json({ message: "Archivo demasiado grande (max 10MB)" });
    }

    if (!isAllowedGeneric(file.filename, file.contentType)) {
      return res.status(400).json({ message: "Tipo de archivo no permitido (solo PDF e imagenes)" });
    }

    let url = "";
    let storedName = "";
    let key = "";
    try {
      const out = await storeUpload({
        folder: "payment_vouchers",
        filename: file.filename,
        contentType: file.contentType,
        buffer: file.buffer,
      });
      url = out.url;
      storedName = out.storedName;
      key = out.key;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error subiendo voucher";
      return res.status(500).json({ message: msg });
    }

    res.status(201).json({
      message: "Voucher subido",
      url,
      key,
      filename: file.filename,
      storedName,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error subiendo voucher" });
  }
};

function safeDownloadFilename(name) {
  const raw = String(name || "").trim();
  const fallback = "voucher";
  const cleaned = (raw || fallback).replace(/[\\\/"]/g, "_").slice(0, 180);
  return cleaned || fallback;
}

// GET /api/uploads/payment-voucher/:paymentId  (admin/director)
export const downloadPaymentVoucher = async (req, res) => {
  try {
    if (!shouldUseS3()) {
      return res.status(500).json({
        message: "S3 no esta configurado. Define AWS_BUCKET_NAME, AWS_REGION y credenciales (o IAM Role) en variables de entorno.",
      });
    }

    const paymentId = Number(req.params.paymentId);
    if (!Number.isFinite(paymentId)) {
      return res.status(400).json({ message: "paymentId invalido" });
    }

    const [[row]] = await pool.query(
      "SELECT voucher_key, voucher_filename FROM course_payments WHERE id = ? LIMIT 1",
      [paymentId]
    );

    if (!row || !row.voucher_key) {
      return res.status(404).json({ message: "Voucher no encontrado" });
    }

    let obj;
    try {
      obj = await getObjectByKey(String(row.voucher_key));
    } catch (e) {
      const name = String((e && e.name) || "");
      const code = String((e && e.Code) || "");
      const status = Number((e && e.$metadata && e.$metadata.httpStatusCode) || 0);
      if (name === "NoSuchKey" || code === "NoSuchKey" || status === 404) {
        return res.status(404).json({ message: "Voucher no encontrado en S3" });
      }
      throw e;
    }

    const filename = safeDownloadFilename(row.voucher_filename || `voucher-${paymentId}`);
    const contentType = obj.ContentType ? String(obj.ContentType) : "application/octet-stream";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "no-store");
    if (obj.ContentLength) res.setHeader("Content-Length", String(obj.ContentLength));

    const body = obj.Body;
    if (!body) return res.status(500).json({ message: "Voucher sin contenido" });

    // Node.js: Body normalmente es un stream
    if (typeof body.pipe === "function") {
      return body.pipe(res);
    }

    // Web ReadableStream (Node 18+)
    if (typeof body.getReader === "function") {
      const reader = body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) res.write(Buffer.from(value));
      }
      return res.end();
    }

    // Fallback: Buffer/Uint8Array/string
    return res.end(body);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Error descargando voucher" });
  }
};

function isAllowedImage(filename, contentType) {
  const ct = String(contentType || "").toLowerCase();
  if (ct.startsWith("image/")) return true;
  const name = String(filename || "").toLowerCase();
  return name.endsWith(".jpg") || name.endsWith(".jpeg") || name.endsWith(".png") || name.endsWith(".webp") || name.endsWith(".gif");
}

export const uploadCourseImage = async (req, res) => {
  try {
    if (!shouldUseS3()) {
      return res.status(500).json({
        message: "S3 no esta configurado. Define AWS_BUCKET_NAME, AWS_REGION y credenciales en variables de entorno.",
      });
    }

    const boundary = getMultipartBoundary(req.headers["content-type"]);
    if (!boundary) {
      return res.status(400).json({ message: "Content-Type invalido (multipart boundary)" });
    }

    const form = parseMultipartForm(req.body, boundary);
    const file = form.files.file;

    if (!file || !file.buffer || file.buffer.length === 0) {
      return res.status(400).json({ message: "Archivo requerido (campo file)" });
    }

    // Size limit: 5MB
    if (file.buffer.length > 5 * 1024 * 1024) {
      return res.status(413).json({ message: "Imagen demasiado grande (max 5MB)" });
    }

    if (!isAllowedImage(file.filename, file.contentType)) {
      return res.status(400).json({ message: "Formato de imagen no permitido" });
    }

    let url = "";
    let storedName = "";
    let key = "";
    try {
      const out = await storeUpload({
        folder: "courses",
        filename: file.filename,
        contentType: file.contentType,
        buffer: file.buffer,
      });
      url = out.url;
      storedName = out.storedName;
      key = out.key;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error subiendo imagen";
      return res.status(500).json({ message: msg });
    }

    res.status(201).json({
      message: "Imagen subida",
      url,
      key,
      filename: file.filename,
      storedName,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error subiendo imagen" });
  }
};

function isDangerousExt(filename) {
  const n = String(filename || "").toLowerCase();
  return (
    n.endsWith(".exe") ||
    n.endsWith(".bat") ||
    n.endsWith(".cmd") ||
    n.endsWith(".ps1") ||
    n.endsWith(".sh") ||
    n.endsWith(".msi")
  );
}

export const uploadMaterialFile = async (req, res) => {
  try {
    if (!shouldUseS3()) {
      return res.status(500).json({
        message: "S3 no esta configurado. Define AWS_BUCKET_NAME, AWS_REGION y credenciales en variables de entorno.",
      });
    }

    const boundary = getMultipartBoundary(req.headers["content-type"]);
    if (!boundary) {
      return res.status(400).json({ message: "Content-Type invalido (multipart boundary)" });
    }

    const form = parseMultipartForm(req.body, boundary);
    const courseId = Number(form.fields.course_id);

    if (!Number.isFinite(courseId)) {
      return res.status(400).json({ message: "course_id es requerido" });
    }

    const file = form.files.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      return res.status(400).json({ message: "Archivo requerido (campo file)" });
    }

    if (isDangerousExt(file.filename)) {
      return res.status(400).json({ message: "Tipo de archivo no permitido" });
    }

    // Size limit: 20MB
    if (file.buffer.length > 20 * 1024 * 1024) {
      return res.status(413).json({ message: "Archivo demasiado grande (max 20MB)" });
    }

    const [[course]] = await pool.query(
      "SELECT id, teacher_id FROM courses WHERE id = ? LIMIT 1",
      [courseId]
    );

    if (!course) {
      return res.status(404).json({ message: "Curso no encontrado" });
    }

    const role = req.user?.role;
    const isStaff = role === "admin" || role === "director";

    if (!isStaff) {
      if (role !== "maestro" && role !== "teacher") {
        return res.status(403).json({ message: "No tienes permisos para subir materiales" });
      }

      if (Number(course.teacher_id) !== Number(req.user.id)) {
        return res.status(403).json({ message: "No eres el maestro de este curso" });
      }
    }

    let url = "";
    let storedName = "";
    let key = "";
    try {
      const out = await storeUpload({
        folder: "materials",
        filename: file.filename,
        contentType: file.contentType,
        buffer: file.buffer,
      });
      url = out.url;
      storedName = out.storedName;
      key = out.key;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error subiendo archivo";
      return res.status(500).json({ message: msg });
    }

    res.status(201).json({
      message: "Archivo subido",
      url,
      key,
      filename: file.filename,
      storedName,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error subiendo archivo" });
  }
};
