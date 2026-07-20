/**
 * Centralized API layer — Dependency Inversion Principle.
 * All components depend on this abstraction, never on fetch() directly.
 * Swapping backends = changing only this file.
 */

const API_BASE = window.location.origin.includes(':5173')
  ? 'http://localhost:3000'
  : '';

async function get<T>(endpoint: string): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`);
  if (!res.ok) throw new Error(`GET ${endpoint} failed: ${res.status}`);
  return res.json();
}

async function post<T>(endpoint: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(err.error || `POST ${endpoint} failed: ${res.status}`);
  }
  return res.json();
}

// ─── Workspace ───────────────────────────────────────────────
export const api = {
  workspace: {
    get: () => get('/api/workspace'),
  },

  // ─── Projects ───────────────────────────────────────────────
  projects: {
    list: () => get('/api/project'),
    get: (id: string) => get(`/api/project/${id}`),
    adopt: (path: string, workspaceId?: string) =>
      post('/api/project/adopt', { path, workspaceId }),
    govern: (id: string) => post(`/api/project/${id}/govern`),
  },

  // ─── Recommendations / Standards ─────────────────────────────
  recommendations: {
    list: (projectId: string) => get(`/api/project/${projectId}/recommendations`),
    approve: (recId: string) => post(`/api/recommendation/${recId}/approve`),
  },

  // ─── Decisions (ADRs) ────────────────────────────────────────
  decisions: {
    list: (projectId: string) => get(`/api/project/${projectId}/decisions`),
    create: (
      projectId: string,
      data: { title: string; context: string; decision: string; consequences: string }
    ) => post(`/api/project/${projectId}/decisions`, data),
  },

  // ─── AI Session ──────────────────────────────────────────────
  aiSession: {
    generate: (projectId: string, taskId: string, filePaths: string[]) =>
      post<{ prompt: string }>(`/api/project/${projectId}/ai-session`, {
        taskId,
        filePaths,
      }),
  },

  // ─── Activity Log (tracking) ─────────────────────────────────
  activityLog: {
    list: () => get('/api/activity-log'),
  },

  // ─── Security Audit ──────────────────────────────────────────
  audit: {
    run: (projectId: string) => post<{ success: boolean; findings: any[] }>(`/api/project/${projectId}/audit`),
    getRules: (projectId: string) => get<any[]>(`/api/project/${projectId}/rules`),
  },
};
