export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, body: unknown) {
    super(typeof body === "string" ? body : `API Error (${status})`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const API_BASE = import.meta.env.VITE_API_BASE ?? "";
const TOKEN_KEY = "lms_token";
const AUTH_EVENT = "auth:token";

export function setAuthToken(token: string | null) {
  if (!token) {
    localStorage.removeItem(TOKEN_KEY);
  } else {
    localStorage.setItem(TOKEN_KEY, token);
  }

  // Let React components update immediately (same-tab).
  window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail: { token } }));
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function subscribeAuthToken(cb: (token: string | null) => void) {
  const onCustom = (e: Event) => {
    const ce = e as CustomEvent;
    cb((ce.detail && ce.detail.token) || null);
  };

  const onStorage = (e: StorageEvent) => {
    if (e.key !== TOKEN_KEY) return;
    cb(e.newValue);
  };

  window.addEventListener(AUTH_EVENT, onCustom);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(AUTH_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}

type ApiRequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

function isPermissionMessage(body: unknown) {
  const msg = (body as any)?.message;
  return typeof msg === "string" && msg.toLowerCase().includes("permis");
}

async function refreshTokenViaFetch(): Promise<string | null> {
  const token = getAuthToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
    });

    if (!res.ok) return null;

    const data = await res.json().catch(() => null);
    const newToken = (data as any)?.token;
    if (typeof newToken === "string" && newToken.length > 0) {
      setAuthToken(newToken);
      return newToken;
    }

    return null;
  } catch {
    return null;
  }
}

async function apiRequestOnce(path: string, options: ApiRequestOptions = {}) {
  const url = `${API_BASE}${path}`;
  const headers = new Headers(options.headers);

  // Authorization header (requerido por los dashboards)
  if (!headers.has("Authorization")) {
    const token = getAuthToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  // Auto body
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    // FormData: NO forzamos Content-Type (el navegador lo pone con boundary)
    if (typeof FormData !== "undefined" && options.body instanceof FormData) {
      body = options.body;
    } else {
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      body = JSON.stringify(options.body);
    }
  }

  const res = await fetch(url, {
    ...options,
    headers,
    body,
    credentials: "include",
  });

  const contentType = res.headers.get("content-type") || "";
  const parsed = contentType.includes("application/json")
    ? await res.json().catch(() => null)
    : await res.text();

  return { res, parsed };
}

export async function apiRequest(path: string, options: ApiRequestOptions = {}) {
  const firstToken = getAuthToken();

  const { res, parsed } = await apiRequestOnce(path, options);
  if (res.ok) return { status: res.status, data: parsed };

  // Si el rol cambio en DB, el token viejo puede causar 403.
  // Intentamos refrescar token una vez y reintentamos la misma peticion.
  if ((res.status === 401 || (res.status === 403 && isPermissionMessage(parsed))) && firstToken) {
    const refreshed = await refreshTokenViaFetch();
    if (refreshed) {
      const second = await apiRequestOnce(path, options);
      if (second.res.ok) return { status: second.res.status, data: second.parsed };
      throw new ApiError(second.res.status, second.parsed);
    }
  }

  throw new ApiError(res.status, parsed);
}

function filenameFromContentDisposition(value: string | null) {
  if (!value) return null;
  // attachment; filename="foo.csv"  OR  filename*=UTF-8''foo.csv
  const m = value.match(/filename\*=UTF-8''([^;]+)|filename="([^"]+)"|filename=([^;]+)/i);
  const raw = m ? String(m[1] || m[2] || m[3] || "") : "";
  if (!raw) return null;
  try {
    return decodeURIComponent(raw.trim());
  } catch {
    return raw.trim();
  }
}

export async function apiDownload(path: string, options: ApiRequestOptions = {}) {
  const firstToken = getAuthToken();

  const once = async () => {
    const url = API_BASE + path;
    const headers = new Headers(options.headers);

    if (!headers.has("Authorization")) {
      const token = getAuthToken();
      if (token) headers.set("Authorization", "Bearer " + token);
    }

    let body: BodyInit | undefined;
    if (options.body !== undefined) {
      if (typeof FormData !== "undefined" && options.body instanceof FormData) {
        body = options.body;
      } else {
        if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
    }

    const res = await fetch(url, {
      ...options,
      headers,
      body,
      credentials: "include",
    });

    if (!res.ok) {
      const contentType = res.headers.get("content-type") || "";
      const parsed = contentType.includes("application/json")
        ? await res.json().catch(() => null)
        : await res.text();
      throw new ApiError(res.status, parsed);
    }

    const blob = await res.blob();
    const filename = filenameFromContentDisposition(res.headers.get("content-disposition"));
    return { status: res.status, blob, filename };
  };

  try {
    return await once();
  } catch (err) {
    if (err instanceof ApiError) {
      const parsed = err.body;
      if ((err.status === 401 || (err.status === 403 && isPermissionMessage(parsed))) && firstToken) {
        const refreshed = await refreshTokenViaFetch();
        if (refreshed) return await once();
      }
    }
    throw err;
  }
}
