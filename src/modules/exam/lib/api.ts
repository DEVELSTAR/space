import type { DashboardSummary, Subject } from '../types';
import { emitUnauthorized, getAuthToken } from '../../../services/authStorage';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    emitUnauthorized();
  }
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getSummary: () => request<DashboardSummary>('/api/exam/dashboard/summary'),
  updateTargetDate: (target_completion_date: string) =>
    request<{ target_completion_date: string }>('/api/exam/dashboard/target-date', {
      method: 'PUT',
      body: JSON.stringify({ target_completion_date }),
    }),

  getSubjects: () => request<Subject[]>('/api/exam/subjects'),
  createSubject: (payload: { name: string; color: string; status?: string }) =>
    request<{ id: number; name: string; color: string; status: string }>('/api/exam/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSubject: (id: number, payload: Record<string, unknown>) =>
    request(`/api/exam/subjects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteSubject: (id: number) => request(`/api/exam/subjects/${id}`, { method: 'DELETE' }),

  createLesson: (payload: Record<string, unknown>) =>
    request('/api/exam/lessons', { method: 'POST', body: JSON.stringify(payload) }),
  updateLesson: (id: number, payload: Record<string, unknown>) =>
    request(`/api/exam/lessons/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  incrementLesson: (id: number, delta: number) =>
    request(`/api/exam/lessons/${id}/increment`, { method: 'POST', body: JSON.stringify({ delta }) }),
  deleteLesson: (id: number) => request(`/api/exam/lessons/${id}`, { method: 'DELETE' }),

  createExercise: (payload: Record<string, unknown>) =>
    request('/api/exam/exercises', { method: 'POST', body: JSON.stringify(payload) }),
  updateExercise: (id: number, payload: Record<string, unknown>) =>
    request(`/api/exam/exercises/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  incrementExercise: (id: number, delta: number) =>
    request(`/api/exam/exercises/${id}/increment`, { method: 'POST', body: JSON.stringify({ delta }) }),
  deleteExercise: (id: number) => request(`/api/exam/exercises/${id}`, { method: 'DELETE' }),

  askAiCoach: (payload: { prompt: string; subject?: string; lesson?: string; question_type?: string }) =>
    request<{ reply: string; model: string }>('/api/exam/ai/study-helper', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const COLOR_MAP: Record<string, { bg: string; text: string; bar: string; border: string; light: string }> = {
  indigo: { bg: 'bg-indigo-600', text: 'text-indigo-700', bar: 'bg-indigo-600', border: 'border-indigo-200', light: 'bg-indigo-50' },
  emerald: { bg: 'bg-emerald-600', text: 'text-emerald-700', bar: 'bg-emerald-600', border: 'border-emerald-200', light: 'bg-emerald-50' },
  amber: { bg: 'bg-amber-500', text: 'text-amber-700', bar: 'bg-amber-500', border: 'border-amber-200', light: 'bg-amber-50' },
  rose: { bg: 'bg-rose-600', text: 'text-rose-700', bar: 'bg-rose-600', border: 'border-rose-200', light: 'bg-rose-50' },
  sky: { bg: 'bg-sky-600', text: 'text-sky-700', bar: 'bg-sky-600', border: 'border-sky-200', light: 'bg-sky-50' },
  purple: { bg: 'bg-purple-600', text: 'text-purple-700', bar: 'bg-purple-600', border: 'border-purple-200', light: 'bg-purple-50' },
};
