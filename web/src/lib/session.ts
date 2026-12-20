import type { Session } from "./api";

const storageKey = "agogue.session";

export function getStoredSession(): Session | null {
  const value = localStorage.getItem(storageKey);
  if (!value) return null;
  try { return JSON.parse(value) as Session; }
  catch { localStorage.removeItem(storageKey); return null; }
}

export function storeSession(session: Session): void { localStorage.setItem(storageKey, JSON.stringify(session)); }
export function clearSession(): void { localStorage.removeItem(storageKey); }