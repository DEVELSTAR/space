import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { clearAuthToken, getAuthToken, setAuthToken } from '../services/authStorage';

export interface SpaceUser {
  id: number;
  name: string;
  email: string;
  email_address: string;
  role: number; // 0: user/student, 1: admin, 2: super_admin
  profile_icon: string;
  plain_password?: string;
  created_at?: string;
}

interface AuthContextValue {
  user: SpaceUser | null;
  currentUser: SpaceUser | null;
  loading: boolean;
  isLoading: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isStudent: boolean;
  login: (email: string, password: string) => Promise<SpaceUser>;
  signIn: (email: string, password: string) => Promise<SpaceUser>;
  adminSignIn: (email: string, password: string) => Promise<SpaceUser>;
  register: (name: string, email: string, password: string) => Promise<SpaceUser>;
  signUp: (name: string, email: string, password: string) => Promise<SpaceUser>;
  logout: () => void;
  signOut: () => void;
  refreshUser: () => Promise<void>;
  updateUser: (user: SpaceUser, token?: string) => void;
  fetchStudents: () => Promise<any[]>;
  createStudent: (name: string, email: string, password: string) => Promise<any>;
  updateStudent: (id: number, data: { name?: string; email_address?: string; password?: string }) => Promise<any>;
  deleteStudent: (id: number) => Promise<void>;
  fetchAdmins: () => Promise<any[]>;
  createAdmin: (name: string, email: string, password: string) => Promise<any>;
  updateAdmin: (id: number, data: { name?: string; email_address?: string; password?: string }) => Promise<any>;
  deleteAdmin: (id: number) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function authRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers as Record<string, string>),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

function normalizeUser(raw: any): SpaceUser {
  return {
    id: Number(raw.id),
    name: raw.name || 'User',
    email: raw.email || raw.email_address || '',
    email_address: raw.email_address || raw.email || '',
    role: Number(raw.role ?? 0),
    profile_icon: raw.profile_icon || 'user',
    plain_password: raw.plain_password,
    created_at: raw.created_at,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SpaceUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await authRequest<any>('/api/auth/me');
      setUser(normalizeUser(data.user || data));
    } catch {
      clearAuthToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('space:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('space:unauthorized', handleUnauthorized);
  }, []);

  const login = async (email: string, password: string) => {
    const res = await authRequest<{ user: any; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    const normalized = normalizeUser(res.user);
    setUser(normalized);
    return normalized;
  };

  const adminSignIn = async (email: string, password: string) => {
    const res = await authRequest<{ user: any; token: string }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    const normalized = normalizeUser(res.user);
    setUser(normalized);
    return normalized;
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await authRequest<{ user: any; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setAuthToken(res.token);
    const normalized = normalizeUser(res.user);
    setUser(normalized);
    return normalized;
  };

  const logout = () => {
    clearAuthToken();
    setUser(null);
  };

  const updateUser = (nextUser: SpaceUser, nextToken?: string) => {
    if (nextToken) setAuthToken(nextToken);
    setUser(normalizeUser(nextUser));
  };

  const fetchStudents = () => authRequest<any[]>('/api/auth/students');
  const createStudent = (name: string, email: string, password: string) =>
    authRequest<any>('/api/auth/students', { method: 'POST', body: JSON.stringify({ name, email, password }) });
  const updateStudent = (id: number, data: { name?: string; email_address?: string; password?: string }) =>
    authRequest<any>(`/api/auth/students/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  const deleteStudent = async (id: number) => {
    await authRequest(`/api/auth/students/${id}`, { method: 'DELETE' });
  };

  const fetchAdmins = () => authRequest<any[]>('/api/auth/admins');
  const createAdmin = (name: string, email: string, password: string) =>
    authRequest<any>('/api/auth/admins', { method: 'POST', body: JSON.stringify({ name, email, password }) });
  const updateAdmin = (id: number, data: { name?: string; email_address?: string; password?: string }) =>
    authRequest<any>(`/api/auth/admins/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  const deleteAdmin = async (id: number) => {
    await authRequest(`/api/auth/admins/${id}`, { method: 'DELETE' });
  };

  const isAdmin = Boolean(user && (user.role === 1 || user.role === 2));
  const isSuperAdmin = Boolean(user && user.role === 2);
  const isStudent = Boolean(user && user.role === 0);

  return (
    <AuthContext.Provider
      value={{
        user,
        currentUser: user,
        loading,
        isLoading: loading,
        isAdmin,
        isSuperAdmin,
        isStudent,
        login,
        signIn: login,
        adminSignIn,
        register,
        signUp: register,
        logout,
        signOut: logout,
        refreshUser: loadUser,
        updateUser,
        fetchStudents,
        createStudent,
        updateStudent,
        deleteStudent,
        fetchAdmins,
        createAdmin,
        updateAdmin,
        deleteAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
