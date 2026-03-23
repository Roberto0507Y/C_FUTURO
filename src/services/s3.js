import crypto from "crypto";

function contentTypeFromFilename(name) {
  const n = String(name || "").toLowerCase();
  if (n.endsWith(".pdf")) return "application/pdf";
  if (n.endsWith(".png")) return "image/png";
  if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
  if (n.endsWith(".webp")) return "image/webp";
  if (n.endsWith(".gif")) return "image/gif";
  return "application/octet-stream";
}

const region = String(process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "").trim();
// Requerido (segun tu estandar): AWS_BUCKET_NAME
// Compatibilidad: si ya tenias AWS_S3_BUCKET configurado, tambien lo aceptamos.
const bucket = String(process.env.AWS_BUCKET_NAME || process.env.AWS_S3_BUCKET || "").trim();
const publicBaseUrl = String(process.env.AWS_S3_PUBLIC_BASE_URL || process.env.AWS_S3_BASE_URL || "").trim();

let _sdkPromise;
let _client;

async function loadSdk() {
  if (_sdkPromise) return _sdkPromise;
  _sdkPromise = import("@aws-sdk/client-s3");
  return _sdkPromise;
}

async function getClient() {
  if (_client) return _client;
  const { S3Client } = await loadSdk();
  _client = new S3Client({ region });
  return _client;
}

export function shouldUseS3() {
  // Auto-enable if bucket+region exist
  return !!bucket && !!region;
}

export function getS3Config() {
  return { region, bucket };
}

export function buildS3Key({ folder, storedName }) {
  const f = String(folder || "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  const name = String(storedName || "").replace(/^\/+/, "");
  const parts = [f, name].filter(Boolean);
  return parts.join("/");
}

export function s3PublicUrlForKey(key) {
  const k = String(key || "").replace(/^\/+/, "");
  if (publicBaseUrl) {
    const base = publicBaseUrl.replace(/\/+$/, "");
    return `${base}/${k}`;
  }
  // Default virtual-host style URL
  if (region === "us-east-1") {
    return `https://${bucket}.s3.amazonaws.com/${k}`;
  }
  return `https://${bucket}.s3.${region}.amazonaws.com/${k}`;
}

export function s3UrlForKey(key) {
  const k = String(key || "").replace(/^\/+/, "");
  if (!k) return "";
  if (!shouldUseS3()) return "";
  return s3PublicUrlForKey(k);
}

export async function uploadBufferToS3({ folder, storedName, buffer, contentType }) {
  if (!bucket || !region) {
    throw new Error("S3 no configurado. Define AWS_BUCKET_NAME y AWS_REGION.");
  }

  const { PutObjectCommand } = await loadSdk();
  const key = buildS3Key({ folder, storedName });
  const ct = String(contentType || "").trim() || contentTypeFromFilename(storedName);

  await (await getClient()).send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: ct,
      Metadata: {
        uploaded_by: "cfuturo-backend",
        nonce: crypto.randomBytes(8).toString("hex"),
      },
    })
  );

  return {
    key,
    url: s3PublicUrlForKey(key),
  };
}

export async function deleteObjectByKey(key) {
  if (!bucket || !region) return;
  const k = String(key || "").trim().replace(/^\/+/, "");
  if (!k) return;

  const { DeleteObjectCommand } = await loadSdk();
  await (await getClient()).send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: k,
    })
  );
}

export async function getObjectByKey(key) {
  if (!bucket || !region) {
    throw new Error("S3 no configurado. Define AWS_BUCKET_NAME y AWS_REGION.");
  }
  const k = String(key || "").trim().replace(/^\/+/, "");
  if (!k) throw new Error("Key invalida");

  const { GetObjectCommand } = await loadSdk();
  return await (await getClient()).send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: k,
    })
  );
}
