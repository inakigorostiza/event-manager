const API_BASE = 'https://event-manager-api-hazel.vercel.app/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const extensionApi = {
  // Domains
  getDomains: () => request<any[]>('/domains'),
  getDomainByHostname: async (hostname: string): Promise<any | null> => {
    try { return await request<any>(`/domains/by-hostname/${encodeURIComponent(hostname)}`); }
    catch { return null; }
  },

  // Goals
  getGoals: (domainId: string) => request<any[]>(`/goals?domainId=${domainId}`),

  // Journeys (filtered by goal)
  getJourneys: (goalId?: string) => request<any[]>(`/journeys${goalId ? `?goalId=${goalId}` : ''}`),
  getGA4Events: () => request<any[]>('/ga4-events'),
  getCustomEvents: () => request<any[]>('/ga4-events/custom/list'),

  createEvent: (data: any) =>
    request<any>('/events', { method: 'POST', body: JSON.stringify(data) }),

  saveCustomEvent: (data: any) =>
    request<any>('/ga4-events/custom', { method: 'POST', body: JSON.stringify(data) }),

  uploadScreenshot: async (blob: Blob, filename: string): Promise<{ url: string }> => {
    const formData = new FormData();
    formData.append('file', blob, filename);
    const res = await fetch(`${API_BASE.replace('/api', '')}/api/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  },

  isAvailable: async (): Promise<boolean> => {
    try {
      const res = await fetch(`${API_BASE}/journeys`, { method: 'HEAD' });
      return res.ok;
    } catch {
      return false;
    }
  },
};
