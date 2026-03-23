import { apiRequest, setAuthToken } from "./http";

export type LoginInput = {
  email: string;
  password: string;
};

export type RegisterInput = {
  first_name: string;
  last_name: string;
  dpi: string;
  phone?: string;
  birth_date?: string;
  gender?: string;
  address?: string;
  email: string;
  password: string;
};

export async function loginRequest(input: LoginInput) {
  const res = await apiRequest("/api/auth/login", {
    method: "POST",
    body: input,
  });

  const token = (res.data as any)?.token;
  if (typeof token === "string" && token.length > 0) {
    setAuthToken(token);
  }

  return res;
}

export function registerRequest(input: RegisterInput) {
  return apiRequest("/api/auth/register", {
    method: "POST",
    body: input,
  });
}

export async function logoutRequest() {
  setAuthToken(null);
  return apiRequest("/api/auth/logout", {
    method: "POST",
  });
}

export function profileRequest() {
  return apiRequest("/api/auth/profile", {
    method: "GET",
  });
}

export async function refreshTokenRequest() {
  const res = await apiRequest("/api/auth/refresh", {
    method: "GET",
  });

  const token = (res.data as any)?.token;
  if (typeof token === "string" && token.length > 0) {
    setAuthToken(token);
  }

  return res;
}
