import crypto from "crypto";

export function getMultipartBoundary(contentType) {
  if (!contentType) return null;
  const parts = String(contentType).split(";").map((s) => s.trim());
  const boundaryPart = parts.find((p) => p.toLowerCase().startsWith("boundary="));
  if (!boundaryPart) return null;
  let boundary = boundaryPart.slice("boundary=".length);
  boundary = boundary.replace(/^"|"$/g, "");
  return boundary || null;
}

function parseContentDisposition(value) {
  // Example: form-data; name="file"; filename="test.pdf"
  const out = { name: null, filename: null };
  if (!value) return out;

  const parts = value.split(";").map((s) => s.trim());
  for (const p of parts) {
    const [k, v] = p.split("=");
    if (!v) continue;
    const key = String(k || "").toLowerCase();
    const raw = v.trim().replace(/^"|"$/g, "");
    if (key === "name") out.name = raw;
    if (key === "filename") out.filename = raw;
  }
  return out;
}

function splitBuffer(buf, sep) {
  const out = [];
  let start = 0;
  while (true) {
    const idx = buf.indexOf(sep, start);
    if (idx === -1) {
      out.push(buf.slice(start));
      break;
    }
    out.push(buf.slice(start, idx));
    start = idx + sep.length;
  }
  return out;
}

export function parseMultipartForm(bodyBuffer, boundary) {
  const result = { fields: {}, files: {} };
  if (!Buffer.isBuffer(bodyBuffer)) return result;
  if (!boundary) return result;

  const boundaryBuf = Buffer.from(`--${boundary}`);
  const parts = splitBuffer(bodyBuffer, boundaryBuf);

  for (const part of parts) {
    // Skip preamble / epilogue
    if (!part || part.length === 0) continue;

    // Trim leading CRLF
    let p = part;
    if (p.slice(0, 2).toString() === "\r\n") p = p.slice(2);

    // Final boundary ends with --
    if (p.slice(0, 2).toString() === "--") continue;

    const headerEnd = p.indexOf(Buffer.from("\r\n\r\n"));
    if (headerEnd === -1) continue;

    const headerRaw = p.slice(0, headerEnd).toString("utf8");
    let content = p.slice(headerEnd + 4);

    // Trim trailing CRLF
    if (content.length >= 2 && content.slice(content.length - 2).toString() === "\r\n") {
      content = content.slice(0, content.length - 2);
    }

    const headers = {};
    for (const line of headerRaw.split("\r\n")) {
      const idx = line.indexOf(":");
      if (idx === -1) continue;
      const k = line.slice(0, idx).trim().toLowerCase();
      const v = line.slice(idx + 1).trim();
      headers[k] = v;
    }

    const cd = parseContentDisposition(headers["content-disposition"]);
    if (!cd.name) continue;

    const contentType = headers["content-type"] || "";

    if (cd.filename) {
      result.files[cd.name] = {
        filename: cd.filename,
        contentType,
        buffer: content,
      };
    } else {
      result.fields[cd.name] = content.toString("utf8");
    }
  }

  return result;
}

export function safeExtFromFilename(filename) {
  const name = String(filename || "");
  const idx = name.lastIndexOf(".");
  if (idx === -1) return "";
  const ext = name.slice(idx).toLowerCase();
  if (!/^\.[a-z0-9]{1,10}$/.test(ext)) return "";
  return ext;
}

export function makeUploadName(filename) {
  const ext = safeExtFromFilename(filename);
  return `${crypto.randomUUID()}${ext}`;
}
