import { Outlet, Link, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from '../../../../context/AuthContext';
import {
  LayoutDashboard,
  BookPlus,
  Users,
  ShieldCheck,
  History,
  FolderTree,
  Loader2,
  TrendingUp,
} from 'lucide-react';

export default function AdminLayout() {
  const { currentUser, isAdmin, isSuperAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
          <span>Verifying administrator session...</span>
        </div>
      </div>
    );
  }

  if (!currentUser || !isAdmin) {
    return <Navigate to="/english" replace />;
  }

  const navItems = [
    { name: 'Dashboard', path: '/english/admin', icon: LayoutDashboard },
    { name: 'New Lesson', path: '/english/admin/lessons/new', icon: BookPlus },
    { name: 'Categories', path: '/english/admin/categories', icon: FolderTree },
    { name: 'Students', path: '/english/admin/students', icon: Users },
    { name: 'Student Progress', path: '/english/admin/progress', icon: TrendingUp },
    ...(isSuperAdmin ? [{ name: 'Admin Staff', path: '/english/admin/admins', icon: ShieldCheck }] : []),
    { name: 'Audit Logs', path: '/english/admin/history', icon: History },
  ];

  const isActive = (path: string) => {
    if (path === '/english/admin') return location.pathname === '/english/admin';
    return location.pathname.startsWith(path);
  };

  return (
    <div className="english-theme min-h-[calc(100vh-3.5rem)] flex flex-col md:flex-row">
      <aside
        className="w-full md:w-64 flex flex-col justify-between shrink-0 md:sticky md:top-14 md:h-[calc(100vh-3.5rem)] z-30 border-b md:border-b-0 md:border-r"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-soft)' }}
      >
        <div className="flex flex-col flex-1 min-h-0">
          <div
            className="p-5 border-b flex items-center justify-between shrink-0"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)' }}
          >
            <Link to="/english/admin" className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--accent-fg)' }} />
              </div>
              <div>
                <span className="font-display font-bold text-sm block">Admin Studio</span>
                <span className="text-[10px] font-mono font-semibold" style={{ color: 'var(--accent)' }}>
                  {isSuperAdmin ? 'Super Admin' : 'Staff Admin'}
                </span>
              </div>
            </Link>
          </div>

          <nav className="p-3.5 space-y-1 overflow-y-auto flex-1">
            {navItems.map((item) => {
              const active = isActive(item.path);
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                    active ? 'shadow-sm' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={
                    active
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }
                      : { color: 'var(--text-main)' }
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      <main className="flex-1 p-5 sm:p-8 md:p-10 w-full min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
