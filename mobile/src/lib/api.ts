import { supabase } from "./supabase";

const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? "https://agogue.onrender.com").replace(/\/$/, "");

export async function publicApiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  return request<T>(path, undefined, init);
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error("Tu sesión expiró. Iniciá sesión nuevamente.");
  return request<T>(path, data.session.access_token, init);
}

async function request<T>(path: string, accessToken?: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, { ...init, headers });
  } catch {
    throw new Error("No pudimos conectar con AGOGUÉ. Revisá tu conexión e intentá de nuevo.");
  }
  const payload = await response.json().catch(() => null) as { error?: string } | T | null;
  if (!response.ok) {
    const message = payload && typeof payload === "object" && "error" in payload ? payload.error : `Error HTTP ${response.status}`;
    throw new Error(message || `Error HTTP ${response.status}`);
  }
  return payload as T;
}