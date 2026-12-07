function csrfToken() {
  const match = document.cookie.match(/(?:^|; )dz_csrf=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

async function request(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.method && init.method !== 'GET' && init.method !== 'HEAD') {
    headers.set('X-CSRF-Token', csrfToken());
  }
  const response = await fetch(url, { ...init, headers, credentials: 'include' });
  if (response.status === 401) {
    const error = new Error('Authentication required.');
    (error as Error & { status: number }).status = 401;
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(typeof data.error === 'string' ? data.error : 'Request failed.') as Error & Record<string, unknown>;
    // Carry the structured fields a caller needs (chat limits, reset times).
    Object.assign(error, data, { status: response.status });
    throw error;
  }
  return data;
}

export const api = {
  publicContent: () => fetch('/api/content').then(response => {
    if (!response.ok) throw new Error('unavailable');
    return response.json();
  }),
  setupNeeded: () => request('/api/admin/setup-needed'),
  session: () => request('/api/admin/session'),
  setup: (email: string, password: string) => request('/api/admin/setup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }),
  login: (email: string, password: string) => request('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }),
  logout: () => request('/api/admin/logout', { method: 'POST' }),
  content: () => request('/api/admin/content'),
  saveContent: (content: unknown) => request('/api/admin/content', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(content) }),
  password: (current: string, next: string) => request('/api/admin/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current, next }) }),
  audit: () => request('/api/admin/audit'),
  upload: async (file: File) => {
    const buffer = await file.arrayBuffer();
    return request('/api/admin/upload', { method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-CSRF-Token': csrfToken() }, body: buffer });
  },
  removeMedia: (id: string) => request(`/api/admin/media/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  chatPublic: () => fetch('/api/chat/public', { credentials: 'include' }).then(response => {
    if (!response.ok) throw new Error('unavailable');
    return response.json();
  }),
  chatSend: (id: string, message: string) => request('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, message }) }),
  chatHistory: () => fetch('/api/chat/history', { credentials: 'include', cache: 'no-store' }).then(response => {
    if (!response.ok) throw new Error('unavailable');
    return response.json();
  }),
  chatAdmin: () => request('/api/admin/chat'),
  chatSave: (config: unknown) => request('/api/admin/chat', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(config) }),
  chatTest: (config: unknown) => request('/api/admin/chat/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config }) }),
  chatModels: (config: unknown) => request('/api/admin/chat/models', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config }) }),
  chatDelete: (id: string) => request(`/api/admin/chat/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export function mediaUrl(id: string) {
  return id ? `/api/media/${encodeURIComponent(id)}` : '';
}
