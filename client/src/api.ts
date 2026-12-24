export interface User { id: string; name: string; email: string }
export interface Session { accessToken: string; user: User }
export type Mission = 'declaration_mensuelle' | 'tva' | 'cnss' | 'bilan_annuel' | 'paie';
export type View = 'en_cours' | 'retard' | 'semaine' | 'a_percevoir' | 'encaisses' | 'termines' | 'tous';
/** `daysLeft` : jours avant l'échéance selon le serveur, négatif une fois la date passée. */
export interface Dossier {
  id: string; client: string; mission: Mission; dueDate: string; fee: number;
  doneOn: string | null; paidOn: string | null; daysLeft: number;
}
export interface DossierList { total: number; dossiers: Dossier[] }
/** `dueDone` : part des honoraires à percevoir dont le travail est fait. */
export interface Summary { late: number; soon: number; due: number; dueDone: number; paid: number }

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshing: Promise<Session | null> | null = null;

export async function request<T>(path: string, body?: unknown, method?: string): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await fetch(`/api${path}`, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, 'Serveur injoignable.');
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message ?? 'Une erreur est survenue.');
  return data as T;
}

let onSessionLost: () => void = () => {};
export function watchSessionLost(listener: () => void): void {
  onSessionLost = listener;
}

export function keepSession(session: Session | null): Session | null {
  accessToken = session?.accessToken ?? null;
  return session;
}

/** Un seul rafraîchissement à la fois, y compris entre onglets : le jeton est à usage unique. */
export function refreshSession(): Promise<Session | null> {
  // navigator.locks n'existe qu'en HTTPS ou sur localhost.
  const run = () => request<Session>('/auth/refresh', undefined, 'POST');
  refreshing ??= (navigator.locks ? navigator.locks.request('refresh-session', run) : run())
    .then(keepSession, () => keepSession(null))
    .finally(() => { refreshing = null; });
  return refreshing;
}

/** Requête authentifiée : rejoue une fois après rafraîchissement si le jeton a expiré. */
export async function api<T>(path: string, body?: unknown, method?: string): Promise<T> {
  try {
    return await request<T>(path, body, method);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      if (await refreshSession()) return request<T>(path, body, method);
      onSessionLost();
    }
    throw error;
  }
}
