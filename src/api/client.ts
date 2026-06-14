import { BASE_URL } from "./config";

function getToken() {
  return localStorage.getItem("wc_token") ?? "";
}

// Backend wraps all responses as:
// { status, statusCode, message, data }
// Lists are: data.items | data.docs | data (array)
export async function apiRequest<T>(
  method: string,
  path: string,
  body?: unknown,
  auth = true,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (auth) headers["Authorization"] = `Bearer ${getToken()}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();

  if (!res.ok) {
    throw new Error(json?.message ?? `Request failed (${res.status})`);
  }

  // Unwrap envelope: prefer data, fallback to root
  return (json?.data ?? json) as T;
}

// Unwrap paginated list — handles data.items, data.docs, data (array)
export function unwrapList<T>(data: unknown): T[] {
  if (!data) return [];
  if (Array.isArray(data)) return data as T[];
  const d = data as Record<string, unknown>;
  if (Array.isArray(d.items)) return d.items as T[];
  if (Array.isArray(d.docs)) return d.docs as T[];
  return [];
}

export const api = {
  get: <T>(path: string, auth = true) =>
    apiRequest<T>("GET", path, undefined, auth),
  post: <T>(path: string, body: unknown, auth = true) =>
    apiRequest<T>("POST", path, body, auth),
  patch: <T>(path: string, body: unknown, auth = true) =>
    apiRequest<T>("PATCH", path, body, auth),
};
