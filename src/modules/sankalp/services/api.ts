import {
  Category,
  HomeResponse,
  NoteRecord,
  SankalpOverviewResponse,
  SankalpRecord,
  Subcategory,
  TaskRecord,
  TrackResponse,
} from '../types';
import { emitUnauthorized, getAuthToken } from '../../../services/authStorage';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    if (res.status === 401) {
      emitUnauthorized();
    }
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  getHome(date?: string) {
    const qs = date ? `?date=${encodeURIComponent(date)}` : '';
    return request<HomeResponse>(`/api/sankalp/home${qs}`);
  },

  toggleCompletion(payload: {
    type: 'TASK' | 'SUBTASK';
    id: number;
    done: boolean;
    date?: string;
  }) {
    return request<{ type: 'TASK' | 'SUBTASK'; id: number; date: string; done: boolean }>(
      '/api/sankalp/completions/toggle',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  getTrack(params: { days?: 7 | 30 }) {
    const qs = new URLSearchParams();
    qs.set('days', String(params.days || 7));
    return request<TrackResponse>(`/api/sankalp/track?${qs.toString()}`);
  },

  // Categories & Subcategories
  getCategories() {
    return request<{ categories: Category[]; subcategories: Subcategory[] }>('/api/sankalp/categories');
  },
  createCategory(title: string) {
    return request<{ category: Category }>('/api/sankalp/categories', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },
  updateCategory(id: number, title: string) {
    return request<{ category: Category }>(`/api/sankalp/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
  },
  deleteCategory(id: number) {
    return request<{ deleted: boolean }>(`/api/sankalp/categories/${id}`, { method: 'DELETE' });
  },
  createSubcategory(categoryId: number, title: string) {
    return request<{ subcategory: Subcategory }>(`/api/sankalp/categories/${categoryId}/subcategories`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },
  updateSubcategory(subId: number, title: string) {
    return request<{ subcategory: Subcategory }>(`/api/sankalp/categories/subcategories/${subId}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
  },
  deleteSubcategory(subId: number) {
    return request<{ deleted: boolean }>(`/api/sankalp/categories/subcategories/${subId}`, {
      method: 'DELETE',
    });
  },

  // Sankalps
  getSankalpsOverview() {
    return request<SankalpOverviewResponse>('/api/sankalp/sankalps/overview');
  },
  getSankalps() {
    return request<{ sankalps: SankalpRecord[] }>('/api/sankalp/sankalps');
  },
  createSankalp(payload: {
    title: string;
    start_date?: string;
    end_date?: string;
    duration_days?: number;
  }) {
    return request<{ sankalp: SankalpRecord }>('/api/sankalp/sankalps', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateSankalp(
    id: number,
    payload: Partial<{
      title: string;
      start_date: string;
      end_date: string;
      duration_days: number;
      status: 'ACTIVE' | 'RETIRED';
    }>
  ) {
    return request<{ sankalp: SankalpRecord }>(`/api/sankalp/sankalps/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteSankalp(id: number) {
    return request<{ deleted: boolean }>(`/api/sankalp/sankalps/${id}`, { method: 'DELETE' });
  },

  // Tasks
  getTasks() {
    return request<{ tasks: TaskRecord[] }>('/api/sankalp/tasks');
  },
  createTask(payload: { title: string; sankalp_id: number }) {
    return request<{ task: TaskRecord }>('/api/sankalp/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateTask(
    id: number,
    payload: Partial<{
      title: string;
      sankalp_id: number;
      status: 'ACTIVE' | 'RETIRED';
    }>
  ) {
    return request<{ task: TaskRecord }>(`/api/sankalp/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteTask(id: number) {
    return request<{ deleted: boolean }>(`/api/sankalp/tasks/${id}`, { method: 'DELETE' });
  },

  // Subtasks
  createSubtask(taskId: number, title: string) {
    return request('/api/sankalp/subtasks', {
      method: 'POST',
      body: JSON.stringify({ task_id: taskId, title }),
    });
  },
  updateSubtask(id: number, title: string) {
    return request(`/api/sankalp/subtasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
  },
  deleteSubtask(id: number) {
    return request(`/api/sankalp/subtasks/${id}`, { method: 'DELETE' });
  },

  // Notes
  getNotes() {
    return request<{ notes: NoteRecord[] }>('/api/sankalp/notes');
  },
  createNote(payload: {
    title: string;
    content: string;
    category_id?: number | null;
    subcategory_id?: number | null;
  }) {
    return request<{ note: NoteRecord }>('/api/sankalp/notes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateNote(
    id: number,
    payload: Partial<{
      title: string;
      content: string;
      category_id: number | null;
      subcategory_id: number | null;
    }>
  ) {
    return request<{ note: NoteRecord }>(`/api/sankalp/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteNote(id: number) {
    return request<{ deleted: boolean }>(`/api/sankalp/notes/${id}`, { method: 'DELETE' });
  },
};
