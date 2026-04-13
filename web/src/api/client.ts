const API_HOST = import.meta.env.VITE_API_URL || '';
const BASE = `${API_HOST}/api`;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Domains
  getDomains: () => request<any[]>('/domains'),
  getDomain: (id: string) => request<any>(`/domains/${id}`),
  createDomain: (data: any) => request<any>('/domains', { method: 'POST', body: JSON.stringify(data) }),
  updateDomain: (id: string, data: any) => request<any>(`/domains/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteDomain: (id: string) => request<void>(`/domains/${id}`, { method: 'DELETE' }),

  // Goals
  getGoals: (domainId: string) => request<any[]>(`/goals?domainId=${domainId}`),
  createGoal: (data: any) => request<any>('/goals', { method: 'POST', body: JSON.stringify(data) }),
  updateGoal: (id: string, data: any) => request<any>(`/goals/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteGoal: (id: string) => request<void>(`/goals/${id}`, { method: 'DELETE' }),

  // Journeys
  getJourneys: (goalId?: string) => request<any[]>(`/journeys${goalId ? `?goalId=${goalId}` : ''}`),
  getJourney: (id: string) => request<any>(`/journeys/${id}`),
  createJourney: (data: any) => request<any>('/journeys', { method: 'POST', body: JSON.stringify(data) }),
  updateJourney: (id: string, data: any) => request<any>(`/journeys/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteJourney: (id: string) => request<void>(`/journeys/${id}`, { method: 'DELETE' }),
  reorderJourneys: (items: { id: string; position: number }[]) =>
    request<void>('/journeys/reorder', { method: 'PUT', body: JSON.stringify({ items }) }),

  // Funnels
  createFunnel: (journeyId: string, data: any) =>
    request<any>(`/funnels/journey/${journeyId}`, { method: 'POST', body: JSON.stringify(data) }),
  updateFunnel: (id: string, data: any) => request<any>(`/funnels/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteFunnel: (id: string) => request<void>(`/funnels/${id}`, { method: 'DELETE' }),

  // Events
  createEvent: (data: any) => request<any>('/events', { method: 'POST', body: JSON.stringify(data) }),
  updateEvent: (id: string, data: any) => request<any>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteEvent: (id: string) => request<void>(`/events/${id}`, { method: 'DELETE' }),
  reorderEvents: (items: { id: string; position: number }[]) =>
    request<void>('/events/reorder', { method: 'PUT', body: JSON.stringify({ items }) }),

  // GA4 Library
  getGA4Events: () => request<any[]>('/ga4-events'),
  getGA4Event: (name: string) => request<any>(`/ga4-events/${name}`),

  // Custom events
  getCustomEvents: () => request<any[]>('/ga4-events/custom/list'),
  saveCustomEvent: (data: any) => request<any>('/ga4-events/custom', { method: 'POST', body: JSON.stringify(data) }),

  // Upload
  uploadFile: async (file: File): Promise<{ url: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  },
};
