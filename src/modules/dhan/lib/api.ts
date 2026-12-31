import type { CategoryItem, ChartData, CommonItem, Expense, Income, SummaryData } from '../types';
import { emitUnauthorized, getAuthToken } from '../../../services/authStorage';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers as Record<string, string> | undefined),
    },
    ...options,
  });
  if (res.status === 401) {
    emitUnauthorized();
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  getSummary: (date: string, month: string) =>
    request<SummaryData>(`/api/dhan/summary?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}`),
  getChartData: (year: string, month: string) =>
    request<ChartData>(`/api/dhan/summary/charts?year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}`),

  getCommonItems: () => request<CommonItem[]>('/api/dhan/common-items'),
  createCommonItem: (data: Omit<CommonItem, 'id' | 'sort_order'>) =>
    request<CommonItem>('/api/dhan/common-items', { method: 'POST', body: JSON.stringify(data) }),
  updateCommonItem: (id: number, data: Partial<CommonItem>) =>
    request<CommonItem>(`/api/dhan/common-items/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCommonItem: (id: number) =>
    request<{ deleted: boolean }>(`/api/dhan/common-items/${id}`, { method: 'DELETE' }),
  reorderCommonItems: (ids: number[]) =>
    request<{ ok: boolean }>('/api/dhan/common-items/reorder', { method: 'PUT', body: JSON.stringify({ ids }) }),

  getExpenses: (params: { date?: string; month?: string; category?: string; search?: string; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params.date) sp.set('date', params.date);
    if (params.month) sp.set('month', params.month);
    if (params.category && params.category !== 'All') sp.set('category', params.category);
    if (params.search) sp.set('search', params.search);
    if (params.limit) sp.set('limit', String(params.limit));
    return request<Expense[]>(`/api/dhan/expenses?${sp.toString()}`);
  },
  createExpense: (data: Omit<Expense, 'id' | 'created_at'>) =>
    request<Expense>('/api/dhan/expenses', { method: 'POST', body: JSON.stringify(data) }),
  updateExpense: (id: number, data: Partial<Expense>) =>
    request<Expense>(`/api/dhan/expenses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteExpense: (id: number) =>
    request<{ deleted: boolean }>(`/api/dhan/expenses/${id}`, { method: 'DELETE' }),

  getIncomes: (month?: string) => {
    const q = month ? `?month=${encodeURIComponent(month)}` : '';
    return request<Income[]>(`/api/dhan/incomes${q}`);
  },
  createIncome: (data: Omit<Income, 'id' | 'created_at'>) =>
    request<Income>('/api/dhan/incomes', { method: 'POST', body: JSON.stringify(data) }),
  updateIncome: (id: number, data: Partial<Income>) =>
    request<Income>(`/api/dhan/incomes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteIncome: (id: number) =>
    request<{ deleted: boolean }>(`/api/dhan/incomes/${id}`, { method: 'DELETE' }),

  getCategories: () => request<CategoryItem[]>('/api/dhan/categories'),
  createCategory: (name: string) =>
    request<CategoryItem>('/api/dhan/categories', { method: 'POST', body: JSON.stringify({ name }) }),
  updateCategory: (id: number, name: string) =>
    request<CategoryItem>(`/api/dhan/categories/${id}`, { method: 'PUT', body: JSON.stringify({ name }) }),
  deleteCategory: (id: number) =>
    request<{ deleted: boolean }>(`/api/dhan/categories/${id}`, { method: 'DELETE' }),
};
